// Sentinel — AI Agent Trading (HSK Chain Horizon, Track 1: AI Agent Trading)
// Autonomous trading agent on HashKey Chain Testnet (chainId 133).
//
// Loop: poll MockDEX price -> signal engine (SMA + momentum with per-position
// stop-loss / take-profit) -> risk gate -> execute through AgentVault, whose
// on-chain guards (per-trade cap, cooldown, vault stop-loss freeze) are the
// last line of defense. A conversational CLI lets the operator inspect
// positions/PnL and adjust risk appetite live (status / risk / pause / resume).
//
// Run (dry-run):  node agent/agent.mjs
// Run (live):     EXECUTE=1 MAX_CYCLES=1 node agent/agent.mjs
// Signing: airdrop-engine wallet-ops mainSigner() — vault decrypted in memory
// only; no key material is printed, logged, or written anywhere.
import { readFileSync, writeFileSync, existsSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import readline from "readline";
import { ethers } from "ethers";
import { mainSigner } from "../../../airdrop-engine/src/wallet-ops.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const RPC = process.env.HSK_RPC || "https://testnet.hsk.xyz";
const POLL_MS = Number(process.env.POLL_MS || 2000);
const EXECUTE = process.env.EXECUTE === "1";
const MAX_CYCLES = Number(process.env.MAX_CYCLES || 0); // 0 = unlimited
const MAX_RUNTIME_SEC = Number(process.env.MAX_RUNTIME_SEC || 0);

const RISK = {
  maxPositionPct: Number(process.env.MAX_POSITION_PCT || 15), // % of vault HSK balance per buy
  stopLossPct: Number(process.env.STOP_LOSS_PCT || 4),
  takeProfitPct: Number(process.env.TAKE_PROFIT_PCT || 6),
  smaWindow: Number(process.env.SMA_WINDOW || 20),
  momentumMin: Number(process.env.MOMENTUM_MIN || 0.0004),
};

// --- Signal engine -----------------------------------------------------------
export function decide(prices, position, risk = RISK) {
  const n = risk.smaWindow;
  if (prices.length < n + 2) return { action: "HOLD", reason: "warming up" };
  const last = prices[prices.length - 1];
  const prev = prices[prices.length - 2];
  const sma = prices.slice(-n).reduce((a, b) => a + b, 0) / n;
  const momentum = (last - prev) / prev;
  if (position) {
    const pnl = (last - position.entry) / position.entry;
    if (pnl <= -risk.stopLossPct / 100) return { action: "SELL", reason: `stop-loss ${(pnl * 100).toFixed(2)}%` };
    if (pnl >= risk.takeProfitPct / 100) return { action: "SELL", reason: `take-profit ${(pnl * 100).toFixed(2)}%` };
    if (last < sma && momentum < -risk.momentumMin) return { action: "SELL", reason: "trend break below SMA" };
    return { action: "HOLD", reason: `in position, PnL ${(pnl * 100).toFixed(2)}%` };
  }
  if (last > sma && momentum > risk.momentumMin) return { action: "BUY", reason: "price above SMA + positive momentum" };
  return { action: "HOLD", reason: "no signal" };
}

// --- State persistence (position entry + trade log; no secrets) --------------
const STATE_FILE = path.join(ROOT, "agent", "state.json");
const TRADES_FILE = path.join(ROOT, "agent", "trades.json");
function loadState() {
  if (existsSync(STATE_FILE)) return JSON.parse(readFileSync(STATE_FILE, "utf8"));
  return { entry: null, cycles: 0 };
}
function saveState(s) { writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)); }
function logTrade(t) {
  const all = existsSync(TRADES_FILE) ? JSON.parse(readFileSync(TRADES_FILE, "utf8")) : [];
  all.push(t);
  writeFileSync(TRADES_FILE, JSON.stringify(all, null, 2));
}

const ts = () => new Date().toISOString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const dep = JSON.parse(readFileSync(path.join(ROOT, "deployments.json"), "utf8"));
  const provider = new ethers.JsonRpcProvider(RPC, 133);
  const signer = mainSigner().connect(provider);
  const dex = new ethers.Contract(dep.contracts.MockDEX.address, JSON.parse(readFileSync(path.join(ROOT, "build", "MockDEX.json"), "utf8")).abi, signer);
  const token = new ethers.Contract(dep.contracts.MockToken.address, JSON.parse(readFileSync(path.join(ROOT, "build", "MockToken.json"), "utf8")).abi, signer);
  const vault = new ethers.Contract(dep.contracts.AgentVault.address, JSON.parse(readFileSync(path.join(ROOT, "build", "AgentVault.json"), "utf8")).abi, signer);
  const vaultAddr = dep.contracts.AgentVault.address;

  console.log(`[${ts()}] [sentinel] chainId=${(await provider.getNetwork()).chainId} agent=${signer.address}`);
  console.log(`[${ts()}] [sentinel] vault=${vaultAddr} dex=${dep.contracts.MockDEX.address} token=${dep.contracts.MockToken.address}`);
  console.log(`[${ts()}] [sentinel] mode=${EXECUTE ? "EXECUTE (live testnet trades)" : "DRY-RUN"} risk=${JSON.stringify(RISK)}`);

  const state = loadState();
  let paused = false;
  let running = true;

  // --- Conversational CLI (interactive terminals) ---
  if (process.stdin.isTTY) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: "sentinel> " });
    rl.prompt();
    rl.on("line", async (line) => {
      const [cmd, ...rest] = line.trim().split(/\s+/);
      try {
        if (cmd === "status") {
          const [hb, tb, p] = await Promise.all([provider.getBalance(vaultAddr), token.balanceOf(vaultAddr), dex.price()]);
          const value = Number(ethers.formatEther(hb)) + Number(ethers.formatEther(tb)) / Number(ethers.formatEther(p));
          console.log(`vault HSK=${ethers.formatEther(hb)} mUSD=${ethers.formatEther(tb)} price=${ethers.formatEther(p)} total≈${value.toFixed(5)} HSK entry=${state.entry ?? "-"} cycles=${state.cycles}`);
        } else if (cmd === "risk") {
          for (const kv of rest) {
            const [k, v] = kv.split("=");
            if (k === "sl") RISK.stopLossPct = Number(v);
            if (k === "tp") RISK.takeProfitPct = Number(v);
            if (k === "maxpos") RISK.maxPositionPct = Number(v);
          }
          console.log(`risk now ${JSON.stringify(RISK)}`);
        } else if (cmd === "pause") { paused = true; console.log("paused"); }
        else if (cmd === "resume") { paused = false; console.log("resumed"); }
        else if (cmd === "quit") { running = false; rl.close(); }
        else if (cmd) console.log("commands: status | risk sl=<pct> tp=<pct> maxpos=<pct> | pause | resume | quit");
      } catch (e) { console.log("cli error:", e.message); }
      rl.prompt();
    });
  }

  const startedAt = Date.now();
  const prices = [];
  let baseValue = null;

  while (running) {
    try {
      if (MAX_RUNTIME_SEC && (Date.now() - startedAt) / 1000 > MAX_RUNTIME_SEC) {
        console.log(`[${ts()}] [sentinel] max runtime reached, exiting`);
        break;
      }
      const [priceWei, vaultHsk, vaultToken, frozen] = await Promise.all([
        dex.price(), provider.getBalance(vaultAddr), token.balanceOf(vaultAddr), vault.frozen(),
      ]);
      const price = Number(ethers.formatEther(priceWei)); // DEX quote: mUSD per HSK
      // Signal series = HSK value of 1 mUSD (the asset the vault accumulates).
      // mUSD appreciates against HSK exactly when the DEX quote falls, so the
      // momentum/PnL math runs on the inverse quote.
      const signal = 1 / price;
      prices.push(signal);
      if (prices.length > 500) prices.shift();

      const hsk = Number(ethers.formatEther(vaultHsk));
      const tok = Number(ethers.formatEther(vaultToken));
      const value = hsk + tok / price;
      if (baseValue === null && hsk > 0) baseValue = value;
      const pnlPct = baseValue ? ((value - baseValue) / baseValue) * 100 : 0;

      // Position is whatever the vault actually holds on-chain.
      const position = tok > 0.000001 ? { entry: state.entry ?? signal } : null;
      if (!position && state.entry !== null) { state.entry = null; saveState(state); }

      const d = paused ? { action: "HOLD", reason: "paused by operator" } : decide(prices, position);
      console.log(`[${ts()}] [sentinel] dex=${price.toFixed(3)} mUSD/HSK vault=${value.toFixed(5)} HSK (PnL ${pnlPct >= 0 ? "+" : ""}${pnlPct.toFixed(2)}%) pos=${position ? tok.toFixed(2) + " mUSD" : "flat"} -> ${d.action} (${d.reason})${frozen ? " [VAULT FROZEN]" : ""}`);

      if (frozen) { console.log(`[${ts()}] [sentinel] vault frozen by on-chain stop-loss; exiting`); break; }

      if (EXECUTE && d.action === "BUY" && !position) {
        const cap = Number(ethers.formatEther(await vault.maxTradeWei()));
        const size = Math.min(cap, (hsk * RISK.maxPositionPct) / 100);
        if (size > 0.0001) {
          const data = dex.interface.encodeFunctionData("buyTokens", []);
          const tx = await vault.executeTrade(dep.contracts.MockDEX.address, data, ethers.parseEther(size.toFixed(18)));
          console.log(`[${ts()}] [sentinel] BUY sent: ${size.toFixed(5)} HSK tx=${tx.hash}`);
          const rc = await tx.wait();
          state.entry = signal; saveState(state);
          const t = { kind: "BUY", at: ts(), block: rc.blockNumber, tx: tx.hash, hskIn: size, dexPrice: price };
          logTrade(t);
          console.log(`[${ts()}] [sentinel] BUY confirmed in block ${rc.blockNumber}`);
        }
      }

      if (EXECUTE && d.action === "SELL" && position) {
        // Step 1: vault approves DEX to spend its mUSD (through the guard).
        const cooldown = Number(await vault.cooldownSec());
        let lastAt = Number(await vault.lastTradeAt());
        const waitSec = Math.max(0, lastAt + cooldown - Math.floor(Date.now() / 1000) + 1);
        if (waitSec > 0) await sleep(waitSec * 1000);
        const approveData = token.interface.encodeFunctionData("approve", [dep.contracts.MockDEX.address, vaultToken]);
        const txA = await vault.executeTrade(dep.contracts.MockToken.address, approveData, 0n);
        console.log(`[${ts()}] [sentinel] SELL step 1/2 approve tx=${txA.hash}`);
        await txA.wait();
        // Step 2: vault sells through DEX (respect cooldown again).
        lastAt = Number(await vault.lastTradeAt());
        const wait2 = Math.max(0, lastAt + cooldown - Math.floor(Date.now() / 1000) + 1);
        if (wait2 > 0) await sleep(wait2 * 1000);
        const sellData = dex.interface.encodeFunctionData("sellTokens", [vaultToken]);
        const tx = await vault.executeTrade(dep.contracts.MockDEX.address, sellData, 0n);
        console.log(`[${ts()}] [sentinel] SELL sent: ${tok.toFixed(2)} mUSD tx=${tx.hash}`);
        const rc = await tx.wait();
        state.cycles += 1; state.entry = null; saveState(state);
        const t = { kind: "SELL", at: ts(), block: rc.blockNumber, tx: tx.hash, tokenIn: tok, dexPrice: price, reason: d.reason, cycle: state.cycles };
        logTrade(t);
        console.log(`[${ts()}] [sentinel] SELL confirmed in block ${rc.blockNumber} — cycle ${state.cycles} complete (${d.reason})`);
        if (MAX_CYCLES && state.cycles >= MAX_CYCLES) { console.log(`[${ts()}] [sentinel] target cycles reached, exiting`); break; }
      }
    } catch (e) {
      console.error(`[${ts()}] [sentinel] poll error: ${String(e.message || e).slice(0, 200)}`);
    }
    await sleep(POLL_MS);
  }
  console.log(`[${ts()}] [sentinel] done. cycles=${state.cycles}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
