import { Router } from "express";
import { authMiddleware } from "../middleware/auth.js";
import { supplyAndBorrow, repayLoan, getAllPoolsInfo } from "../services/venus.js";
import Position from "../models/Position.js";
import { VENUS_POOL_1, VENUS_POOL_2 } from "../config/constants.js";

const POOLS_MAP = {
  pool1: VENUS_POOL_1,
  pool2: VENUS_POOL_2,
};

const router = Router();

/**
 * GET /api/borrow/pools
 * Get available lending pools with APR, liquidity, etc.
 */
router.get("/pools", authMiddleware, async (req, res) => {
  try {
    const pools = await getAllPoolsInfo();
    res.json({ pools });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/borrow/supply-and-borrow
 * Supply collateral and borrow USDT.
 */
router.post("/supply-and-borrow", authMiddleware, async (req, res) => {
  try {
    if (!req.user?.smartWalletAddress || !req.user?.sessionKeyActive) {
      return res.status(400).json({ error: "Wallet not set up or session key not active" });
    }

    const { poolKey, collateralAmount, borrowAmount } = req.body;
    if (!poolKey || !collateralAmount || !borrowAmount) {
      return res.status(400).json({
        error: "poolKey, collateralAmount, and borrowAmount are required",
      });
    }

    if (!POOLS_MAP[poolKey]) {
      return res.status(400).json({ error: "Invalid pool key. Use pool1 or pool2." });
    }

    const receipt = await supplyAndBorrow(
      req.user._id,
      poolKey,
      collateralAmount,
      borrowAmount
    );

    // Create position record
    const pool = POOLS_MAP[poolKey];
    await Position.create({
      userId: req.user._id,
      smartWalletAddress: req.user.smartWalletAddress,
      pool: {
        name: pool.name,
        comptroller: pool.comptroller,
        vTokenCollateral: pool.vBTCB,
        vTokenBorrow: pool.vUSDT,
      },
      collateralAmount,
      borrowedAmount: borrowAmount,
      status: "active",
    });

    res.json({
      message: `Supplied ${collateralAmount} BTCB, borrowed ${borrowAmount} USDT from ${pool.name}`,
      txHash: receipt.hash,
    });
  } catch (error) {
    console.error("Borrow error:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/borrow/repay
 * Repay USDT loan.
 */
router.post("/repay", authMiddleware, async (req, res) => {
  try {
    if (!req.user?.smartWalletAddress || !req.user?.sessionKeyActive) {
      return res.status(400).json({ error: "Wallet not set up or session key not active" });
    }

    const { poolKey, amount } = req.body;
    if (!poolKey || !amount) {
      return res.status(400).json({ error: "poolKey and amount required" });
    }

    const receipt = await repayLoan(
      req.user._id,
      poolKey,
      amount
    );

    // Update position
    await Position.findOneAndUpdate(
      {
        userId: req.user._id,
        "pool.comptroller": POOLS_MAP[poolKey].comptroller,
        status: "active",
      },
      { status: "closed" }
    );

    res.json({
      message: `Repaid ${amount} USDT`,
      txHash: receipt.hash,
    });
  } catch (error) {
    console.error("Repay error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
