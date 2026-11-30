import mongoose from "mongoose";

const favoriteSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    advertisement: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Advertisement",
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate favourite entries for the same user and advertisement
favoriteSchema.index({ user: 1, advertisement: 1 }, { unique: true });

export const Favorite = mongoose.model("Favorite", favoriteSchema);
export default Favorite;
