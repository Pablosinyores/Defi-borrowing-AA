import { ethers } from "ethers";
import provider, { getRelayerWallet } from "../config/provider.js";
import {
  DEPLOYED,
  SMART_WALLET_FACTORY_ABI,
  SMART_WALLET_ABI,
} from "../config/constants.js";
import User from "../models/User.js";
import Transaction from "../models/Transaction.js";

/**
 * Creates a smart wallet for the user via the factory contract.
 * The relayer pays gas.
 */
export const createSmartWallet = async (userEoaAddress, userId) => {
  const relayer = getRelayerWallet();
  if (!relayer) throw new Error("Relayer wallet not configured");

  const factory = new ethers.Contract(
    DEPLOYED.smartWalletFactory,
    SMART_WALLET_FACTORY_ABI,
    relayer
  );

  // Check if wallet already exists
  const existing = await factory.getWallet(userEoaAddress);
  if (existing !== ethers.ZeroAddress) {
    return existing;
  }

  const tx = await factory.createWallet(userEoaAddress);
  const receipt = await tx.wait();

  // Parse the WalletCreated event
  const event = receipt.logs.find((log) => {
    try {
      const parsed = factory.interface.parseLog(log);
      return parsed.name === "WalletCreated";
    } catch {
      return false;
    }
  });

  let walletAddress;
  if (event) {
    const parsed = factory.interface.parseLog(event);
    walletAddress = parsed.args.wallet;
  } else {
    walletAddress = await factory.getWallet(userEoaAddress);
  }

  // Record transaction
  await Transaction.create({
    userId,
    type: "approve",
    txHash: receipt.hash,
    status: "confirmed",
    details: { description: "Smart wallet created" },
    gasUsed: receipt.gasUsed.toString(),
  });

  return walletAddress;
};

/**
 * Set the backend relayer as the operator on the user's smart wallet.
 * This is called after the user signs approval on the frontend.
 */
export const setOperator = async (smartWalletAddress, userId) => {
  const relayer = getRelayerWallet();
  if (!relayer) throw new Error("Relayer wallet not configured");

  const wallet = new ethers.Contract(
    smartWalletAddress,
    SMART_WALLET_ABI,
    relayer
  );

  // Note: approveOperator must be called by the owner (user's EOA).
  // The user signs this transaction on the frontend, and it gets relayed.
  // For now, this checks if operator is already set.
  const currentOperator = await wallet.operator();
  const isApproved = await wallet.operatorApproved();

  return { operator: currentOperator, approved: isApproved };
};

/**
 * Execute a call via the smart wallet (as operator).
 */
export const executeViaWallet = async (smartWalletAddress, target, value, data, userId, txType, details) => {
  const relayer = getRelayerWallet();
  if (!relayer) throw new Error("Relayer wallet not configured");

  const wallet = new ethers.Contract(
    smartWalletAddress,
    SMART_WALLET_ABI,
    relayer
  );

  const tx = await wallet.execute(target, value, data);
  const receipt = await tx.wait();

  // Record transaction
  await Transaction.create({
    userId,
    type: txType,
    txHash: receipt.hash,
    status: "confirmed",
    details,
    gasUsed: receipt.gasUsed.toString(),
  });

  return receipt;
};

/**
 * Execute a batch of calls via the smart wallet.
 */
export const executeBatchViaWallet = async (smartWalletAddress, targets, values, datas, userId, txType, details) => {
  const relayer = getRelayerWallet();
  if (!relayer) throw new Error("Relayer wallet not configured");

  const wallet = new ethers.Contract(
    smartWalletAddress,
    SMART_WALLET_ABI,
    relayer
  );

  const tx = await wallet.executeBatch(targets, values, datas);
  const receipt = await tx.wait();

  await Transaction.create({
    userId,
    type: txType,
    txHash: receipt.hash,
    status: "confirmed",
    details,
    gasUsed: receipt.gasUsed.toString(),
  });

  return receipt;
};

/**
 * Get token balance of a smart wallet.
 */
export const getWalletBalance = async (smartWalletAddress, tokenAddress) => {
  const wallet = new ethers.Contract(
    smartWalletAddress,
    SMART_WALLET_ABI,
    provider
  );
  return await wallet.getTokenBalance(tokenAddress);
};
