import { ethers } from "ethers";
import { CHAIN_CONFIG } from "./constants.js";

// JSON-RPC provider for Sepolia Testnet
export const provider = new ethers.JsonRpcProvider(CHAIN_CONFIG.rpc);

// Backend relayer wallet (pays gas for users)
let relayerWallet = null;

export const getRelayerWallet = () => {
  if (!relayerWallet) {
    if (!process.env.RELAYER_PRIVATE_KEY) {
      console.warn("WARNING: RELAYER_PRIVATE_KEY not set. Gasless transactions will fail.");
      return null;
    }
    relayerWallet = new ethers.Wallet(process.env.RELAYER_PRIVATE_KEY, provider);
  }
  return relayerWallet;
};

export default provider;
