import express from "express";
import {
  getFavorites,
  getFavoriteIds,
  toggleFavorite,
  removeFavorite,
  clearFavorites,
} from "../controllers/favoriteController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// All favorite routes require authentication
router.use(protect);

router.route("/").get(getFavorites).delete(clearFavorites);
router.get("/ids", getFavoriteIds);
router.post("/toggle/:adId", toggleFavorite);
router.post("/:adId", toggleFavorite);
router.delete("/:adId", removeFavorite);

export default router;
