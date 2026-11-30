import express from "express";
import {
  createAdvertisement,
  getApprovedAdvertisements,
  getFeaturedAdvertisements,
  getAdvertisementBySlug,
  searchAdvertisements,
  getRelatedAdvertisements,
  getMyAdvertisements,
  updateAdvertisement,
  deleteAdvertisement,
} from "../controllers/advertisementController.js";
import { toggleFavorite, removeFavorite } from "../controllers/favoriteController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Public routes
router.get("/", getApprovedAdvertisements);
router.get("/featured", getFeaturedAdvertisements);
router.get("/search", searchAdvertisements);
router.get("/slug/:slug", getAdvertisementBySlug);
router.get("/:id/related", getRelatedAdvertisements);

// Protected routes (Favorites & Seller)
router.post("/:id/favorite", protect, toggleFavorite);
router.delete("/:id/favorite", protect, removeFavorite);
router.post("/", protect, createAdvertisement);
router.get("/my", protect, getMyAdvertisements);
router.put("/:id", protect, updateAdvertisement);
router.delete("/:id", protect, deleteAdvertisement);

export default router;
