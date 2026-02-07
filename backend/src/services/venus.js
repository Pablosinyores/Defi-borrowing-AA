import { ethers } from "ethers";
import provider from "../config/provider.js";
import {
  TOKENS,
  DECIMALS,
  VENUS_POOL_1,
  VENUS_POOL_2,
  VTOKEN_ABI,
  COMPTROLLER_ABI,
  ERC20_ABI,
  PRICE_ORACLE_ABI,
  BLOCKS_PER_YEAR,
} from "../config/constants.js";
import { sendBatchUserOp } from "./aaWallet.js";

const POOLS = {
  pool1: VENUS_POOL_1,
  pool2: VENUS_POOL_2,
};

/**
 * Get pool info including APR, liquidity, and market data.
 */
export const getPoolInfo = async (poolKey) => {
  const pool = POOLS[poolKey];
  if (!pool) throw new Error(`Unknown pool: ${poolKey}`);

  const vUSDT = new ethers.Contract(pool.vUSDT, VTOKEN_ABI, provider);
  const vBTCB = new ethers.Contract(pool.vBTCB, VTOKEN_ABI, provider);
  const comptroller = new ethers.Contract(pool.comptroller, COMPTROLLER_ABI, provider);

  try {
    const [borrowRate, supplyRate, totalBorrows, cash, market] = await Promise.all([
      vUSDT.borrowRatePerBlock(),
      vBTCB.supplyRatePerBlock(),
      vUSDT.totalBorrows(),
      vUSDT.getCash(),
      comptroller.markets(pool.vBTCB),
    ]);

    const borrowAPR = (Number(borrowRate) * BLOCKS_PER_YEAR) / 1e18 * 100;
    const supplyAPR = (Number(supplyRate) * BLOCKS_PER_YEAR) / 1e18 * 100;
    const collateralFactor = Number(market.collateralFactorMantissa) / 1e18 * 100;

    return {
      poolName: pool.name,
      comptroller: pool.comptroller,
      borrowAPR: borrowAPR.toFixed(2),
      supplyAPR: supplyAPR.toFixed(2),
      availableLiquidity: ethers.formatUnits(cash, DECIMALS.USDT),
      totalBorrows: ethers.formatUnits(totalBorrows, DECIMALS.USDT),
      collateralFactor: collateralFactor.toFixed(2),
    };
  } catch (error) {
    console.error(`Error fetching pool info for ${poolKey}:`, error.message);
    return {
      poolName: pool.name,
      comptroller: pool.comptroller,
      borrowAPR: "N/A",
      supplyAPR: "N/A",
      availableLiquidity: "N/A",
      totalBorrows: "N/A",
      collateralFactor: "N/A",
      error: error.message,
    };
  }
};

/**
 * Get all pools info.
 */
export const getAllPoolsInfo = async () => {
  const [pool1, pool2] = await Promise.all([
    getPoolInfo("pool1"),
    getPoolInfo("pool2"),
  ]);
  return { pool1, pool2 };
};

/**
 * Supply collateral (BTCB) to a Venus pool and borrow USDT.
 * Executed via session key → Alchemy Modular Account V2 UserOperation.
 */
export const supplyAndBorrow = async (
  userId,
  poolKey,
  collateralAmount,
  borrowAmount
) => {
  const pool = POOLS[poolKey];
  if (!pool) throw new Error(`Unknown pool: ${poolKey}`);

  const iface = new ethers.Interface(VTOKEN_ABI);
  const erc20Iface = new ethers.Interface(ERC20_ABI);
  const comptrollerIface = new ethers.Interface(COMPTROLLER_ABI);

  const collateralWei = ethers.parseUnits(collateralAmount, DECIMALS.BTCB);
  const borrowWei = ethers.parseUnits(borrowAmount, DECIMALS.USDT);

  // Batch UserOperation: enterMarkets → approve BTCB → mint vBTCB → borrow USDT
  const calls = [
    {
      target: pool.comptroller,
      data: comptrollerIface.encodeFunctionData("enterMarkets", [[pool.vBTCB]]),
      value: 0n,
    },
    {
      target: TOKENS.BTCB,
      data: erc20Iface.encodeFunctionData("approve", [pool.vBTCB, collateralWei]),
      value: 0n,
    },
    {
      target: pool.vBTCB,
      data: iface.encodeFunctionData("mint", [collateralWei]),
      value: 0n,
    },
    {
      target: pool.vUSDT,
      data: iface.encodeFunctionData("borrow", [borrowWei]),
      value: 0n,
    },
  ];

  const receipt = await sendBatchUserOp(userId, calls, "borrow", {
    pool: pool.name,
    tokenIn: "BTCB",
    amountIn: collateralAmount,
    tokenOut: "USDT",
    amountOut: borrowAmount,
    description: `Supplied ${collateralAmount} BTCB, borrowed ${borrowAmount} USDT from ${pool.name}`,
  });

  return receipt;
};

/**
 * Repay USDT loan in a Venus pool.
 * Executed via session key → Alchemy UserOperation.
 */
export const repayLoan = async (userId, poolKey, repayAmount) => {
  const pool = POOLS[poolKey];
  if (!pool) throw new Error(`Unknown pool: ${poolKey}`);

  const iface = new ethers.Interface(VTOKEN_ABI);
  const erc20Iface = new ethers.Interface(ERC20_ABI);
  const repayWei = ethers.parseUnits(repayAmount, DECIMALS.USDT);

  const calls = [
    {
      target: TOKENS.USDT,
      data: erc20Iface.encodeFunctionData("approve", [pool.vUSDT, repayWei]),
      value: 0n,
    },
    {
      target: pool.vUSDT,
      data: iface.encodeFunctionData("repayBorrow", [repayWei]),
      value: 0n,
    },
  ];

  const receipt = await sendBatchUserOp(userId, calls, "repay", {
    pool: pool.name,
    tokenIn: "USDT",
    amountIn: repayAmount,
    description: `Repaid ${repayAmount} USDT to ${pool.name}`,
  });

  return receipt;
};

/**
 * Get user's position in a Venus pool.
 */
export const getUserPosition = async (smartWalletAddress, poolKey) => {
  const pool = POOLS[poolKey];
  if (!pool) throw new Error(`Unknown pool: ${poolKey}`);

  const vUSDT = new ethers.Contract(pool.vUSDT, VTOKEN_ABI, provider);
  const vBTCB = new ethers.Contract(pool.vBTCB, VTOKEN_ABI, provider);

  try {
    const [vBTCBBalance, borrowBalance] = await Promise.all([
      vBTCB.balanceOf(smartWalletAddress),
      vUSDT.borrowBalanceStored(smartWalletAddress),
    ]);

    const exchangeRate = await vBTCB.exchangeRateStored();
    const collateralUnderlying = (BigInt(vBTCBBalance) * BigInt(exchangeRate)) / BigInt(1e18);

    return {
      poolName: pool.name,
      poolKey,
      collateralSupplied: ethers.formatUnits(collateralUnderlying, DECIMALS.BTCB),
      vTokenBalance: ethers.formatUnits(vBTCBBalance, 8),
      borrowedAmount: ethers.formatUnits(borrowBalance, DECIMALS.USDT),
      hasPosition: vBTCBBalance > 0n || borrowBalance > 0n,
    };
  } catch (error) {
    console.error(`Error fetching position for ${poolKey}:`, error.message);
    return {
      poolName: pool.name,
      poolKey,
      collateralSupplied: "0",
      vTokenBalance: "0",
      borrowedAmount: "0",
      hasPosition: false,
      error: error.message,
    };
  }
};

/**
 * Get all positions for a user across all pools.
 */
export const getAllUserPositions = async (smartWalletAddress) => {
  const [pos1, pos2] = await Promise.all([
    getUserPosition(smartWalletAddress, "pool1"),
    getUserPosition(smartWalletAddress, "pool2"),
  ]);
  return { pool1: pos1, pool2: pos2 };
};
