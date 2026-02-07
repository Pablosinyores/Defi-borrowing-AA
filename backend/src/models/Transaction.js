import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: {
      type: String,
      enum: ["deposit", "transfer", "swap", "supply", "borrow", "repay", "withdraw", "position_switch", "approve", "test_ping", "test_transfer"],
      required: true,
    },
    txHash: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "confirmed", "failed"],
      default: "pending",
    },
    details: {
      tokenIn: String,
      tokenOut: String,
      amountIn: String,
      amountOut: String,
      pool: String,
      description: String,
    },
    gasUsed: String,
    gasPaidBy: { type: String, default: "relayer" },
  },
  { timestamps: true }
);

export default mongoose.model("Transaction", transactionSchema);
