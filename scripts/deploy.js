const hre = require("hardhat");

// async function main() {
//   const BuildWithArc = await hre.ethers.getContractFactory("BuildWithArc");
//   const buildWithArc = await BuildWithArc.deploy();

//   await buildWithArc.deployed();

//   console.log("🚀 BuildWithArc deployed to:", buildWithArc.address);
// }

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying with:", deployer.address);

  const Scoreboard = await hre.ethers.getContractFactory("Scoreboard");
  const scoreboard = await Scoreboard.deploy();

  await scoreboard.deployed();   // ⬅️ đúng cho ethers v5

  console.log("Scoreboard deployed to:", scoreboard.address);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});



// main().catch((error) => {
//   console.error(error);
//   process.exitCode = 1;
// });
