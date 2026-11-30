import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Dimensions,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import {
  searchListingsThunk,
  clearSearchResults,
} from "../store/slices/listingsSlice";
import { ProductCard } from "../components/common/ProductCard";
import { CATEGORIES } from "../constants/categories";
import { THEME } from "../constants/theme";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CARD_WIDTH = (SCREEN_WIDTH - 44) / 2;

const RECENT_SEARCHES = [
  "iPhone 15",
  "Royal Enfield",
  "Kathmandu Apartment",
  "MacBook Air",
  "Pulsar 220",
];

export default function SearchScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === "ios" ? 24 : 16);
  const params = useLocalSearchParams<{ q?: string; category?: string }>();

  const [query, setQuery] = useState(params.q || "");
  const [activeCategory, setActiveCategory] = useState(
    params.category || "all",
  );
  const [hasSearched, setHasSearched] = useState(
    Boolean(params.q || (params.category && params.category !== "all")),
  );
  const [lastSearchedKeyword, setLastSearchedKeyword] = useState(params.q || "");

  const selectedCity = useAppSelector((state) => state.location.selectedCity);
  const { searchResults, isSearching } = useAppSelector(
    (state) => state.listings,
  );

  useEffect(() => {
    if (params.q || (params.category && params.category !== "all")) {
      setHasSearched(true);
      setLastSearchedKeyword(params.q || "");
      dispatch(
        searchListingsThunk({
          q: params.q,
          category:
            params.category && params.category !== "all"
              ? params.category
              : undefined,
          city: selectedCity,
        }),
      );
    }
    return () => {
      dispatch(clearSearchResults());
    };
  }, [dispatch, params.q, params.category, selectedCity]);

  const handleSearch = (searchQuery: string = query, cat: string = activeCategory) => {
    const trimmed = searchQuery.trim();
    if (!trimmed && cat === "all") {
      setHasSearched(false);
      setLastSearchedKeyword("");
      dispatch(clearSearchResults());
      return;
    }

    setHasSearched(true);
    setLastSearchedKeyword(trimmed);
    dispatch(
      searchListingsThunk({
        q: trimmed.length > 0 ? trimmed : undefined,
        category: cat !== "all" ? cat : undefined,
        city: selectedCity,
      }),
    );
  };

  const handleClear = () => {
    setQuery("");
    if (activeCategory === "all") {
      setHasSearched(false);
      setLastSearchedKeyword("");
      dispatch(clearSearchResults());
    } else {
      setLastSearchedKeyword("");
      dispatch(
        searchListingsThunk({
          category: activeCategory,
          city: selectedCity,
        }),
      );
    }
  };

  const handleReset = () => {
    setQuery("");
    setActiveCategory("all");
    setHasSearched(false);
    setLastSearchedKeyword("");
    dispatch(clearSearchResults());
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* Search Header */}
      <View style={styles.searchHeader}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={THEME.colors.navy} />
        </TouchableOpacity>

        <View style={styles.inputWrap}>
          <Ionicons
            name="search-outline"
            size={18}
            color={THEME.colors.textMuted}
          />
          <TextInput
            style={styles.input}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => handleSearch()}
            placeholder="Search in DealDoko..."
            placeholderTextColor={THEME.colors.textMuted}
            returnKeyType="search"
            autoFocus={!params.q}
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={handleClear}>
              <Ionicons
                name="close-circle"
                size={18}
                color={THEME.colors.textMuted}
              />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={styles.searchActionBtn}
          onPress={() => handleSearch()}
        >
          <Text style={styles.searchActionText}>Search</Text>
        </TouchableOpacity>
      </View>

      {/* Category Filter Chips */}
      <View style={styles.categoryChipsBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          <TouchableOpacity
            style={[styles.chip, activeCategory === "all" && styles.activeChip]}
            onPress={() => {
              setActiveCategory("all");
              if (query.trim()) {
                handleSearch(query, "all");
              } else {
                setHasSearched(false);
                setLastSearchedKeyword("");
                dispatch(clearSearchResults());
              }
            }}
          >
            <Text
              style={[
                styles.chipText,
                activeCategory === "all" && styles.activeChipText,
              ]}
            >
              All
            </Text>
          </TouchableOpacity>

          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={[
                styles.chip,
                activeCategory === cat.slug && styles.activeChip,
              ]}
              onPress={() => {
                const next = activeCategory === cat.slug ? "all" : cat.slug;
                setActiveCategory(next);
                if (next === "all" && !query.trim()) {
                  setHasSearched(false);
                  setLastSearchedKeyword("");
                  dispatch(clearSearchResults());
                } else {
                  handleSearch(query, next);
                }
              }}
            >
              <Text
                style={[
                  styles.chipText,
                  activeCategory === cat.slug && styles.activeChipText,
                ]}
              >
                {cat.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Results, Empty State, or Recent Searches */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {isSearching ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={THEME.colors.primary} />
            <Text style={styles.loadingText}>Searching listings...</Text>
          </View>
        ) : !hasSearched ? (
          /* State 1: Initial screen before search */
          <ScrollView
            contentContainerStyle={[
              styles.recentSearchesContainer,
              { paddingBottom: bottomInset + 80 },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.recentTitle}>Popular Searches</Text>
            <View style={styles.tagsContainer}>
              {RECENT_SEARCHES.map((tag) => (
                <TouchableOpacity
                  key={tag}
                  style={styles.tagPill}
                  onPress={() => {
                    setQuery(tag);
                    handleSearch(tag, activeCategory);
                  }}
                >
                  <Ionicons
                    name="trending-up"
                    size={14}
                    color={THEME.colors.primary}
                  />
                  <Text style={styles.tagText}>{tag}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        ) : searchResults.length === 0 ? (
          /* State 2: No search results found (DDA-SEARCH-07) */
          <ScrollView
            contentContainerStyle={[
              styles.emptyScrollContent,
              { paddingBottom: bottomInset + 80 },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons
                  name="search-outline"
                  size={36}
                  color={THEME.colors.primary}
                />
              </View>
              <Text style={styles.emptyTitle}>No matching listings found</Text>
              <Text style={styles.emptySubtitle}>
                {lastSearchedKeyword
                  ? `We couldn't find any results for "${lastSearchedKeyword}". Check for typos or try searching with different keywords.`
                  : `We couldn't find any listings matching your selected category in ${selectedCity}.`}
              </Text>

              <TouchableOpacity
                style={styles.clearSearchBtn}
                onPress={handleReset}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="close-circle-outline"
                  size={16}
                  color={THEME.colors.primary}
                />
                <Text style={styles.clearSearchBtnText}>Clear Search & Filters</Text>
              </TouchableOpacity>
            </View>

            {/* Popular searches suggestions */}
            <View style={styles.suggestionsContainer}>
              <Text style={styles.suggestionsTitle}>Popular Searches</Text>
              <View style={styles.tagsContainer}>
                {RECENT_SEARCHES.map((tag) => (
                  <TouchableOpacity
                    key={tag}
                    style={styles.tagPill}
                    onPress={() => {
                      setQuery(tag);
                      handleSearch(tag, activeCategory);
                    }}
                  >
                    <Ionicons
                      name="trending-up"
                      size={14}
                      color={THEME.colors.primary}
                    />
                    <Text style={styles.tagText}>{tag}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </ScrollView>
        ) : (
          /* State 3: Search results list */
          <FlatList
            data={searchResults}
            keyExtractor={(item) => item._id}
            numColumns={2}
            columnWrapperStyle={styles.columnWrapper}
            contentContainerStyle={[
              styles.resultsContent,
              { paddingBottom: bottomInset + 80 },
            ]}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <ProductCard item={item} width={CARD_WIDTH} />
            )}
            ListHeaderComponent={
              <Text style={styles.resultsCount}>
                Found {searchResults.length}{" "}
                {searchResults.length === 1 ? "result" : "results"} in{" "}
                {selectedCity}
              </Text>
            }
          />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.surface,
  },
  searchHeader: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: THEME.colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  inputWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: THEME.colors.background,
    borderRadius: THEME.radii.lg,
    paddingHorizontal: 12,
    height: 42,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: THEME.typography.sizes.sm,
    color: THEME.colors.text,
  },
  searchActionBtn: {
    paddingHorizontal: 8,
  },
  searchActionText: {
    fontSize: THEME.typography.sizes.sm,
    fontWeight: "700",
    color: THEME.colors.primary,
  },
  categoryChipsBar: {
    backgroundColor: THEME.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
    paddingVertical: 8,
  },
  chipsScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: THEME.radii.full,
    backgroundColor: THEME.colors.background,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  activeChip: {
    backgroundColor: THEME.colors.primary,
    borderColor: THEME.colors.primary,
  },
  chipText: {
    fontSize: THEME.typography.sizes.xs,
    color: THEME.colors.textSecondary,
    fontWeight: "600",
  },
  activeChipText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  centerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  loadingText: {
    fontSize: THEME.typography.sizes.sm,
    color: THEME.colors.textMuted,
    marginTop: 12,
    fontWeight: "500",
  },
  recentSearchesContainer: {
    padding: 20,
  },
  recentTitle: {
    fontSize: THEME.typography.sizes.base,
    fontWeight: "700",
    color: THEME.colors.navy,
    marginBottom: 14,
  },
  tagsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  tagPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: THEME.colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: THEME.radii.full,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 6,
    ...THEME.shadows.sm,
  },
  tagText: {
    fontSize: THEME.typography.sizes.sm,
    color: THEME.colors.text,
    fontWeight: "500",
  },
  emptyScrollContent: {
    padding: 20,
  },
  emptyCard: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 36,
    paddingHorizontal: 20,
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radii.xl,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginBottom: 24,
    ...THEME.shadows.sm,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: `${THEME.colors.primary}12`,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: THEME.typography.sizes.base,
    fontWeight: "700",
    color: THEME.colors.navy,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: THEME.typography.sizes.xs,
    color: THEME.colors.textSecondary,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 18,
    paddingHorizontal: 10,
  },
  clearSearchBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: `${THEME.colors.primary}12`,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: THEME.radii.full,
    marginTop: 20,
  },
  clearSearchBtnText: {
    fontSize: THEME.typography.sizes.xs,
    fontWeight: "700",
    color: THEME.colors.primary,
  },
  suggestionsContainer: {
    marginTop: 4,
  },
  suggestionsTitle: {
    fontSize: THEME.typography.sizes.sm,
    fontWeight: "700",
    color: THEME.colors.navy,
    marginBottom: 12,
  },
  resultsContent: {
    padding: 16,
    paddingBottom: 36,
  },
  columnWrapper: {
    justifyContent: "space-between",
  },
  resultsCount: {
    fontSize: THEME.typography.sizes.xs,
    color: THEME.colors.textMuted,
    marginBottom: 12,
    fontWeight: "600",
  },
});
