import mongoose from "mongoose";
import Favorite from "../models/Favorite.js";
import Advertisement from "../models/Advertisement.js";

/**
 * @desc    Get all saved advertisements for the authenticated user
 * @route   GET /api/favorites
 * @route   GET /api/wishlist
 * @access  Private
 */
export const getFavorites = async (req, res) => {
  try {
    const userId = req.user._id;

    const favorites = await Favorite.find({ user: userId })
      .sort({ createdAt: -1 })
      .populate({
        path: "advertisement",
        populate: {
          path: "seller",
          select: "name avatar isVerified city phone email createdAt",
        },
      })
      .lean();

    // Filter out any favorites whose advertisements were deleted from the DB
    const validFavorites = favorites.filter(
      (fav) => fav.advertisement && fav.advertisement._id
    );

    const advertisements = validFavorites.map((fav) => ({
      ...fav.advertisement,
      favoritedAt: fav.createdAt,
    }));

    const favoriteIds = validFavorites.map((fav) =>
      fav.advertisement._id.toString()
    );

    return res.status(200).json({
      success: true,
      count: validFavorites.length,
      favoriteIds,
      advertisements,
      favorites: validFavorites,
    });
  } catch (error) {
    console.error("Get Favorites Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to retrieve saved advertisements.",
    });
  }
};

/**
 * @desc    Get only the list of favorited advertisement IDs for fast sync
 * @route   GET /api/favorites/ids
 * @route   GET /api/wishlist/ids
 * @access  Private
 */
export const getFavoriteIds = async (req, res) => {
  try {
    const userId = req.user._id;

    const favorites = await Favorite.find({ user: userId })
      .select("advertisement")
      .lean();

    const favoriteIds = favorites.map((f) => f.advertisement.toString());

    return res.status(200).json({
      success: true,
      count: favoriteIds.length,
      favoriteIds,
    });
  } catch (error) {
    console.error("Get Favorite IDs Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to retrieve saved advertisement IDs.",
    });
  }
};

/**
 * @desc    Toggle add/remove an advertisement from user's favorites
 * @route   POST /api/favorites/toggle/:adId
 * @route   POST /api/favorites/:adId
 * @route   POST /api/wishlist/toggle/:adId
 * @access  Private
 */
export const toggleFavorite = async (req, res) => {
  try {
    const userId = req.user._id;
    const rawAdId = req.params.adId || req.params.id || req.body.advertisementId;

    if (!rawAdId || !mongoose.Types.ObjectId.isValid(rawAdId)) {
      return res.status(400).json({
        success: false,
        message: "A valid advertisement ID is required.",
      });
    }

    const advertisementId = new mongoose.Types.ObjectId(rawAdId);

    // Verify advertisement actually exists
    const advertisement = await Advertisement.findById(advertisementId).lean();
    if (!advertisement) {
      return res.status(404).json({
        success: false,
        message: "Advertisement not found or no longer available.",
      });
    }

    // Check if favorite record already exists
    const existing = await Favorite.findOne({
      user: userId,
      advertisement: advertisementId,
    });

    let isFavorited = false;

    if (existing) {
      // Remove from favourites
      await Favorite.deleteOne({ _id: existing._id });
      isFavorited = false;
    } else {
      // Add to favourites (safe against race conditions via unique index)
      try {
        await Favorite.create({
          user: userId,
          advertisement: advertisementId,
        });
        isFavorited = true;
      } catch (dupError) {
        // E11000 duplicate key - already favorited concurrently
        isFavorited = true;
      }
    }

    // Return the updated total count of favorites for this user
    const count = await Favorite.countDocuments({ user: userId });

    return res.status(200).json({
      success: true,
      isFavorited,
      advertisementId: rawAdId,
      count,
      message: isFavorited
        ? "Advertisement added to your saved wishlist."
        : "Advertisement removed from your saved wishlist.",
    });
  } catch (error) {
    console.error("Toggle Favorite Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update saved advertisement.",
    });
  }
};

/**
 * @desc    Explicitly remove an advertisement from user's favorites
 * @route   DELETE /api/favorites/:adId
 * @route   DELETE /api/wishlist/:adId
 * @access  Private
 */
export const removeFavorite = async (req, res) => {
  try {
    const userId = req.user._id;
    const rawAdId = req.params.adId || req.params.id || req.body.advertisementId;

    if (!rawAdId || !mongoose.Types.ObjectId.isValid(rawAdId)) {
      return res.status(400).json({
        success: false,
        message: "A valid advertisement ID is required.",
      });
    }

    const advertisementId = new mongoose.Types.ObjectId(rawAdId);

    await Favorite.deleteOne({
      user: userId,
      advertisement: advertisementId,
    });

    const count = await Favorite.countDocuments({ user: userId });

    return res.status(200).json({
      success: true,
      isFavorited: false,
      advertisementId: rawAdId,
      count,
      message: "Advertisement removed from your saved wishlist.",
    });
  } catch (error) {
    console.error("Remove Favorite Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to remove saved advertisement.",
    });
  }
};

/**
 * @desc    Clear all favorites for the user
 * @route   DELETE /api/favorites
 * @route   DELETE /api/wishlist
 * @access  Private
 */
export const clearFavorites = async (req, res) => {
  try {
    const userId = req.user._id;

    await Favorite.deleteMany({ user: userId });

    return res.status(200).json({
      success: true,
      count: 0,
      message: "All saved advertisements have been cleared.",
    });
  } catch (error) {
    console.error("Clear Favorites Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to clear saved advertisements.",
    });
  }
};
