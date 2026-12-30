import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Image,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { ProductCard } from "../../components/common/ProductCard";
import { CATEGORIES } from "../../constants/categories";
import { THEME } from "../../constants/theme";
import { listingsApi } from "../../services/api";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { AdvertisementItem } from "../../store/slices/listingsSlice";
import { setLocationModalVisible } from "../../store/slices/locationSlice";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CARD_WIDTH = (SCREEN_WIDTH - 44) / 2;
const PAGE_SIZE = 10;

type SortOption = "newest" | "price_asc" | "price_desc";
type ConditionOption = "All" | "New" | "Used";

function getPaginationRange(current: number, total: number): Array<number | "..."> {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | "..."> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) pages.push("...");
  for (let p = left; p <= right; p++) {
    pages.push(p);
  }
  if (right < total - 1) pages.push("...");
  pages.push(total);
  return pages;
}

export default function CategoryExpandedScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === "ios" ? 24 : 16);

  const { slug, sub } = useLocalSearchParams<{ slug?: string; sub?: string }>();
  const selectedCity = useAppSelector((state) => state.location.selectedCity);

  const category = useMemo(
    () => CATEGORIES.find((c) => c.slug === slug) || CATEGORIES[0],
    [slug]
  );

  const flatListRef = useRef<FlatList<AdvertisementItem>>(null);
  const [ads, setAds] = useState<AdvertisementItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [changingPage, setChangingPage] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedSub, setSelectedSub] = useState<string>(sub || "all");
  const [subPage, setSubPage] = useState(1);
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [condition, setCondition] = useState<ConditionOption>("All");

  const isSubFiltered =
    Boolean(selectedSub) &&
    selectedSub !== "all" &&
    !selectedSub.startsWith("all-");

  const fetchCategoryAds = useCallback(
    async (targetPage = 1, options: { isRefresh?: boolean; isPageSwitch?: boolean } = {}) => {
      if (!category?.slug) return;
      const { isRefresh = false, isPageSwitch = false } = options;

      if (isPageSwitch) {
        setChangingPage(true);
      } else if (!isRefresh) {
        setLoading(true);
      }
      setError(null);

      try {
        const res = await listingsApi.getApproved({
          category: category.slug,
          city: selectedCity !== "All Nepal" ? selectedCity : undefined,
          condition: condition !== "All" ? condition : undefined,
          sortBy,
          page: isSubFiltered ? 1 : targetPage,
          limit: isSubFiltered ? 60 : PAGE_SIZE,
        });

        const fetched: AdvertisementItem[] = res.data?.advertisements || [];
        const totalCount = Number(res.data?.total ?? fetched.length);
        const pages = Math.max(1, Number(res.data?.pages ?? 1));

        setAds(fetched);
        setTotal(totalCount);
        setPage(isSubFiltered ? 1 : targetPage);
        setTotalPages(pages);

        if (isPageSwitch) {
          flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
        }
      } catch (err: any) {
        setError(
          err.response?.data?.message ||
            "Could not load products for this category."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
        setChangingPage(false);
      }
    },
    [category?.slug, selectedCity, condition, sortBy, isSubFiltered]
  );

  useEffect(() => {
    setSelectedSub(sub || "all");
    setSubPage(1);
  }, [sub, slug]);

  useEffect(() => {
    setSubPage(1);
    fetchCategoryAds(1);
  }, [fetchCategoryAds]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchCategoryAds(isSubFiltered ? 1 : page, { isRefresh: true });
  };

  // Filter locally when a specific subcategory chip is selected
  const subFilteredAds = useMemo(() => {
    if (!isSubFiltered) return ads;

    const activeSubObj = category.subCategories.find(
      (s) => s.slug === selectedSub || s.name.toLowerCase() === selectedSub.toLowerCase()
    );
    const subSlug = (activeSubObj?.slug || selectedSub).toLowerCase();
    const subName = (activeSubObj?.name || selectedSub).toLowerCase();
    const keywords = subName
      .split(/[\s&:/,-]+/)
      .filter((w) => w.length > 2 && w !== "for" && w !== "and");

    return ads.filter((item) => {
      const itemSub = (item.subCategory || "").toLowerCase();
      if (itemSub && (itemSub === subSlug || itemSub === subName || itemSub.includes(subSlug))) {
        return true;
      }
      const haystack = `${item.title} ${item.description}`.toLowerCase();
      return keywords.some((kw) => haystack.includes(kw));
    });
  }, [ads, isSubFiltered, selectedSub, category.subCategories]);

  const activePage = isSubFiltered ? subPage : page;
  const activeTotal = isSubFiltered ? subFilteredAds.length : total;
  const activeTotalPages = isSubFiltered
    ? Math.max(1, Math.ceil(subFilteredAds.length / PAGE_SIZE))
    : totalPages;

  const displayedAds = useMemo(() => {
    if (!isSubFiltered) return ads;
    const start = (subPage - 1) * PAGE_SIZE;
    return subFilteredAds.slice(start, start + PAGE_SIZE);
  }, [ads, isSubFiltered, subFilteredAds, subPage]);

  const handlePageChange = (nextPage: number) => {
    if (nextPage < 1 || nextPage > activeTotalPages || nextPage === activePage || changingPage) {
      return;
    }
    if (isSubFiltered) {
      setSubPage(nextPage);
      flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
    } else {
      fetchCategoryAds(nextPage, { isPageSwitch: true });
    }
  };

  const cityLabel = selectedCity === "All Nepal" ? "All Nepal" : selectedCity;

  const renderHeader = () => (
    <View style={styles.listHeaderWrap}>
      {/* Compact Category Overview Banner */}
      <View style={styles.categoryBanner}>
        <View style={styles.bannerImageWrap}>
          <Image
            source={category.image}
            style={styles.bannerImage}
            resizeMode="contain"
          />
        </View>
        <View style={styles.bannerTextWrap}>
          <View style={styles.bannerTitleRow}>
            <Text style={styles.bannerTitle}>{category.name}</Text>
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>
                {activeTotal} {activeTotal === 1 ? "ad" : "ads"}
              </Text>
            </View>
          </View>
          <Text style={styles.bannerDesc} numberOfLines={2}>
            {category.description}
          </Text>
        </View>
      </View>

      {/* Subcategory Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsScroll}
      >
        <TouchableOpacity
          style={[styles.subChip, selectedSub === "all" && styles.subChipActive]}
          onPress={() => {
            setSelectedSub("all");
            setSubPage(1);
          }}
          activeOpacity={0.8}
        >
          <Text
            style={[
              styles.subChipText,
              selectedSub === "all" && styles.subChipTextActive,
            ]}
          >
            All
          </Text>
        </TouchableOpacity>

        {category.subCategories
          .filter((s) => !s.slug.startsWith("all-"))
          .map((subItem) => {
            const active = selectedSub === subItem.slug;
            return (
              <TouchableOpacity
                key={subItem.id}
                style={[styles.subChip, active && styles.subChipActive]}
                onPress={() => {
                  setSelectedSub(active ? "all" : subItem.slug);
                  setSubPage(1);
                }}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.subChipText,
                    active && styles.subChipTextActive,
                  ]}
                >
                  {subItem.name}
                </Text>
              </TouchableOpacity>
            );
          })}
      </ScrollView>

      {/* Sort & Condition Filter Strip */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterStrip}
      >
        {(
          [
            { id: "newest", label: "Newest" },
            { id: "price_asc", label: "Price: Low–High" },
            { id: "price_desc", label: "Price: High–Low" },
          ] as const
        ).map((opt) => {
          const active = sortBy === opt.id;
          return (
            <TouchableOpacity
              key={opt.id}
              style={[styles.miniPill, active && styles.miniPillActive]}
              onPress={() => setSortBy(opt.id)}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.miniPillText,
                  active && styles.miniPillTextActive,
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}

        <View style={styles.pillDivider} />

        {(["All", "New", "Used"] as const).map((cond) => {
          const active = condition === cond;
          return (
            <TouchableOpacity
              key={cond}
              style={[styles.miniPill, active && styles.miniPillActive]}
              onPress={() => setCondition(cond)}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.miniPillText,
                  active && styles.miniPillTextActive,
                ]}
              >
                {cond === "All" ? "Any Condition" : cond}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <StatusBar barStyle="dark-content" />

      {/* Top Navigation Bar */}
      <View style={styles.topHeader}>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => router.back()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="arrow-back" size={22} color="#0F172A" />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {category.name}
          </Text>
          <TouchableOpacity
            style={styles.cityTrigger}
            onPress={() => dispatch(setLocationModalVisible(true))}
            activeOpacity={0.75}
          >
            <Ionicons name="location" size={11} color="#2563EB" />
            <Text style={styles.cityTriggerText} numberOfLines={1}>
              {cityLabel}
            </Text>
            <Ionicons name="chevron-down" size={11} color="#2563EB" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() =>
            router.push({
              pathname: "/search",
              params: { category: category.slug },
            } as any)
          }
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="search-outline" size={21} color="#0F172A" />
        </TouchableOpacity>
      </View>

      {/* Main Product Grid */}
      {loading && ads.length === 0 ? (
        <View style={styles.centerState}>
          {renderHeader()}
          <View style={styles.loaderArea}>
            <ActivityIndicator size="large" color={THEME.colors.primary} />
            <Text style={styles.loadingText}>
              Loading {category.name} listings...
            </Text>
          </View>
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={displayedAds}
          keyExtractor={(item) => item._id}
          numColumns={2}
          style={styles.list}
          columnWrapperStyle={styles.columnWrapper}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: bottomInset + 24 },
          ]}
          ListHeaderComponent={renderHeader}
          renderItem={({ item }) => (
            <ProductCard item={item} width={CARD_WIDTH} />
          )}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[THEME.colors.primary]}
              tintColor={THEME.colors.primary}
            />
          }
          ListFooterComponent={
            displayedAds.length > 0 ? (
              <View style={styles.paginationWrapper}>
                <Text style={styles.paginationSummary}>
                  Page {activePage} of {activeTotalPages} • {activeTotal}{" "}
                  {activeTotal === 1 ? "listing" : "listings"}
                </Text>

                {activeTotalPages > 1 && (
                  <View style={styles.paginationBar}>
                    <TouchableOpacity
                      style={[
                        styles.pageNavBtn,
                        (activePage <= 1 || changingPage) && styles.pageNavBtnDisabled,
                      ]}
                      onPress={() => handlePageChange(activePage - 1)}
                      disabled={activePage <= 1 || changingPage}
                      activeOpacity={0.75}
                    >
                      <Ionicons
                        name="chevron-back"
                        size={16}
                        color={activePage <= 1 ? "#94A3B8" : "#0F172A"}
                      />
                      <Text
                        style={[
                          styles.pageNavText,
                          activePage <= 1 && styles.pageNavTextDisabled,
                        ]}
                      >
                        Prev
                      </Text>
                    </TouchableOpacity>

                    <View style={styles.pageNumbersRow}>
                      {getPaginationRange(activePage, activeTotalPages).map(
                        (item, idx) =>
                          item === "..." ? (
                            <Text key={`ellipsis-${idx}`} style={styles.ellipsisText}>
                              …
                            </Text>
                          ) : (
                            <TouchableOpacity
                              key={`page-${item}`}
                              style={[
                                styles.pageNumberBtn,
                                activePage === item && styles.pageNumberBtnActive,
                              ]}
                              onPress={() => handlePageChange(item)}
                              disabled={changingPage}
                              activeOpacity={0.8}
                            >
                              <Text
                                style={[
                                  styles.pageNumberText,
                                  activePage === item && styles.pageNumberTextActive,
                                ]}
                              >
                                {item}
                              </Text>
                            </TouchableOpacity>
                          )
                      )}
                    </View>

                    <TouchableOpacity
                      style={[
                        styles.pageNavBtn,
                        (activePage >= activeTotalPages || changingPage) &&
                          styles.pageNavBtnDisabled,
                      ]}
                      onPress={() => handlePageChange(activePage + 1)}
                      disabled={activePage >= activeTotalPages || changingPage}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[
                          styles.pageNavText,
                          activePage >= activeTotalPages && styles.pageNavTextDisabled,
                        ]}
                      >
                        Next
                      </Text>
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={activePage >= activeTotalPages ? "#94A3B8" : "#0F172A"}
                      />
                    </TouchableOpacity>
                  </View>
                )}

                {changingPage && (
                  <ActivityIndicator
                    size="small"
                    color={THEME.colors.primary}
                    style={{ marginTop: 8 }}
                  />
                )}
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons
                  name={error ? "cloud-offline-outline" : "cube-outline"}
                  size={34}
                  color={THEME.colors.primary}
                />
              </View>
              <Text style={styles.emptyTitle}>
                {error ? "Unable to load listings" : `No ${category.name} ads found`}
              </Text>
              <Text style={styles.emptySubtitle}>
                {error
                  ? error
                  : `No active listings match your current filters in ${cityLabel}.`}
              </Text>

              <View style={styles.emptyActions}>
                {(selectedSub !== "all" || condition !== "All" || error) && (
                  <TouchableOpacity
                    style={styles.resetFilterBtn}
                    onPress={() => {
                      setSelectedSub("all");
                      setSubPage(1);
                      setCondition("All");
                      setSortBy("newest");
                      if (error) fetchCategoryAds(1);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.resetFilterText}>
                      {error ? "Try Again" : "Reset Filters"}
                    </Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={styles.postAdBtn}
                  onPress={() => router.push("/(tabs)/post-ad" as any)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.postAdBtnText}>Post an Ad</Text>
                </TouchableOpacity>
              </View>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E8EEF7",
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 8,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#0F172A",
  },
  cityTrigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    marginTop: 2,
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  cityTriggerText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#2563EB",
    maxWidth: 120,
  },
  list: {
    flex: 1,
    backgroundColor: "#F4F7FC",
  },
  listContent: {
    flexGrow: 1,
  },
  columnWrapper: {
    paddingHorizontal: 16,
    justifyContent: "space-between",
  },
  listHeaderWrap: {
    backgroundColor: "#FFFFFF",
    paddingTop: 12,
    paddingBottom: 12,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#E8EEF7",
    gap: 10,
  },
  categoryBanner: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    padding: 12,
    backgroundColor: "#F8FAFC",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E6ECF5",
    gap: 12,
  },
  bannerImageWrap: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: "#EEF4FC",
    alignItems: "center",
    justifyContent: "center",
  },
  bannerImage: {
    width: 44,
    height: 40,
  },
  bannerTextWrap: {
    flex: 1,
  },
  bannerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  bannerTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  countBadge: {
    backgroundColor: "#E8F0FE",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#2563EB",
  },
  bannerDesc: {
    fontSize: 12,
    color: "#64748B",
    lineHeight: 17,
    marginTop: 3,
  },
  chipsScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  subChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  subChipActive: {
    backgroundColor: THEME.colors.primary,
    borderColor: THEME.colors.primary,
  },
  subChipText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#475569",
  },
  subChipTextActive: {
    color: "#FFFFFF",
  },
  filterStrip: {
    paddingHorizontal: 16,
    gap: 7,
    alignItems: "center",
  },
  miniPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  miniPillActive: {
    backgroundColor: "#EFF6FF",
    borderColor: "#93C5FD",
  },
  miniPillText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#64748B",
  },
  miniPillTextActive: {
    color: "#2563EB",
  },
  pillDivider: {
    width: 1,
    height: 16,
    backgroundColor: "#E2E8F0",
    marginHorizontal: 2,
  },
  centerState: {
    flex: 1,
    backgroundColor: "#F4F7FC",
  },
  loaderArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 60,
  },
  loadingText: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 10,
    fontWeight: "500",
  },
  paginationWrapper: {
    marginTop: 8,
    marginHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    alignItems: "center",
    gap: 10,
  },
  paginationSummary: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },
  paginationBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 6,
    borderWidth: 1,
    borderColor: "#E6ECF5",
  },
  pageNavBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "#F8FAFC",
  },
  pageNavBtnDisabled: {
    opacity: 0.45,
  },
  pageNavText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#0F172A",
  },
  pageNavTextDisabled: {
    color: "#94A3B8",
  },
  pageNumbersRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  pageNumberBtn: {
    minWidth: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  pageNumberBtnActive: {
    backgroundColor: THEME.colors.primary,
  },
  pageNumberText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#475569",
  },
  pageNumberTextActive: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  ellipsisText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#94A3B8",
    paddingHorizontal: 3,
  },
  emptyCard: {
    margin: 20,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingVertical: 36,
    paddingHorizontal: 22,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E6ECF5",
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 13,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 19,
    marginTop: 6,
  },
  emptyActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 18,
  },
  resetFilterBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: "#EFF6FF",
  },
  resetFilterText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#2563EB",
  },
  postAdBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.primary,
  },
  postAdBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
