import { alchemy, sepolia } from "@account-kit/infra";

/**
 * Alchemy Account Kit configuration for Sepolia Testnet.
 */

export const ALCHEMY_API_KEY = process.env.ALCHEMY_API_KEY || "";
export const GAS_MANAGER_POLICY_ID = process.env.ALCHEMY_GAS_MANAGER_POLICY_ID || "";

if (!ALCHEMY_API_KEY) {
  console.warn("[alchemy] WARNING: ALCHEMY_API_KEY not set. Smart account features will be unavailable.");
  console.warn("[alchemy] Get one from https://dashboard.alchemy.com → Ethereum Sepolia");
}

// Alchemy transport for Sepolia
export const getAlchemyTransport = () => {
  if (!ALCHEMY_API_KEY) {
    throw new Error("ALCHEMY_API_KEY is not set. Get one from dashboard.alchemy.com");
  }
  return alchemy({ apiKey: ALCHEMY_API_KEY });
};

// Sepolia chain (from @account-kit/infra)
export const chain = sepolia;

// Alchemy JSON-RPC endpoint for Sepolia
export const ALCHEMY_RPC_URL = `https://eth-sepolia.g.alchemy.com/v2/${ALCHEMY_API_KEY}`;
