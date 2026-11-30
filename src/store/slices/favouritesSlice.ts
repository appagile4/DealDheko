import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import storage from "../../services/storage";
import { AdvertisementItem } from "./listingsSlice";
import { favoritesApi } from "../../services/api";

interface FavouritesState {
  favouriteIds: string[];
  favouriteItems: AdvertisementItem[];
  isLoading: boolean;
}

const initialState: FavouritesState = {
  favouriteIds: [],
  favouriteItems: [],
  isLoading: false,
};

// Load saved favourites from storage and backend
export const loadFavourites = createAsyncThunk("favourites/load", async () => {
  let cachedIds: string[] = [];
  let cachedItems: AdvertisementItem[] = [];

  try {
    const rawIds =
      (await storage.getItem("dealdoko_favourite_ids")) ||
      (await storage.getItem("dealdheko_favourite_ids"));
    const rawItems =
      (await storage.getItem("dealdoko_favourite_items")) ||
      (await storage.getItem("dealdheko_favourite_items"));
    if (rawIds) cachedIds = JSON.parse(rawIds);
    if (rawItems) cachedItems = JSON.parse(rawItems);
  } catch {
    // ignore
  }

  try {
    const token = await storage.getItem("dealdoko_auth_token");
    if (token) {
      const res = await favoritesApi.getFavorites();
      if (res.data?.success) {
        const ads: AdvertisementItem[] = res.data.advertisements || [];
        const ids: string[] = res.data.favoriteIds || ads.map((a) => a._id);
        await storage.setItem("dealdoko_favourite_ids", JSON.stringify(ids));
        await storage.setItem("dealdoko_favourite_items", JSON.stringify(ads));
        return { ids, items: ads };
      }
    }
  } catch (err) {
    console.warn("[FavouritesSlice] Backend loadFavourites non-fatal warning:", err);
  }

  return { ids: cachedIds, items: cachedItems };
});

// Toggle favourite item with persistent storage and backend sync
export const toggleFavouriteThunk = createAsyncThunk(
  "favourites/toggle",
  async (item: AdvertisementItem, { getState }) => {
    const state = getState() as { favourites: FavouritesState };
    const exists = state.favourites.favouriteIds.includes(item._id);

    let nextIds: string[];
    let nextItems: AdvertisementItem[];

    if (exists) {
      nextIds = state.favourites.favouriteIds.filter((id) => id !== item._id);
      nextItems = state.favourites.favouriteItems.filter((i) => i._id !== item._id);
    } else {
      nextIds = [...state.favourites.favouriteIds, item._id];
      nextItems = [item, ...state.favourites.favouriteItems];
    }

    await storage.setItem("dealdoko_favourite_ids", JSON.stringify(nextIds));
    await storage.setItem("dealdoko_favourite_items", JSON.stringify(nextItems));

    try {
      const token = await storage.getItem("dealdoko_auth_token");
      if (token) {
        await favoritesApi.toggleFavorite(item._id);
      }
    } catch (err) {
      console.warn("[FavouritesSlice] Backend toggleFavorite non-fatal warning:", err);
    }

    return { ids: nextIds, items: nextItems };
  }
);

const favouritesSlice = createSlice({
  name: "favourites",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(loadFavourites.pending, (state) => {
      state.isLoading = true;
    });
    builder.addCase(loadFavourites.fulfilled, (state, action) => {
      state.isLoading = false;
      state.favouriteIds = action.payload.ids;
      state.favouriteItems = action.payload.items;
    });
    builder.addCase(loadFavourites.rejected, (state) => {
      state.isLoading = false;
    });
    builder.addCase(toggleFavouriteThunk.fulfilled, (state, action) => {
      state.favouriteIds = action.payload.ids;
      state.favouriteItems = action.payload.items;
    });
  },
});

export default favouritesSlice.reducer;
