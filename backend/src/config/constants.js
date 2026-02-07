// Sepolia Testnet (Chain ID 11155111) configuration

export const CHAIN_CONFIG = {
  chainId: 11155111,
  name: "Sepolia Testnet",
  rpc: process.env.SEPOLIA_RPC || `https://eth-sepolia.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY || ""}`,
  explorer: "https://sepolia.etherscan.io",
  blockTime: 12, // seconds
};

// Token addresses on Sepolia (test tokens — not real value)
export const TOKENS = {
  USDT: process.env.USDT_ADDRESS || "0xaA8E23Fb1079EA71e0a56F48a2aA51851D8433D0", // USDT on Sepolia
  BTCB: process.env.BTCB_ADDRESS || "0x0000000000000000000000000000000000000000", // N/A on Sepolia
  WETH: process.env.WETH_ADDRESS || "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14", // Wrapped ETH on Sepolia
};

// Token decimals
export const DECIMALS = {
  USDT: 6, // Aave test USDT uses 6 decimals (like real USDT)
  BTCB: 18,
  WETH: 18,
};

// Venus Protocol - Isolated Pools (BSC Testnet)
// Pool 1: "Stablecoins" pool
export const VENUS_POOL_1 = {
  name: "Pool Stablecoins",
  comptroller: process.env.VENUS_POOL1_COMPTROLLER || "0x10b57706AD2345e590c2eA4DC02faef0d9f5b08B",
  vUSDT: process.env.VENUS_POOL1_VUSDT || "0x3338988d0beb4419Acb8fE624218754053362D06",
  vBTCB: process.env.VENUS_POOL1_VBTCB || "0xb6e9322C49FD75a367Fcb17B0Fcd62C5070EbCBe",
};

// Pool 2: "DeFi" pool
export const VENUS_POOL_2 = {
  name: "Pool DeFi",
  comptroller: process.env.VENUS_POOL2_COMPTROLLER || "0x23a73971A6B9f6580c048B9CB188869B2A2aA2aD",
  vUSDT: process.env.VENUS_POOL2_VUSDT || "0x80CC30811e362aC9aB857C3d7875CbcCc0b65750",
  vBTCB: process.env.VENUS_POOL2_VBTCB || "0x2E7222e51c0f6e98610A1543Aa3836E092CDe62c",
};

// Venus Core Pool
export const VENUS_CORE = {
  comptroller: process.env.VENUS_CORE_COMPTROLLER || "0x94d1820b2D1c7c7452A163983Dc888CEC546b77D",
  poolRegistry: process.env.VENUS_POOL_REGISTRY || "0xC85491616Fa949E048F3aAc39fbf5b0B72c6A142",
};

// PancakeSwap V3 (BSC Testnet)
export const PANCAKESWAP = {
  smartRouter: process.env.PANCAKE_ROUTER || "0x1b81D678ffb9C0263b24A97847620C99d213eB14",
  factory: process.env.PANCAKE_V3_FACTORY || "0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865",
  quoter: process.env.PANCAKE_QUOTER || "0xbC203d7f83677c7ed3F7acEc959963E7F4ECC5C2",
  defaultFeeTier: 2500, // 0.25%
};

// Deployed contract addresses (legacy - kept for reference)
export const DEPLOYED = {
  smartWalletFactory: process.env.SMART_WALLET_FACTORY || "",
  positionSwitcher: process.env.POSITION_SWITCHER || "",
};

// Alchemy Account Kit configuration
export const ALCHEMY = {
  apiKey: process.env.ALCHEMY_API_KEY || "",
  gasManagerPolicyId: process.env.ALCHEMY_GAS_MANAGER_POLICY_ID || "",
  bundlerUrl: `https://eth-sepolia.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY || ""}`,
};

// ERC20 ABI (minimal)
export const ERC20_ABI = [
  "function balanceOf(address owner) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
  "function transfer(address to, uint256 amount) returns (bool)",
  "function transferFrom(address from, address to, uint256 amount) returns (bool)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function totalSupply() view returns (uint256)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
  "event Approval(address indexed owner, address indexed spender, uint256 value)",
];

// Venus vToken ABI (minimal)
export const VTOKEN_ABI = [
  "function mint(uint256 mintAmount) returns (uint256)",
  "function redeem(uint256 redeemTokens) returns (uint256)",
  "function redeemUnderlying(uint256 redeemAmount) returns (uint256)",
  "function borrow(uint256 borrowAmount) returns (uint256)",
  "function repayBorrow(uint256 repayAmount) returns (uint256)",
  "function balanceOf(address owner) view returns (uint256)",
  "function balanceOfUnderlying(address owner) returns (uint256)",
  "function borrowBalanceCurrent(address account) returns (uint256)",
  "function borrowBalanceStored(address account) view returns (uint256)",
  "function borrowRatePerBlock() view returns (uint256)",
  "function supplyRatePerBlock() view returns (uint256)",
  "function underlying() view returns (address)",
  "function exchangeRateCurrent() returns (uint256)",
  "function exchangeRateStored() view returns (uint256)",
  "function totalBorrows() view returns (uint256)",
  "function getCash() view returns (uint256)",
];

// Venus Comptroller ABI (minimal)
export const COMPTROLLER_ABI = [
  "function enterMarkets(address[] vTokens) returns (uint256[])",
  "function exitMarket(address vToken) returns (uint256)",
  "function getAccountLiquidity(address account) view returns (uint256, uint256, uint256)",
  "function markets(address vToken) view returns (bool isListed, uint256 collateralFactorMantissa)",
  "function oracle() view returns (address)",
];

// SmartWallet ABI
export const SMART_WALLET_ABI = [
  "function owner() view returns (address)",
  "function operator() view returns (address)",
  "function operatorApproved() view returns (bool)",
  "function initialize(address _owner)",
  "function approveOperator(address _operator)",
  "function revokeOperator()",
  "function execute(address target, uint256 value, bytes data) returns (bytes)",
  "function executeBatch(address[] targets, uint256[] values, bytes[] datas) returns (bytes[])",
  "function withdrawTokens(address token, uint256 amount)",
  "function getTokenBalance(address token) view returns (uint256)",
  "event OperatorSet(address indexed operator)",
  "event Executed(address indexed target, uint256 value, bytes data)",
];

// SmartWalletFactory ABI
export const SMART_WALLET_FACTORY_ABI = [
  "function createWallet(address owner) returns (address)",
  "function getWallet(address owner) view returns (address)",
  "function computeWalletAddress(address owner) view returns (address)",
  "function totalWallets() view returns (uint256)",
  "event WalletCreated(address indexed owner, address indexed wallet)",
];

// PancakeSwap Router ABI (minimal)
export const PANCAKE_ROUTER_ABI = [
  "function exactInputSingle((address tokenIn, address tokenOut, uint24 fee, address recipient, uint256 amountIn, uint256 amountOutMinimum, uint160 sqrtPriceLimitX96)) payable returns (uint256 amountOut)",
  "function exactInput((bytes path, address recipient, uint256 amountIn, uint256 amountOutMinimum)) payable returns (uint256 amountOut)",
];

// Price Oracle ABI
export const PRICE_ORACLE_ABI = [
  "function getUnderlyingPrice(address vToken) view returns (uint256)",
];

// Blocks per year on BSC (approx 3s per block)
export const BLOCKS_PER_YEAR = 10512000;
