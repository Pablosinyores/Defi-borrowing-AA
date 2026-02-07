// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./SmartWallet.sol";

/**
 * @title SmartWalletFactory
 * @notice Deploys SmartWallet instances for each user. Uses CREATE2 for deterministic addresses.
 */
contract SmartWalletFactory {
    mapping(address => address) public wallets;
    address[] public allWallets;

    event WalletCreated(address indexed owner, address indexed wallet);

    function createWallet(address owner) external returns (address) {
        require(wallets[owner] == address(0), "Factory: wallet exists");

        bytes32 salt = keccak256(abi.encodePacked(owner));
        SmartWallet wallet = new SmartWallet{salt: salt}();
        wallet.initialize(owner);

        wallets[owner] = address(wallet);
        allWallets.push(address(wallet));

        emit WalletCreated(owner, address(wallet));
        return address(wallet);
    }

    function getWallet(address owner) external view returns (address) {
        return wallets[owner];
    }

    function computeWalletAddress(address owner) external view returns (address) {
        bytes32 salt = keccak256(abi.encodePacked(owner));
        bytes32 hash = keccak256(
            abi.encodePacked(
                bytes1(0xff),
                address(this),
                salt,
                keccak256(type(SmartWallet).creationCode)
            )
        );
        return address(uint160(uint256(hash)));
    }

    function totalWallets() external view returns (uint256) {
        return allWallets.length;
    }
}
