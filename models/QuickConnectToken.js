import mongoose from "mongoose";

const quickConnectTokenSchema = new mongoose.Schema(
  {
    provider: {
      type: String,
      default: "quickconnect",
      unique: true,
      index: true,
    },
    accessToken: {
      type: String,
      required: true,
    },
    refreshToken: {
      type: String,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

const QuickConnectToken =
  mongoose.models.QuickConnectToken ||
  mongoose.model("QuickConnectToken", quickConnectTokenSchema);

export default QuickConnectToken;
