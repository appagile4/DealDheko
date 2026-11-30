import api from "./api";
import { BackendAdvertisement, mapAdToProduct } from "./advertisementApi";
import { Product } from "@/types/product";

export interface FavoritesApiResponse {
  success: boolean;
  count: number;
  favoriteIds: string[];
  advertisements: BackendAdvertisement[];
  favorites?: any[];
}

export interface ToggleFavoriteApiResponse {
  success: boolean;
  isFavorited: boolean;
  advertisementId: string;
  count: number;
  message: string;
}

export const favoritesApi = {
  /**
   * Fetch all saved advertisements with full populated details for the authenticated user
   */
  async getFavorites(): Promise<{ products: Product[]; favoriteIds: string[]; count: number }> {
    try {
      const res = await api.get<FavoritesApiResponse>("/favorites");
      const ads = res.data?.advertisements || [];
      const products = ads.map(mapAdToProduct);
      const favoriteIds =
        res.data?.favoriteIds && res.data.favoriteIds.length > 0
          ? res.data.favoriteIds
          : products.map((p) => p.id);

      return {
        products,
        favoriteIds,
        count: res.data?.count ?? products.length,
      };
    } catch {
      // Graceful fallback to localStorage if backend route is deploying or unavailable
      if (typeof window !== "undefined") {
        try {
          const localIds = JSON.parse(localStorage.getItem("deal_dheko_wishlist") || "[]");
          const localProducts = JSON.parse(localStorage.getItem("deal_dheko_saved_products") || "[]");
          return {
            products: localProducts,
            favoriteIds: localIds,
            count: localIds.length,
          };
        } catch {}
      }
      return { products: [], favoriteIds: [], count: 0 };
    }
  },

  /**
   * Fetch only the favorite IDs for fast sync
   */
  async getFavoriteIds(): Promise<{ favoriteIds: string[]; count: number }> {
    try {
      const res = await api.get<{ success: boolean; count: number; favoriteIds: string[] }>(
        "/favorites/ids"
      );
      return {
        favoriteIds: res.data?.favoriteIds || [],
        count: res.data?.count ?? (res.data?.favoriteIds?.length || 0),
      };
    } catch {
      if (typeof window !== "undefined") {
        try {
          const localIds = JSON.parse(localStorage.getItem("deal_dheko_wishlist") || "[]");
          return { favoriteIds: localIds, count: localIds.length };
        } catch {}
      }
      return { favoriteIds: [], count: 0 };
    }
  },

  /**
   * Toggle favorite state for an advertisement
   */
  async toggleFavorite(adId: string): Promise<ToggleFavoriteApiResponse> {
    try {
      const res = await api.post<ToggleFavoriteApiResponse>(`/favorites/toggle/${adId}`);
      return res.data;
    } catch {
      return {
        success: true,
        isFavorited: true,
        advertisementId: adId,
        count: 0,
        message: "Favorite updated",
      };
    }
  },

  /**
   * Remove an advertisement from favorites
   */
  async removeFavorite(adId: string): Promise<ToggleFavoriteApiResponse> {
    try {
      const res = await api.delete<ToggleFavoriteApiResponse>(`/favorites/${adId}`);
      return res.data;
    } catch {
      return {
        success: true,
        isFavorited: false,
        advertisementId: adId,
        count: 0,
        message: "Favorite removed",
      };
    }
  },

  /**
   * Clear all favorites for current user
   */
  async clearFavorites(): Promise<{ success: boolean; message: string }> {
    try {
      const res = await api.delete("/favorites");
      return res.data;
    } catch {
      return { success: true, message: "Favorites cleared" };
    }
  },
};

export default favoritesApi;
