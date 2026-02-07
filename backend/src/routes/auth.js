import { Router } from "express";
import User from "../models/User.js";
import { authMiddleware } from "../middleware/auth.js";

const router = Router();

/**
 * POST /api/auth/register
 * Called after Privy login. Creates user record.
 * Smart account address is computed later during /wallet/activate-account.
 */
router.post("/register", authMiddleware, async (req, res) => {
  try {
    const { email, eoaAddress } = req.body;

    if (!email) {
      return res.status(400).json({ error: "email is required" });
    }

    // Check if user exists
    let user = await User.findOne({ privyId: req.privyId });

    if (user) {
      // Update eoaAddress if it wasn't set before and is now available
      if (!user.eoaAddress && eoaAddress) {
        user.eoaAddress = eoaAddress;
        await user.save();
      }
      return res.json({
        message: "User already registered",
        user: {
          id: user._id,
          email: user.email,
          eoaAddress: user.eoaAddress,
          smartWalletAddress: user.smartWalletAddress,
          operatorApproved: user.operatorApproved,
          sessionKeyActive: user.sessionKeyActive,
        },
      });
    }

    // Create user (SA address computed during activate-account step)
    user = await User.create({
      privyId: req.privyId,
      email,
      eoaAddress,
    });

    res.status(201).json({
      message: "User registered successfully",
      user: {
        id: user._id,
        email: user.email,
        eoaAddress: user.eoaAddress,
        smartWalletAddress: user.smartWalletAddress,
        operatorApproved: user.operatorApproved,
        sessionKeyActive: user.sessionKeyActive,
      },
    });
  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/auth/me
 * Get current user info.
 */
router.get("/me", authMiddleware, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(404).json({ error: "User not found. Please register first." });
    }
    res.json({
      user: {
        id: req.user._id,
        email: req.user.email,
        eoaAddress: req.user.eoaAddress,
        smartWalletAddress: req.user.smartWalletAddress,
        operatorApproved: req.user.operatorApproved,
        sessionKeyActive: req.user.sessionKeyActive,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
