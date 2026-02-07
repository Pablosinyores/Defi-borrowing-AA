import mongoose from "mongoose";

const sessionKeySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    publicKey: { type: String, required: true },
    encryptedPrivateKey: { type: String, required: true },
    iv: { type: String, required: true },
    authTag: { type: String, required: true },
    sessionId: { type: String, default: null },
    permissions: [{ type: mongoose.Schema.Types.Mixed }],
    expiresAt: { type: Date, required: true },
    isActive: { type: Boolean, default: false },
    chainId: { type: Number, default: 97 },
  },
  { timestamps: true }
);

// Only one active session key per user
sessionKeySchema.index({ userId: 1, isActive: 1 });

export default mongoose.model("SessionKey", sessionKeySchema);
