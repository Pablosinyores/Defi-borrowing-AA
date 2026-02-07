import { ethers } from "ethers";
import provider from "../config/provider.js";
import {
  TOKENS,
  DECIMALS,
  PANCAKESWAP,
  ERC20_ABI,
  PANCAKE_ROUTER_ABI,
} from "../config/constants.js";
import { sendBatchUserOp } from "./aaWallet.js";

/**
 * Swap USDT → BTCB via PancakeSwap V3.
 * Executed via session key → Alchemy Modular Account V2 UserOperation.
 */
export const swapUSDTtoBTCB = async (userId, smartWalletAddress, amountIn, minAmountOut = "0") => {
  const erc20Iface = new ethers.Interface(ERC20_ABI);
  const routerIface = new ethers.Interface(PANCAKE_ROUTER_ABI);

  const amountInWei = ethers.parseUnits(amountIn, DECIMALS.USDT);
  const minOutWei = ethers.parseUnits(minAmountOut, DECIMALS.BTCB);

  const calls = [
    {
      target: TOKENS.USDT,
      data: erc20Iface.encodeFunctionData("approve", [PANCAKESWAP.smartRouter, amountInWei]),
      value: 0n,
    },
    {
      target: PANCAKESWAP.smartRouter,
      data: routerIface.encodeFunctionData("exactInputSingle", [
        {
          tokenIn: TOKENS.USDT,
          tokenOut: TOKENS.BTCB,
          fee: PANCAKESWAP.defaultFeeTier,
          recipient: smartWalletAddress,
          amountIn: amountInWei,
          amountOutMinimum: minOutWei,
          sqrtPriceLimitX96: 0,
        },
      ]),
      value: 0n,
    },
  ];

  const receipt = await sendBatchUserOp(userId, calls, "swap", {
    tokenIn: "USDT",
    tokenOut: "BTCB",
    amountIn: amountIn,
    amountOut: minAmountOut,
    description: `Swapped ${amountIn} USDT → BTCB via PancakeSwap`,
  });

  return receipt;
};

/**
 * Swap BTCB → USDT via PancakeSwap V3.
 * Executed via session key → Alchemy Modular Account V2 UserOperation.
 */
export const swapBTCBtoUSDT = async (userId, smartWalletAddress, amountIn, minAmountOut = "0") => {
  const erc20Iface = new ethers.Interface(ERC20_ABI);
  const routerIface = new ethers.Interface(PANCAKE_ROUTER_ABI);

  const amountInWei = ethers.parseUnits(amountIn, DECIMALS.BTCB);
  const minOutWei = ethers.parseUnits(minAmountOut, DECIMALS.USDT);

  const calls = [
    {
      target: TOKENS.BTCB,
      data: erc20Iface.encodeFunctionData("approve", [PANCAKESWAP.smartRouter, amountInWei]),
      value: 0n,
    },
    {
      target: PANCAKESWAP.smartRouter,
      data: routerIface.encodeFunctionData("exactInputSingle", [
        {
          tokenIn: TOKENS.BTCB,
          tokenOut: TOKENS.USDT,
          fee: PANCAKESWAP.defaultFeeTier,
          recipient: smartWalletAddress,
          amountIn: amountInWei,
          amountOutMinimum: minOutWei,
          sqrtPriceLimitX96: 0,
        },
      ]),
      value: 0n,
    },
  ];

  const receipt = await sendBatchUserOp(userId, calls, "swap", {
    tokenIn: "BTCB",
    tokenOut: "USDT",
    amountIn: amountIn,
    amountOut: minAmountOut,
    description: `Swapped ${amountIn} BTCB → USDT via PancakeSwap`,
  });

  return receipt;
};

/**
 * Get a swap quote (estimated output). Read-only, no changes needed.
 */
export const getSwapQuote = async (tokenIn, tokenOut, amountIn) => {
  try {
    const quoterAbi = [
      "function quoteExactInputSingle((address tokenIn, address tokenOut, uint256 amountIn, uint24 fee, uint160 sqrtPriceLimitX96)) returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate)",
    ];
    const quoter = new ethers.Contract(PANCAKESWAP.quoter, quoterAbi, provider);

    const tokenInAddr = TOKENS[tokenIn] || tokenIn;
    const tokenOutAddr = TOKENS[tokenOut] || tokenOut;
    const decimalsIn = DECIMALS[tokenIn] || 18;
    const amountInWei = ethers.parseUnits(amountIn, decimalsIn);

    const result = await quoter.quoteExactInputSingle.staticCall({
      tokenIn: tokenInAddr,
      tokenOut: tokenOutAddr,
      amountIn: amountInWei,
      fee: PANCAKESWAP.defaultFeeTier,
      sqrtPriceLimitX96: 0,
    });

    const decimalsOut = DECIMALS[tokenOut] || 18;
    return {
      amountOut: ethers.formatUnits(result.amountOut, decimalsOut),
      gasEstimate: result.gasEstimate.toString(),
    };
  } catch (error) {
    console.error("Quote error:", error.message);
    return { amountOut: "0", error: error.message };
  }
};
