// =========================
// CONFIG CONTRACT BuildWithArc
// =========================

// Địa chỉ contract Jason vừa deploy trên Arc Testnet
const BUILD_WITH_ARC_ADDRESS = "0xf9F2811101943d4A7dC43bE181Dc9B3C00BA0f65";

// ABI của BuildWithArc.sol
const BUILD_WITH_ARC_ABI = [
  {
    "inputs": [],
    "name": "gm",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "string", "name": "deployType", "type": "string" }],
    "name": "deployBase",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "gmCount",
    "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "", "type": "address" }],
    "name": "userGMCount",
    "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "address", "name": "user", "type": "address" },
      { "indexed": false, "internalType": "uint256", "name": "totalUserGM", "type": "uint256" },
      { "indexed": false, "internalType": "uint256", "name": "globalGM", "type": "uint256" }
    ],
    "name": "JasonGM",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "address", "name": "user", "type": "address" },
      { "indexed": false, "internalType": "string", "name": "deployType", "type": "string" },
      { "indexed": false, "internalType": "uint256", "name": "timestamp", "type": "uint256" }
    ],
    "name": "JasonDeploy",
    "type": "event"
  }
];

// Thông tin chain ARC Testnet
const ARC_CHAIN = {
  chainId: "0x4CE852", // 5042002
  chainName: "Circle ARC Testnet",
  nativeCurrency: {
    name: "USDC",
    symbol: "USDC",
    decimals: 6
  },
  rpcUrls: ["https://rpc.testnet.arc.network"],
  blockExplorerUrls: ["https://testnet.arcscan.app"]
};

let injectedProvider;    // window.okxwallet / window.ethereum
let ethersProvider;      // ethers.BrowserProvider
let signer;              // ethers signer
let contract;            // BuildWithArc contract instance
let walletAddress = "";  // địa chỉ ví hiện tại

// Ghi log ra box systemLog
function writeLog(msg, color = "#0ff") {
  const logEl = document.getElementById("systemLog");
  logEl.innerHTML += `<br><span style="color:${color}">[${new Date().toLocaleTimeString()}] ${msg}</span>`;
  logEl.scrollTop = logEl.scrollHeight;
}

// =========================
// KẾT NỐI VÍ
// =========================
async function connectWallet() {
  if (!window.okxwallet && !window.ethereum) {
    alert("Không tìm thấy ví OKX / MetaMask.");
    return;
  }

  injectedProvider = window.okxwallet || window.ethereum;

  try {
    // 1. Kết nối ví
    const accounts = await injectedProvider.request({
      method: "eth_requestAccounts"
    });
    walletAddress = accounts[0];

    // 2. Thêm / switch sang Arc Testnet
    await injectedProvider.request({
      method: "wallet_addEthereumChain",
      params: [ARC_CHAIN]
    });

    // 3. Tạo ethers provider + signer + contract
    ethersProvider = new ethers.BrowserProvider(injectedProvider);
    signer = await ethersProvider.getSigner();
    contract = new ethers.Contract(
      BUILD_WITH_ARC_ADDRESS,
      BUILD_WITH_ARC_ABI,
      signer
    );

    // 4. Cập nhật nút ví
    const walletBtn = document.getElementById("walletBtn");
    walletBtn.textContent =
      walletAddress.slice(0, 6) + "..." + walletAddress.slice(-4);

    writeLog(`💚 Connected: ${walletAddress}`);

  } catch (err) {
    console.error("Wallet connect error:", err);
    alert("Kết nối ví thất bại.");
  }
}

// =========================
// GM: GỌI contract.gm()
// =========================
async function handleGM() {
  if (!contract || !walletAddress) {
    alert("Vui lòng kết nối ví trước.");
    return;
  }

  try {
    writeLog("GM tx sending...", "yellow");
    const tx = await contract.gm();
    writeLog(`GM tx hash: ${tx.hash}`, "yellow");

    const receipt = await tx.wait();
    if (receipt.status === 1) {
      // Lấy số GM từ contract
      const globalGM = await contract.gmCount();
      const userGM = await contract.userGMCount(walletAddress);

      // Cập nhật UI streak/total nếu có
      const streakEl = document.getElementById("streak");
      const totalEl = document.getElementById("total");
      if (streakEl) streakEl.textContent = `🔥 Streak: ${Number(userGM)}`;
      if (totalEl) totalEl.textContent = `Total: ${Number(globalGM)}`;

      writeLog(`✅ GM thành công — UserGM: ${userGM}, GlobalGM: ${globalGM}`, "lime");
    } else {
      writeLog("⚠️ GM tx reverted", "orange");
    }
  } catch (e) {
    console.error(e);
    writeLog(`❌ GM error: ${e.message}`, "red");
  }
}

// =========================
// DEPLOY: GỌI contract.deployBase(type)
// =========================
async function handleDeploy(type) {
  if (!contract || !walletAddress) {
    alert("Vui lòng kết nối ví trước.");
    return;
  }

  try {
    writeLog(`Deploy ${type} tx sending...`, "yellow");
    const tx = await contract.deployBase(type);
    writeLog(`Deploy ${type} tx hash: ${tx.hash}`, "yellow");

    const receipt = await tx.wait();
    if (receipt.status === 1) {
      writeLog(`✅ Deploy ${type} thành công`, "lime");
    } else {
      writeLog(`⚠️ Deploy ${type} reverted`, "orange");
    }
  } catch (e) {
    console.error(e);
    writeLog(`❌ Deploy ${type} error: ${e.message}`, "red");
  }
}

// =========================
// GẮN EVENT SAU KHI DOM LOAD
// =========================
document.addEventListener("DOMContentLoaded", () => {
  // Nút connect
  const btn = document.querySelector(".bg-green-200");
  if (btn) {
    btn.id = "walletBtn";
    btn.addEventListener("click", connectWallet);
  }

  // Nút GM
  const gmBtn = document.getElementById("gmBtn");
  if (gmBtn) {
    gmBtn.addEventListener("click", handleGM);
  }

  // Các nút deploy SIMPLE / VAULT / MEMO
  document.querySelectorAll(".deployBtn").forEach((b) => {
    b.addEventListener("click", () => {
      const type = b.dataset.type || "SIMPLE";
      handleDeploy(type);
    });
  });
});
