export const API_URL = import.meta.env.VITE_API_URL || "/api";

export const SEPOLIA = {
  chainId: 11155111,
  name: "Sepolia Testnet",
  rpc: import.meta.env.VITE_SEPOLIA_RPC || "https://rpc.sepolia.org",
  explorer: "https://sepolia.etherscan.io",
};

// Keep BSC_TESTNET as alias for backwards compatibility in Dashboard.jsx
export const BSC_TESTNET = SEPOLIA;
