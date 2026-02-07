import { Router } from "express";
import { ethers } from "ethers";
import { authMiddleware } from "../middleware/auth.js";
import { generateSignerKey, getWalletBalance, sendUserOp } from "../services/aaWallet.js";
import { ERC20_ABI } from "../config/constants.js";
import { TOKENS, DECIMALS } from "../config/constants.js";
import provider from "../config/provider.js";

const router = Router();

/**
 * GET /api/wallet/balances
 * Get token balances for the user's smart account.
 */
router.get("/balances", authMiddleware, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: "User not found" });
    }

    if (!req.user.smartWalletAddress) {
      return res.json({
        smartWalletAddress: null,
        balances: { ETH: "0", USDT: "0" },
      });
    }

    const walletAddr = req.user.smartWalletAddress;

    const ethBalance = await provider.getBalance(walletAddr);

    // Try to get USDT balance, but don't fail if token contract doesn't exist
    let usdtBalance = 0n;
    try {
      usdtBalance = await getWalletBalance(walletAddr, TOKENS.USDT);
    } catch {
      // Token contract might not exist on this network
    }

    res.json({
      smartWalletAddress: walletAddr,
      balances: {
        ETH: ethers.formatEther(ethBalance),
        USDT: ethers.formatUnits(usdtBalance, DECIMALS.USDT),
      },
    });
  } catch (error) {
    console.error("Balance fetch error:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/wallet/activate-account
 * Generate a backend-managed signer key, compute the Alchemy Modular Account V2
 * address, and save it to the user record.
 */
router.post("/activate-account", authMiddleware, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: "User not registered" });
    }

    if (req.user.sessionKeyActive && req.user.smartWalletAddress) {
      return res.json({
        message: "Account already activated",
        smartWalletAddress: req.user.smartWalletAddress,
        sessionKeyActive: true,
      });
    }

    const { smartWalletAddress, signerAddress } = await generateSignerKey(req.user._id);

    req.user.smartWalletAddress = smartWalletAddress;
    req.user.sessionKeyActive = true;
    req.user.operatorApproved = true;
    await req.user.save();

    res.json({
      message: "Smart account activated. Backend can now sign transactions on your behalf.",
      smartWalletAddress,
      signerAddress,
      sessionKeyActive: true,
    });
  } catch (error) {
    console.error("Account activation error:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/wallet/test-transfer
 * Send a transaction via the smart account to verify everything works.
 *
 * Supports two modes:
 *   - mode: "ping" (default) — sends 0 ETH to self. Tests: SA deployment, signer, gas sponsorship.
 *   - mode: "erc20" — sends ERC-20 tokens. Requires the SA to hold tokens.
 */
router.post("/test-transfer", authMiddleware, async (req, res) => {
  try {
    if (!req.user?.smartWalletAddress || !req.user?.sessionKeyActive) {
      return res.status(400).json({ error: "Account not activated. Call /activate-account first." });
    }

    const { to, amount, tokenAddress, mode } = req.body;
    const recipient = to || req.user.smartWalletAddress;

    // Default: ping mode (send 0 ETH — no funds needed)
    if (!mode || mode === "ping") {
      const receipt = await sendUserOp(
        req.user._id,
        recipient,       // target = recipient address
        0,               // value = 0 ETH
        "0x",            // data = empty (plain ETH transfer)
        "test_ping",
        { description: `Ping (0 ETH) to ${recipient}` }
      );

      return res.json({
        message: "Ping transaction successful! SA deployed and gas sponsored.",
        txHash: receipt.hash,
        from: req.user.smartWalletAddress,
        to: recipient,
        amount: "0",
        mode: "ping",
      });
    }

    // ERC-20 transfer mode
    const target = tokenAddress || TOKENS.USDT;
    const transferAmount = amount || "0.01";
    const decimals = DECIMALS.USDT;
    const amountWei = ethers.parseUnits(transferAmount, decimals);

    const erc20Iface = new ethers.Interface(ERC20_ABI);
    const transferData = erc20Iface.encodeFunctionData("transfer", [recipient, amountWei]);

    const receipt = await sendUserOp(
      req.user._id,
      target,
      0,
      transferData,
      "test_transfer",
      { description: `Transfer ${transferAmount} tokens to ${recipient}` }
    );

    res.json({
      message: "ERC-20 transfer successful",
      txHash: receipt.hash,
      from: req.user.smartWalletAddress,
      to: recipient,
      amount: transferAmount,
      mode: "erc20",
    });
  } catch (error) {
    console.error("Test transfer error:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/wallet/deposit
 * Pull USDT from an external address into the Smart Account via transferFrom.
 * Prerequisite: the source address must have already approved this SA to spend their USDT.
 *
 * Body: { from: string, amount: string }
 */
router.post("/deposit", authMiddleware, async (req, res) => {
  try {
    if (!req.user?.smartWalletAddress || !req.user?.sessionKeyActive) {
      return res.status(400).json({ error: "Account not activated. Call /activate-account first." });
    }

    const { from, amount } = req.body;
    if (!from || !amount) {
      return res.status(400).json({ error: "Missing required fields: from, amount" });
    }

    if (!ethers.isAddress(from)) {
      return res.status(400).json({ error: "Invalid 'from' address" });
    }

    const saAddress = req.user.smartWalletAddress;
    const amountWei = ethers.parseUnits(amount, DECIMALS.USDT);

    // Check allowance first
    const usdt = new ethers.Contract(TOKENS.USDT, ERC20_ABI, provider);
    const allowance = await usdt.allowance(from, saAddress);
    if (allowance < amountWei) {
      return res.status(400).json({
        error: `Insufficient allowance. The source address must approve your SA (${saAddress}) to spend at least ${amount} USDT. Current allowance: ${ethers.formatUnits(allowance, DECIMALS.USDT)} USDT.`,
      });
    }

    // Check source balance
    const srcBalance = await usdt.balanceOf(from);
    if (srcBalance < amountWei) {
      return res.status(400).json({
        error: `Source address has insufficient USDT balance. Has: ${ethers.formatUnits(srcBalance, DECIMALS.USDT)}, need: ${amount}`,
      });
    }

    // SA calls transferFrom(from, sa, amount) on USDT contract
    const erc20Iface = new ethers.Interface(ERC20_ABI);
    const calldata = erc20Iface.encodeFunctionData("transferFrom", [from, saAddress, amountWei]);

    const receipt = await sendUserOp(
      req.user._id,
      TOKENS.USDT,
      0,
      calldata,
      "deposit",
      { description: `Deposit ${amount} USDT from ${from}` }
    );

    res.json({
      message: `Deposited ${amount} USDT into Smart Account`,
      txHash: receipt.hash,
      from,
      to: saAddress,
      amount,
    });
  } catch (error) {
    console.error("Deposit error:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/wallet/transfer-usdt
 * Transfer USDT from the Smart Account to a recipient address.
 *
 * Body: { to: string, amount: string }
 */
router.post("/transfer-usdt", authMiddleware, async (req, res) => {
  try {
    if (!req.user?.smartWalletAddress || !req.user?.sessionKeyActive) {
      return res.status(400).json({ error: "Account not activated. Call /activate-account first." });
    }

    const { to, amount } = req.body;
    if (!to || !amount) {
      return res.status(400).json({ error: "Missing required fields: to, amount" });
    }

    if (!ethers.isAddress(to)) {
      return res.status(400).json({ error: "Invalid 'to' address" });
    }

    const amountWei = ethers.parseUnits(amount, DECIMALS.USDT);

    // Check SA's USDT balance
    const saBalance = await getWalletBalance(req.user.smartWalletAddress, TOKENS.USDT);
    if (saBalance < amountWei) {
      return res.status(400).json({
        error: `Insufficient USDT balance. SA has: ${ethers.formatUnits(saBalance, DECIMALS.USDT)}, need: ${amount}`,
      });
    }

    // SA calls transfer(to, amount) on USDT contract
    const erc20Iface = new ethers.Interface(ERC20_ABI);
    const calldata = erc20Iface.encodeFunctionData("transfer", [to, amountWei]);

    const receipt = await sendUserOp(
      req.user._id,
      TOKENS.USDT,
      0,
      calldata,
      "transfer",
      { description: `Transfer ${amount} USDT to ${to}` }
    );

    res.json({
      message: `Transferred ${amount} USDT to ${to}`,
      txHash: receipt.hash,
      from: req.user.smartWalletAddress,
      to,
      amount,
    });
  } catch (error) {
    console.error("Transfer USDT error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
