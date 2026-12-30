import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Dimensions,
  TextInput,
  StatusBar,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { setLocationModalVisible } from "../../store/slices/locationSlice";
import { CATEGORIES, Category } from "../../constants/categories";
import { THEME } from "../../constants/theme";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CARD_GAP = 12;
const PADDING = 16;
const CARD_WIDTH = (SCREEN_WIDTH - PADDING * 2 - CARD_GAP) / 2;

type SortMode = "default" | "az" | "items";

export default function CategoriesScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === "ios" ? 24 : 16);
  const selectedCity = useAppSelector((state) => state.location.selectedCity);

  const [searchQuery, setSearchQuery] = useState("");
  const [showSortBar, setShowSortBar] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>("default");

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = !q
      ? [...CATEGORIES]
      : CATEGORIES.filter(
          (cat) =>
            cat.name.toLowerCase().includes(q) ||
            cat.subCategories.some((sub) => sub.name.toLowerCase().includes(q))
        );

    if (sortMode === "az") {
      base.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortMode === "items") {
      base.sort((a, b) => b.subCategories.length - a.subCategories.length);
    }

    return base;
  }, [searchQuery, sortMode]);

  const handleOpenCategory = (category: Category) => {
    router.push({
      pathname: "/category/[slug]",
      params: { slug: category.slug },
    } as any);
  };

  const cityLabel = selectedCity === "All Nepal" ? "Nepal" : selectedCity;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>All Categories</Text>

          <View style={styles.subtitleRow}>
            <Text style={styles.headerSubtitle}>Explore deals across Nepal</Text>
            <TouchableOpacity
              style={styles.locationChip}
              onPress={() => dispatch(setLocationModalVisible(true))}
              activeOpacity={0.75}
            >
              <Ionicons name="location" size={12} color="#2563EB" />
              <Text style={styles.locationChipText} numberOfLines={1}>
                {cityLabel}
              </Text>
              <Ionicons name="chevron-down" size={12} color="#2563EB" />
            </TouchableOpacity>
          </View>

          {/* Search & Filter Row */}
          <View style={styles.searchRow}>
            <View style={styles.searchBar}>
              <Ionicons name="search-outline" size={18} color="#94A3B8" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search categories or subcategories..."
                placeholderTextColor="#94A3B8"
                value={searchQuery}
                onChangeText={setSearchQuery}
                clearButtonMode="while-editing"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery("")}>
                  <Ionicons name="close-circle" size={18} color="#94A3B8" />
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              style={[
                styles.filterButton,
                (showSortBar || sortMode !== "default") && styles.filterButtonActive,
              ]}
              onPress={() => setShowSortBar((prev) => !prev)}
              activeOpacity={0.75}
              accessibilityLabel="Sort or filter categories"
            >
              <Ionicons name="options-outline" size={20} color="#2563EB" />
            </TouchableOpacity>
          </View>

          {/* Expandable Quick Sort Bar */}
          {showSortBar && (
            <View style={styles.sortChipsRow}>
              {(
                [
                  { id: "default", label: "Featured" },
                  { id: "az", label: "A – Z" },
                  { id: "items", label: "Most Items" },
                ] as const
              ).map((opt) => {
                const active = sortMode === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[styles.sortChip, active && styles.sortChipActive]}
                    onPress={() => setSortMode(opt.id)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.sortChipText,
                        active && styles.sortChipTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* Main Body Area */}
        <View style={styles.body}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: bottomInset + 80 },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.gridContainer}>
              {filteredCategories.map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  style={styles.categoryCard}
                  onPress={() => handleOpenCategory(cat)}
                  activeOpacity={0.82}
                >
                  {/* Top-right item count pill */}
                  <View style={styles.countBadge}>
                    <Text style={styles.countBadgeText}>
                      {cat.subCategories.length} items
                    </Text>
                  </View>

                  {/* Centered soft-blue circle with category illustration */}
                  <View style={styles.circleBackdrop}>
                    <Image
                      source={cat.image}
                      style={styles.categoryImage}
                      resizeMode="contain"
                    />
                  </View>

                  {/* Left-aligned title & Explore link */}
                  <View style={styles.cardBottom}>
                    <Text
                      style={styles.categoryName}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                    >
                      {cat.name}
                    </Text>

                    <View style={styles.exploreRow}>
                      <Text style={styles.exploreText}>Explore</Text>
                      <Ionicons
                        name="arrow-forward"
                        size={13}
                        color="#2563EB"
                      />
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </View>

            {filteredCategories.length === 0 && (
              <View style={styles.emptyState}>
                <Ionicons name="search" size={44} color={THEME.colors.textMuted} />
                <Text style={styles.emptyTitle}>No categories found</Text>
                <Text style={styles.emptySubtitle}>
                  Try searching for a different category or keyword
                </Text>
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E8EEF7",
  },
  headerTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.3,
  },
  subtitleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  headerSubtitle: {
    fontSize: 12.5,
    color: "#64748B",
  },
  locationChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    maxWidth: 140,
  },
  locationChipText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#2563EB",
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 12,
  },
  searchBar: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: "#0F172A",
    paddingVertical: 0,
  },
  filterButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
  },
  filterButtonActive: {
    backgroundColor: "#EFF6FF",
    borderColor: "#93C5FD",
  },
  sortChipsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
  },
  sortChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "#F1F5F9",
  },
  sortChipActive: {
    backgroundColor: "#2563EB",
  },
  sortChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
  },
  sortChipTextActive: {
    color: "#FFFFFF",
  },
  body: {
    flex: 1,
    backgroundColor: "#F4F7FC",
  },
  scrollContent: {
    padding: PADDING,
  },
  gridContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  categoryCard: {
    width: CARD_WIDTH,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: "#E6ECF5",
    marginBottom: CARD_GAP,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  countBadge: {
    alignSelf: "flex-end",
    backgroundColor: "#E8F0FE",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#2563EB",
  },
  circleBackdrop: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "#F2F6FC",
    alignSelf: "center",
    marginTop: 6,
    marginBottom: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  categoryImage: {
    width: 88,
    height: 76,
  },
  cardBottom: {
    alignItems: "flex-start",
  },
  categoryName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 4,
  },
  exploreRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  exploreText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#2563EB",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: THEME.typography.sizes.md,
    fontWeight: "700",
    color: THEME.colors.text,
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: THEME.typography.sizes.xs,
    color: THEME.colors.textMuted,
    marginTop: 4,
    textAlign: "center",
  },
});
