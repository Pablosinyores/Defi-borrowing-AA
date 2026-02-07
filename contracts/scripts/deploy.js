const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying contracts with account:", deployer.address);
  console.log("Balance:", hre.ethers.formatEther(await hre.ethers.provider.getBalance(deployer.address)));

  // BSC Testnet addresses
  const PANCAKE_V3_FACTORY = process.env.PANCAKE_V3_FACTORY || "0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865";
  const USDT = process.env.USDT_ADDRESS || "0x337610d27c682E347C9cD60BD4b3b107C9d34dDd";
  const BTCB = process.env.BTCB_ADDRESS || "0x6ce8dA28E2f864420840cF74474eFf5fD80E65B8";

  // 1. Deploy SmartWalletFactory
  console.log("\n1. Deploying SmartWalletFactory...");
  const SmartWalletFactory = await hre.ethers.getContractFactory("SmartWalletFactory");
  const factory = await SmartWalletFactory.deploy();
  await factory.waitForDeployment();
  const factoryAddress = await factory.getAddress();
  console.log("SmartWalletFactory deployed to:", factoryAddress);

  // 2. Deploy PositionSwitcher
  console.log("\n2. Deploying PositionSwitcher...");
  const PositionSwitcher = await hre.ethers.getContractFactory("PositionSwitcher");
  const switcher = await PositionSwitcher.deploy(PANCAKE_V3_FACTORY, USDT, BTCB);
  await switcher.waitForDeployment();
  const switcherAddress = await switcher.getAddress();
  console.log("PositionSwitcher deployed to:", switcherAddress);

  // Output deployment summary
  console.log("\n========================================");
  console.log("DEPLOYMENT SUMMARY");
  console.log("========================================");
  console.log("Network:", hre.network.name);
  console.log("SmartWalletFactory:", factoryAddress);
  console.log("PositionSwitcher:", switcherAddress);
  console.log("========================================");

  // Save deployment addresses
  const fs = require("fs");
  const deployments = {
    network: hre.network.name,
    chainId: 97,
    contracts: {
      SmartWalletFactory: factoryAddress,
      PositionSwitcher: switcherAddress,
    },
    externalContracts: {
      PANCAKE_V3_FACTORY,
      USDT,
      BTCB,
    },
    timestamp: new Date().toISOString(),
  };

  fs.writeFileSync(
    "./deployments.json",
    JSON.stringify(deployments, null, 2)
  );
  console.log("\nDeployment addresses saved to deployments.json");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
