import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    privyId: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true },
    eoaAddress: { type: String, required: true },
    smartWalletAddress: { type: String, default: null },
    operatorApproved: { type: Boolean, default: false },
    sessionKeyActive: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
