import { Router } from "express";
import { authMiddleware } from "../middleware/auth.js";
import { getAllUserPositions } from "../services/venus.js";
import { switchPosition } from "../services/positionSwitcher.js";
import Position from "../models/Position.js";
import Transaction from "../models/Transaction.js";

const router = Router();

/**
 * GET /api/positions
 * Get user's active positions across all Venus pools.
 */
router.get("/", authMiddleware, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: "User not found" });
    }

    if (!req.user.smartWalletAddress) {
      // No wallet yet - return empty positions instead of 400
      return res.json({
        onChain: {
          pool1: { poolName: "Pool Stablecoins", poolKey: "pool1", collateralSupplied: "0", vTokenBalance: "0", borrowedAmount: "0", hasPosition: false },
          pool2: { poolName: "Pool DeFi", poolKey: "pool2", collateralSupplied: "0", vTokenBalance: "0", borrowedAmount: "0", hasPosition: false },
        },
        history: [],
      });
    }

    // Get on-chain positions
    const onChainPositions = await getAllUserPositions(req.user.smartWalletAddress);

    // Get DB positions for metadata
    const dbPositions = await Position.find({
      userId: req.user._id,
    }).sort({ createdAt: -1 });

    res.json({
      onChain: onChainPositions,
      history: dbPositions,
    });
  } catch (error) {
    console.error("Positions error:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/positions/switch
 * Switch position from one Venus pool to another using flash swaps.
 */
router.post("/switch", authMiddleware, async (req, res) => {
  try {
    if (!req.user?.smartWalletAddress || !req.user?.sessionKeyActive) {
      return res.status(400).json({ error: "Wallet not set up or session key not active" });
    }

    const { sourcePool, destPool, repayAmount, collateralAmount } = req.body;
    if (!sourcePool || !destPool || !repayAmount || !collateralAmount) {
      return res.status(400).json({
        error: "sourcePool, destPool, repayAmount, and collateralAmount required",
      });
    }

    if (sourcePool === destPool) {
      return res.status(400).json({ error: "Source and destination pools must be different" });
    }

    const receipt = await switchPosition(
      req.user._id,
      req.user.smartWalletAddress,
      sourcePool,
      destPool,
      repayAmount,
      collateralAmount
    );

    res.json({
      message: `Position switched from ${sourcePool} to ${destPool}`,
      txHash: receipt.hash,
    });
  } catch (error) {
    console.error("Position switch error:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/positions/transactions
 * Get transaction history.
 */
router.get("/transactions", authMiddleware, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: "User not found" });
    }

    const { page = 1, limit = 20 } = req.query;

    const transactions = await Transaction.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    const total = await Transaction.countDocuments({ userId: req.user._id });

    res.json({
      transactions,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
