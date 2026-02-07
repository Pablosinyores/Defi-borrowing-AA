import mongoose from "mongoose";

const positionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    smartWalletAddress: { type: String, required: true },
    pool: {
      name: { type: String, required: true },
      comptroller: { type: String, required: true },
      vTokenCollateral: { type: String, required: true },
      vTokenBorrow: { type: String, required: true },
    },
    collateralToken: { type: String, default: "BTCB" },
    borrowToken: { type: String, default: "USDT" },
    collateralAmount: { type: String, default: "0" },
    borrowedAmount: { type: String, default: "0" },
    status: {
      type: String,
      enum: ["active", "closed", "liquidated", "switching"],
      default: "active",
    },
  },
  { timestamps: true }
);

export default mongoose.model("Position", positionSchema);
