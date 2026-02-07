// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title SmartWallet
 * @notice Per-user smart contract wallet controlled by owner (Privy EOA) and backend operator.
 * User gives one-time approval by setting the operator. After that, the backend
 * can execute any DeFi operation on the user's behalf (gasless for the user).
 */
contract SmartWallet is ReentrancyGuard {
    using SafeERC20 for IERC20;

    address public owner;
    address public operator;
    address public factory;
    bool public operatorApproved;

    event OperatorSet(address indexed operator);
    event OperatorRevoked();
    event Executed(address indexed target, uint256 value, bytes data);
    event TokensDeposited(address indexed token, uint256 amount);
    event TokensWithdrawn(address indexed token, address indexed to, uint256 amount);

    modifier onlyOwner() {
        require(msg.sender == owner, "SmartWallet: not owner");
        _;
    }

    modifier onlyOwnerOrOperator() {
        require(
            msg.sender == owner || (msg.sender == operator && operatorApproved),
            "SmartWallet: not authorized"
        );
        _;
    }

    modifier onlyFactory() {
        require(msg.sender == factory, "SmartWallet: not factory");
        _;
    }

    constructor() {
        factory = msg.sender;
    }

    function initialize(address _owner) external onlyFactory {
        require(owner == address(0), "SmartWallet: already initialized");
        owner = _owner;
    }

    /// @notice One-time approval: set the backend operator
    function approveOperator(address _operator) external onlyOwner {
        require(_operator != address(0), "SmartWallet: zero address");
        operator = _operator;
        operatorApproved = true;
        emit OperatorSet(_operator);
    }

    /// @notice Revoke operator access
    function revokeOperator() external onlyOwner {
        operatorApproved = false;
        emit OperatorRevoked();
    }

    /// @notice Execute an arbitrary call (for DeFi operations)
    function execute(
        address target,
        uint256 value,
        bytes calldata data
    ) external onlyOwnerOrOperator nonReentrant returns (bytes memory) {
        (bool success, bytes memory result) = target.call{value: value}(data);
        require(success, "SmartWallet: execution failed");
        emit Executed(target, value, data);
        return result;
    }

    /// @notice Execute multiple calls in a batch
    function executeBatch(
        address[] calldata targets,
        uint256[] calldata values,
        bytes[] calldata datas
    ) external onlyOwnerOrOperator nonReentrant returns (bytes[] memory results) {
        require(
            targets.length == values.length && values.length == datas.length,
            "SmartWallet: length mismatch"
        );

        results = new bytes[](targets.length);
        for (uint256 i = 0; i < targets.length; i++) {
            (bool success, bytes memory result) = targets[i].call{value: values[i]}(datas[i]);
            require(success, "SmartWallet: batch execution failed");
            results[i] = result;
            emit Executed(targets[i], values[i], datas[i]);
        }
    }

    /// @notice Withdraw tokens back to owner
    function withdrawTokens(address token, uint256 amount) external onlyOwner {
        IERC20(token).safeTransfer(owner, amount);
        emit TokensWithdrawn(token, owner, amount);
    }

    /// @notice Get token balance
    function getTokenBalance(address token) external view returns (uint256) {
        return IERC20(token).balanceOf(address(this));
    }

    receive() external payable {}
}
