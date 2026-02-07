import { ethers } from "ethers";
import {
  VENUS_POOL_1,
  VENUS_POOL_2,
  TOKENS,
  DECIMALS,
  VTOKEN_ABI,
  COMPTROLLER_ABI,
  ERC20_ABI,
} from "../config/constants.js";
import { sendBatchUserOp } from "./aaWallet.js";
import Position from "../models/Position.js";

const POOLS = {
  pool1: VENUS_POOL_1,
  pool2: VENUS_POOL_2,
};

/**
 * Switch a borrow position from one Venus isolated pool to another
 * using batch UserOperations (repay → withdraw → supply → borrow).
 *
 * Requires the user to have USDT in their account to repay the source debt.
 */
export const switchPosition = async (
  userId,
  smartWalletAddress,
  sourcePoolKey,
  destPoolKey,
  repayAmount,
  collateralAmount
) => {
  const sourcePool = POOLS[sourcePoolKey];
  const destPool = POOLS[destPoolKey];
  if (!sourcePool || !destPool) throw new Error("Invalid pool key");

  const iface = new ethers.Interface(VTOKEN_ABI);
  const erc20Iface = new ethers.Interface(ERC20_ABI);
  const comptrollerIface = new ethers.Interface(COMPTROLLER_ABI);

  const repayWei = ethers.parseUnits(repayAmount, DECIMALS.USDT);
  const collateralWei = ethers.parseUnits(collateralAmount, DECIMALS.BTCB);

  // Update position status
  await Position.updateMany(
    { smartWalletAddress, status: "active" },
    { status: "switching" }
  );

  try {
    // Batch UserOperation: repay → withdraw → enter dest market → supply → borrow
    const calls = [
      // 1. Approve USDT for repayment to source pool
      {
        target: TOKENS.USDT,
        data: erc20Iface.encodeFunctionData("approve", [sourcePool.vUSDT, repayWei]),
        value: 0n,
      },
      // 2. Repay USDT debt in source pool
      {
        target: sourcePool.vUSDT,
        data: iface.encodeFunctionData("repayBorrow", [repayWei]),
        value: 0n,
      },
      // 3. Redeem BTCB collateral from source pool
      {
        target: sourcePool.vBTCB,
        data: iface.encodeFunctionData("redeemUnderlying", [collateralWei]),
        value: 0n,
      },
      // 4. Enter markets in destination pool
      {
        target: destPool.comptroller,
        data: comptrollerIface.encodeFunctionData("enterMarkets", [[destPool.vBTCB]]),
        value: 0n,
      },
      // 5. Approve BTCB for destination pool
      {
        target: TOKENS.BTCB,
        data: erc20Iface.encodeFunctionData("approve", [destPool.vBTCB, collateralWei]),
        value: 0n,
      },
      // 6. Supply BTCB to destination pool
      {
        target: destPool.vBTCB,
        data: iface.encodeFunctionData("mint", [collateralWei]),
        value: 0n,
      },
      // 7. Borrow USDT from destination pool
      {
        target: destPool.vUSDT,
        data: iface.encodeFunctionData("borrow", [repayWei]),
        value: 0n,
      },
    ];

    const receipt = await sendBatchUserOp(userId, calls, "position_switch", {
      pool: `${sourcePool.name} → ${destPool.name}`,
      amountIn: collateralAmount,
      amountOut: repayAmount,
      description: `Switched position from ${sourcePool.name} to ${destPool.name}`,
    });

    // Update position records
    await Position.updateMany(
      { smartWalletAddress, "pool.comptroller": sourcePool.comptroller },
      { status: "closed" }
    );

    await Position.create({
      userId,
      smartWalletAddress,
      pool: {
        name: destPool.name,
        comptroller: destPool.comptroller,
        vTokenCollateral: destPool.vBTCB,
        vTokenBorrow: destPool.vUSDT,
      },
      collateralAmount,
      borrowedAmount: repayAmount,
      status: "active",
    });

    return receipt;
  } catch (error) {
    // Revert status on failure
    await Position.updateMany(
      { smartWalletAddress, status: "switching" },
      { status: "active" }
    );
    throw error;
  }
};
