// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./interfaces/IVenus.sol";
import "./interfaces/IPancakeV3.sol";
import "./SmartWallet.sol";

/**
 * @title PositionSwitcher
 * @notice Moves a borrow position between two Venus isolated pools using PancakeSwap V3 flash swaps.
 *
 * Flow:
 * 1. Flash borrow USDT from PancakeSwap V3 pool
 * 2. Repay existing USDT debt in source Venus pool
 * 3. Withdraw BTCB collateral from source pool
 * 4. Deposit BTCB collateral into destination pool
 * 5. Borrow USDT from destination pool
 * 6. Repay flash loan + fee
 */
contract PositionSwitcher is IPancakeV3SwapCallback, Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    IPancakeV3Factory public immutable pancakeFactory;
    address public immutable usdt;
    address public immutable btcb;

    struct SwitchParams {
        address smartWallet;
        address sourceComptroller;
        address sourceVTokenCollateral; // vBTCB in source pool
        address sourceVTokenBorrow;     // vUSDT in source pool
        address destComptroller;
        address destVTokenCollateral;   // vBTCB in dest pool
        address destVTokenBorrow;       // vUSDT in dest pool
        uint256 repayAmount;            // USDT debt to repay
        uint256 collateralAmount;       // BTCB to move
    }

    event PositionSwitched(
        address indexed smartWallet,
        address sourceComptroller,
        address destComptroller,
        uint256 debtMoved,
        uint256 collateralMoved
    );

    constructor(
        address _pancakeFactory,
        address _usdt,
        address _btcb
    ) Ownable(msg.sender) {
        pancakeFactory = IPancakeV3Factory(_pancakeFactory);
        usdt = _usdt;
        btcb = _btcb;
    }

    function switchPosition(SwitchParams calldata params) external onlyOwner nonReentrant {
        // Find the PancakeSwap V3 pool for USDT/BTCB to do flash swap
        address pool = pancakeFactory.getPool(usdt, btcb, 2500); // 0.25% fee tier
        if (pool == address(0)) {
            pool = pancakeFactory.getPool(usdt, btcb, 500); // try 0.05%
        }
        if (pool == address(0)) {
            pool = pancakeFactory.getPool(usdt, btcb, 10000); // try 1%
        }
        require(pool != address(0), "PositionSwitcher: no pool found");

        // Determine token ordering in the pool
        address token0 = IPancakeV3Pool(pool).token0();
        uint256 amount0 = token0 == usdt ? params.repayAmount : 0;
        uint256 amount1 = token0 == usdt ? 0 : params.repayAmount;

        // Initiate flash swap - callback will handle the position switch
        IPancakeV3Pool(pool).flash(
            address(this),
            amount0,
            amount1,
            abi.encode(params)
        );
    }

    /// @notice PancakeSwap V3 flash callback
    function pancakeV3FlashCallback(
        uint256 fee0,
        uint256 fee1,
        bytes calldata data
    ) external override {
        SwitchParams memory params = abi.decode(data, (SwitchParams));

        // Verify callback is from a legitimate PancakeSwap pool
        address expectedPool = pancakeFactory.getPool(usdt, btcb, IPancakeV3Pool(msg.sender).fee());
        require(msg.sender == expectedPool, "PositionSwitcher: invalid callback");

        uint256 flashFee = fee0 > 0 ? fee0 : fee1;

        // Step 1: Repay existing debt in source pool via the SmartWallet
        SmartWallet wallet = SmartWallet(payable(params.smartWallet));

        // Approve USDT to source vToken for repayment
        IERC20(usdt).safeTransfer(params.smartWallet, params.repayAmount);
        wallet.execute(
            usdt,
            0,
            abi.encodeWithSelector(IERC20.approve.selector, params.sourceVTokenBorrow, params.repayAmount)
        );
        wallet.execute(
            params.sourceVTokenBorrow,
            0,
            abi.encodeWithSelector(IVToken.repayBorrow.selector, params.repayAmount)
        );

        // Step 2: Withdraw collateral from source pool
        wallet.execute(
            params.sourceVTokenCollateral,
            0,
            abi.encodeWithSelector(IVToken.redeemUnderlying.selector, params.collateralAmount)
        );

        // Transfer collateral from wallet to this contract temporarily
        wallet.execute(
            btcb,
            0,
            abi.encodeWithSelector(IERC20.transfer.selector, address(this), params.collateralAmount)
        );

        // Step 3: Deposit collateral into destination pool
        IERC20(btcb).safeTransfer(params.smartWallet, params.collateralAmount);

        // Enter market in destination pool
        address[] memory markets = new address[](1);
        markets[0] = params.destVTokenCollateral;
        wallet.execute(
            params.destComptroller,
            0,
            abi.encodeWithSelector(IComptroller.enterMarkets.selector, markets)
        );

        wallet.execute(
            btcb,
            0,
            abi.encodeWithSelector(IERC20.approve.selector, params.destVTokenCollateral, params.collateralAmount)
        );
        wallet.execute(
            params.destVTokenCollateral,
            0,
            abi.encodeWithSelector(IVToken.mint.selector, params.collateralAmount)
        );

        // Step 4: Borrow USDT from destination pool
        wallet.execute(
            params.destVTokenBorrow,
            0,
            abi.encodeWithSelector(IVToken.borrow.selector, params.repayAmount + flashFee)
        );

        // Transfer borrowed USDT back to this contract to repay flash loan
        wallet.execute(
            usdt,
            0,
            abi.encodeWithSelector(IERC20.transfer.selector, address(this), params.repayAmount + flashFee)
        );

        // Step 5: Repay flash loan
        IERC20(usdt).safeTransfer(msg.sender, params.repayAmount + flashFee);

        emit PositionSwitched(
            params.smartWallet,
            params.sourceComptroller,
            params.destComptroller,
            params.repayAmount,
            params.collateralAmount
        );
    }
}
