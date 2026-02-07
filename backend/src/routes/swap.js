import { Router } from "express";
import { authMiddleware } from "../middleware/auth.js";
import { swapUSDTtoBTCB, swapBTCBtoUSDT, getSwapQuote } from "../services/swap.js";

const router = Router();

/**
 * POST /api/swap/usdt-to-btcb
 * Swap USDT → BTCB via PancakeSwap.
 */
router.post("/usdt-to-btcb", authMiddleware, async (req, res) => {
  try {
    if (!req.user?.smartWalletAddress || !req.user?.sessionKeyActive) {
      return res.status(400).json({ error: "Wallet not set up or session key not active" });
    }

    const { amount, minAmountOut } = req.body;
    if (!amount) {
      return res.status(400).json({ error: "amount is required" });
    }

    const receipt = await swapUSDTtoBTCB(
      req.user._id,
      req.user.smartWalletAddress,
      amount,
      minAmountOut || "0"
    );

    res.json({
      message: `Swapped ${amount} USDT → BTCB`,
      txHash: receipt.hash,
    });
  } catch (error) {
    console.error("Swap error:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/swap/btcb-to-usdt
 * Swap BTCB → USDT via PancakeSwap.
 */
router.post("/btcb-to-usdt", authMiddleware, async (req, res) => {
  try {
    if (!req.user?.smartWalletAddress || !req.user?.sessionKeyActive) {
      return res.status(400).json({ error: "Wallet not set up or session key not active" });
    }

    const { amount, minAmountOut } = req.body;
    if (!amount) {
      return res.status(400).json({ error: "amount is required" });
    }

    const receipt = await swapBTCBtoUSDT(
      req.user._id,
      req.user.smartWalletAddress,
      amount,
      minAmountOut || "0"
    );

    res.json({
      message: `Swapped ${amount} BTCB → USDT`,
      txHash: receipt.hash,
    });
  } catch (error) {
    console.error("Swap error:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/swap/quote
 * Get swap quote.
 */
router.get("/quote", authMiddleware, async (req, res) => {
  try {
    const { tokenIn, tokenOut, amount } = req.query;
    if (!tokenIn || !tokenOut || !amount) {
      return res.status(400).json({ error: "tokenIn, tokenOut, and amount required" });
    }

    const quote = await getSwapQuote(tokenIn, tokenOut, amount);
    res.json(quote);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
