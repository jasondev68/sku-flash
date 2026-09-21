require("@nomiclabs/hardhat-ethers");
require("dotenv").config();

const RPC = process.env.ARC_RPC;
const PK = process.env.ARC_PRIVATE_KEY;

module.exports = {
  solidity: "0.8.20",
  networks: {
    arc: {
      url: RPC,
      accounts: PK ? [PK] : [],
      chainId: 5042002,
    },
  },
};
