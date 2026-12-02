// Deploy Sentinel stack to HashKey Chain Testnet (chainId 133):
// MockToken -> MockDEX (funded) -> AgentVault (agent = burn wallet) -> deposit.
// Signing: airdrop-engine wallet-ops mainSigner() — vault decrypted in memory only.
// Usage: node scripts/deploy.mjs
import { readFileSync, writeFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { ethers } from "ethers";
import { mainSigner, BOS_ADDRESS } from "../../../airdrop-engine/src/wallet-ops.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const RPC = process.env.HSK_RPC || "https://testnet.hsk.xyz"; // chainId 133 (see README note on endpoints)
const EXPLORER = "https://testnet-explorer.hskchain.net";

const artifact = (n) => JSON.parse(readFileSync(path.join(ROOT, "build", `${n}.json`), "utf8"));

async function deploy(signer, name, args) {
  const a = artifact(name);
  const factory = new ethers.ContractFactory(a.abi, a.bytecode, signer);
  const c = await factory.deploy(...args);
  const tx = c.deploymentTransaction();
  console.log(`[deploy] ${name} tx=${tx.hash}`);
  await c.waitForDeployment();
  const addr = await c.getAddress();
  console.log(`[deploy] ${name} at ${addr}`);
  return { contract: c, address: addr, tx: tx.hash };
}

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC, 133);
  const signer = mainSigner().connect(provider);
  if (signer.address.toLowerCase() !== BOS_ADDRESS.toLowerCase()) throw new Error("signer mismatch");
  const bal = await provider.getBalance(signer.address);
  console.log(`[deploy] signer=${signer.address} balance=${ethers.formatEther(bal)} tHSK rpc=${RPC}`);
  if (bal === 0n) throw new Error("zero balance — faucet first");

  // 1) Mock token (mUSD), 1,000,000 supply to deployer
  const token = await deploy(signer, "MockToken", []);
  const tokenC = token.contract;
  const mintTx = await tokenC.mint(signer.address, ethers.parseEther("1000000"));
  await mintTx.wait();
  console.log(`[deploy] minted 1,000,000 mUSD, tx=${mintTx.hash}`);

  // 2) Mock DEX, base price 100 mUSD per HSK
  const dex = await deploy(signer, "MockDEX", [token.address, ethers.parseEther("100")]);
  const dexC = dex.contract;
  // fund DEX: 500k mUSD inventory + 0.02 HSK float for sell payouts
  const invTx = await tokenC.transfer(dex.address, ethers.parseEther("500000"));
  await invTx.wait();
  console.log(`[deploy] DEX inventory 500,000 mUSD, tx=${invTx.hash}`);
  const floatTx = await signer.sendTransaction({ to: dex.address, value: ethers.parseEther("0.02") });
  await floatTx.wait();
  console.log(`[deploy] DEX HSK float 0.02, tx=${floatTx.hash}`);
  const p = await dexC.price();
  console.log(`[deploy] DEX price now: ${ethers.formatEther(p)} mUSD/HSK`);

  // 3) AgentVault: agent = burn wallet, cap 0.02 HSK/trade, cooldown 5s, stop-loss 25%
  const vault = await deploy(signer, "AgentVault", [
    signer.address,
    ethers.parseEther("0.02"),
    5,
    2500,
  ]);
  const vaultC = vault.contract;
  // 4) Deposit 0.05 HSK into the vault
  const depTx = await vaultC.deposit({ value: ethers.parseEther("0.05") });
  await depTx.wait();
  console.log(`[deploy] vault deposit 0.05 HSK, tx=${depTx.hash}`);

  const out = {
    project: "Sentinel — HSK Testnet Trading Agent",
    network: "HashKey Chain Testnet",
    chainId: 133,
    rpc: RPC,
    explorer: EXPLORER,
    deployedAt: new Date().toISOString(),
    deployer: signer.address,
    contracts: {
      MockToken: { address: token.address, tx: token.tx, mintTx: mintTx.hash },
      MockDEX: { address: dex.address, tx: dex.tx, inventoryTx: invTx.hash, floatTx: floatTx.hash, basePrice: "100 mUSD/HSK" },
      AgentVault: { address: vault.address, tx: vault.tx, depositTx: depTx.hash, agent: signer.address, maxTradeWei: "20000000000000000", cooldownSec: 5, stopLossBps: 2500 },
    },
  };
  writeFileSync(path.join(ROOT, "deployments.json"), JSON.stringify(out, null, 2));
  console.log("[deploy] wrote deployments.json");
  console.log(JSON.stringify(out.contracts, null, 2));
}

main().catch((e) => { console.error("[deploy] FAILED:", e.message); process.exit(1); });
