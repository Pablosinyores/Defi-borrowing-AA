import axios from "axios";
import { API_URL } from "../config/constants";

const api = axios.create({
  baseURL: API_URL,
  headers: { "Content-Type": "application/json" },
});

// Store the token getter so the interceptor can refresh tokens automatically
let _getAccessToken = null;

export const setTokenGetter = (getter) => {
  _getAccessToken = getter;
};

// Attach auth token to every request
export const setAuthToken = (token) => {
  if (token) {
    api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common["Authorization"];
  }
};

// Auto-refresh token before each request
api.interceptors.request.use(async (config) => {
  if (_getAccessToken) {
    try {
      const token = await _getAccessToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // If token refresh fails, proceed with existing header
    }
  }
  return config;
});

// Auth
export const registerUser = (email, eoaAddress) =>
  api.post("/auth/register", { email, eoaAddress });

export const getMe = () => api.get("/auth/me");

// Wallet
export const getBalances = () => api.get("/wallet/balances");
export const activateAccount = () => api.post("/wallet/activate-account");
export const testTransfer = (to, amount, tokenAddress, mode) =>
  api.post("/wallet/test-transfer", { to, amount, tokenAddress, mode });
export const depositUsdt = (from, amount) =>
  api.post("/wallet/deposit", { from, amount });
export const transferUsdt = (to, amount) =>
  api.post("/wallet/transfer-usdt", { to, amount });

// Swap
export const swapUsdtToBtcb = (amount, minAmountOut) =>
  api.post("/swap/usdt-to-btcb", { amount, minAmountOut });
export const swapBtcbToUsdt = (amount, minAmountOut) =>
  api.post("/swap/btcb-to-usdt", { amount, minAmountOut });
export const getSwapQuote = (tokenIn, tokenOut, amount) =>
  api.get("/swap/quote", { params: { tokenIn, tokenOut, amount } });

// Borrow
export const getPools = () => api.get("/borrow/pools");
export const supplyAndBorrow = (poolKey, collateralAmount, borrowAmount) =>
  api.post("/borrow/supply-and-borrow", { poolKey, collateralAmount, borrowAmount });
export const repayLoan = (poolKey, amount) =>
  api.post("/borrow/repay", { poolKey, amount });

// Positions
export const getPositions = () => api.get("/positions");
export const switchPosition = (sourcePool, destPool, repayAmount, collateralAmount) =>
  api.post("/positions/switch", { sourcePool, destPool, repayAmount, collateralAmount });
export const getTransactions = (page = 1) =>
  api.get("/positions/transactions", { params: { page } });

export default api;
