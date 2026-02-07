import { createModularAccountV2Client, predictModularAccountV2Address } from "@account-kit/smart-contracts";
import { LocalAccountSigner } from "@aa-sdk/core";
import { generatePrivateKey, privateKeyToAddress } from "viem/accounts";
import { chain, getAlchemyTransport, GAS_MANAGER_POLICY_ID } from "../config/alchemy.js";
import { encrypt, decrypt } from "./encryption.js";
import SessionKey from "../models/SessionKey.js";
import Transaction from "../models/Transaction.js";
import provider from "../config/provider.js";
import { ethers } from "ethers";
import { ERC20_ABI } from "../config/constants.js";

// Session key expiry: 30 days
const SESSION_EXPIRY_SECONDS = 30 * 24 * 60 * 60;

// Default Alchemy MAv2 factory & SMA implementation addresses (deployed on all chains including BSC Testnet)
const MAV2_FACTORY_ADDRESS = "0x00000000000017c61b5bEe81050EC8eFc9c6fecd";
const SMA_IMPLEMENTATION_ADDRESS = "0x000000000000c5A9089039570Dd36455b5C07383";

/**
 * Generate a signer key for a user, encrypt it, store in DB, and compute the
 * counterfactual Modular Account V2 (SMA) address.
 *
 * Architecture note:
 * Alchemy's wallet_createSession API requires EIP-7702 delegation, which BSC Testnet
 * does not support. Instead, we use a backend-managed signer that IS the owner of
 * the Alchemy Modular Account V2. The user authenticates via Privy (email → EOA),
 * and the backend creates + manages the smart account on their behalf.
 *
 * @returns {{ smartWalletAddress: string, signerAddress: string }}
 */
export async function generateSignerKey(userId) {
  // Deactivate any existing keys for this user
  await SessionKey.updateMany(
    { userId, isActive: true },
    { isActive: false }
  );

  // Generate new key pair
  const privateKey = generatePrivateKey();
  const signerAddress = privateKeyToAddress(privateKey);

  // Encrypt the private key (AES-256-GCM)
  const { encrypted, iv, authTag } = encrypt(privateKey);

  // Compute smart account address from signer (not from EOA)
  const smartWalletAddress = predictModularAccountV2Address({
    factoryAddress: MAV2_FACTORY_ADDRESS,
    implementationAddress: SMA_IMPLEMENTATION_ADDRESS,
    salt: 0n,
    type: "SMA",
    ownerAddress: signerAddress,
  });

  const expiresAt = new Date(Date.now() + SESSION_EXPIRY_SECONDS * 1000);

  await SessionKey.create({
    userId,
    publicKey: signerAddress,
    encryptedPrivateKey: encrypted,
    iv,
    authTag,
    expiresAt,
    isActive: true,
    chainId: chain.id,
  });

  return { smartWalletAddress, signerAddress };
}

/**
 * Get an Alchemy Modular Account V2 client using the user's active signer key.
 * The signer is the owner of the smart account — it can sign all UserOperations.
 * Gas is sponsored by the Alchemy Gas Manager.
 */
export async function getSmartAccountClient(userId) {
  const sessionKey = await SessionKey.findOne({
    userId,
    isActive: true,
    expiresAt: { $gt: new Date() },
  });

  if (!sessionKey) {
    throw new Error("No active signer key found. User must activate their account first.");
  }

  // Decrypt the signer private key
  const privateKey = decrypt({
    encrypted: sessionKey.encryptedPrivateKey,
    iv: sessionKey.iv,
    authTag: sessionKey.authTag,
  });

  const signer = LocalAccountSigner.privateKeyToAccountSigner(privateKey);

  const client = await createModularAccountV2Client({
    mode: "default",
    chain,
    transport: getAlchemyTransport(),
    signer,
    ...(GAS_MANAGER_POLICY_ID ? { policyId: GAS_MANAGER_POLICY_ID } : {}),
  });

  return client;
}

/**
 * Send a single UserOperation via the smart account client.
 */
export async function sendUserOp(userId, target, value, data, txType, details) {
  const client = await getSmartAccountClient(userId);

  const result = await client.sendUserOperation({
    uo: {
      target,
      data: data || "0x",
      value: BigInt(value || 0),
    },
  });

  // Wait for the UserOp to be included
  const txHash = await client.waitForUserOperationTransaction(result);

  // Record transaction in DB
  await Transaction.create({
    userId,
    type: txType,
    txHash,
    status: "confirmed",
    details,
    gasUsed: "0", // Gas paid by Alchemy Gas Manager
    gasPaidBy: "alchemy-gas-manager",
  });

  return { hash: txHash };
}

/**
 * Send a batch of calls as a single UserOperation.
 * Each call is { target: address, data: bytes, value: bigint }
 */
export async function sendBatchUserOp(userId, calls, txType, details) {
  const client = await getSmartAccountClient(userId);

  const uoCalls = calls.map((call) => ({
    target: call.target,
    data: call.data || "0x",
    value: BigInt(call.value || 0),
  }));

  const result = await client.sendUserOperation({
    uo: uoCalls,
  });

  const txHash = await client.waitForUserOperationTransaction(result);

  await Transaction.create({
    userId,
    type: txType,
    txHash,
    status: "confirmed",
    details,
    gasUsed: "0",
    gasPaidBy: "alchemy-gas-manager",
  });

  return { hash: txHash };
}

/**
 * Get ERC-20 token balance for a smart account (read-only).
 */
export async function getWalletBalance(smartAccountAddress, tokenAddress) {
  const token = new ethers.Contract(tokenAddress, ERC20_ABI, provider);
  return await token.balanceOf(smartAccountAddress);
}
