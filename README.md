# Sentinel — HSK Testnet Trading Agent

**HSK Chain Horizon Hackathon · Seoul — Track 1: AI Agent Trading**

Sentinel is an autonomous AI trading agent for **HashKey Chain Testnet (chainId 133)**.
It watches the market, decides when to trade with a signal engine, and executes
through **AgentVault** — a smart-contract vault that enforces hard risk limits
*on-chain*, so a buggy or over-eager agent cannot drain the funds. A
conversational CLI lets the operator watch positions and PnL in real time and
adjust risk appetite, position size and behaviour while the agent runs.

## The problem

Autonomous trading agents are easy to demo and dangerous to trust: the moment
an agent holds a private key, a bad signal, a stuck loop, or a compromised
model can spend everything it controls. Prompt-level "please be careful"
instructions are not a risk control.

## The solution

Put the risk rules where the agent cannot override them — in the vault
contract itself:

- **AgentVault (on-chain guard layer).** Holds the trading capital. Only the
  designated agent address may trade, and every trade is checked on-chain:
  - per-trade value cap (`maxTradeWei`),
  - minimum cooldown between trades,
  - vault-level stop-loss: if the vault balance falls `stopLossBps` below its
    peak, the vault **freezes itself** and rejects further trades until the
    owner unfreezes it.
- **Signal engine (off-chain decision layer).** SMA + momentum strategy over
  the HSK/mUSD market with per-position stop-loss / take-profit and
  trend-break exits. Position sizing is a configurable % of vault balance.
- **Conversational interface.** Interactive CLI: `status` (positions, PnL),
  `risk sl=<pct> tp=<pct> maxpos=<pct>` (adjust risk appetite live),
  `pause` / `resume` / `quit`.

## Market

HashKey Chain Testnet has no liquid public HSKSwap pair to trade against yet,
so Sentinel trades on **MockDEX**, a deterministic testnet market deployed
alongside the vault: real HSK and a mock ERC20 (mUSD) actually change hands at
a quoted price that follows a smooth ±15% wave (120-block period), giving the
agent realistic momentum / mean-reversion structure. The agent, the vault
guards and the execution path are identical to what a live HSKSwap
integration would use — only the venue contract differs.

## Deployed contracts (HashKey Chain Testnet, chainId 133)

Explorer: https://testnet-explorer.hskchain.net

| Contract | Address | Deploy tx |
|---|---|---|
| AgentVault | `0x42A2cb2b458Cb36b95A87aa681d2B49906f15d74` | `0x48edd572eed954f642263d4b8d705a2d2c45cbe050b0b927631d1f44b5781336` |
| MockDEX | `0xD4B21c2925f4d0Ce90c5CD7B3cF48256673e0FE5` | `0x742628aa4fb41f486fbb2ba0003a8fbaeff0635128893f85f0903c960ea57afb` |
| MockToken (mUSD) | `0xE4F086C04310079f08302dCAc7c786f3132aFF9F` | `0xa6bda6056e161b0e757cb3dbf5427a3fcc233160bcd2c9a28965b31820dc72a0` |

Vault funded with a 0.05 tHSK deposit
(tx `0x4946b6b46a40789d067c5295a46a57c0e4ae2d0437396c01287b77a94f52e760`).
Guards: max 0.02 tHSK per trade, 5 s cooldown, 25% vault stop-loss.

## Proof: autonomous cycles, fully on-chain

The agent ran live and completed **two full BUY → SELL cycles** with no human
in the loop (positions opened on momentum signals, closed by trend-break
exits routed through the vault's guard checks):

Cycle 2 (canonical proof):
- BUY 0.00758 tHSK → 0.65 mUSD @ 87.0 — tx `0x7ce40575aaa5ef63bde2bbb90c1cb2aa9b57a34a0ddbaec241454bbf9443f47f` (block 36519718)
- SELL approval through vault — tx `0xb2e8261b91f9ebc5c52cef2341efc18d645aa5356158e098c4baa030e9614a55`
- SELL 0.65 mUSD → tHSK @ 89.0 — tx `0x18e2bba08d2fd37bec7c703b36f45e829bdfee35d1d1c851325ca57881726601` (block 36519737)

Cycle 1: BUY tx `0x2734ce79e180a8790f85f9acfb26b12c417e93d5523e7e4a1308ba3a1039136b` (block 36519660),
SELL tx `0x192f1cf9370515050fbfc31b0e1b406c9f0b6604b84456717a89492b7dec2588` (block 36519676).

Final vault state after both cycles: 0.04995 tHSK, flat (0 mUSD) — capital
preserved, every exit executed by the agent's own risk rules.

Full terminal logs: `agent-run.log`, `agent-run-v1.log`; trade journal:
`agent/trades.json`. Demo video: `demo/sentinel-demo.mp4`.

## Architecture

```
                ┌────────────────────────────────────────────┐
 operator ─────►│  Sentinel agent (Node.js, ethers v6)       │
 (CLI chat)     │  · polls MockDEX price every 2 s           │
                │  · signal engine: SMA + momentum, SL/TP    │
                │  · risk gate: position sizing, cooldown    │
                └───────────────┬────────────────────────────┘
                                │ executeTrade(target, data, value)
                                ▼
                ┌────────────────────────────────────────────┐
                │  AgentVault (Solidity)                     │
                │  · only-agent gate                         │
                │  · per-trade cap · cooldown · stop-loss    │
                │    freeze — enforced ON-CHAIN              │
                └───────────────┬────────────────────────────┘
                                │ value + calldata
                                ▼
                ┌────────────────────────────────────────────┐
                │  MockDEX  ⇄  MockToken (mUSD)              │
                │  deterministic testnet market              │
                └────────────────────────────────────────────┘
```

## Run it yourself

Prereqs: Node.js ≥ 20, a HashKey Chain Testnet wallet with tHSK
(faucet: https://faucet.hsk.xyz).

```bash
npm install
npm run compile          # solc-js -> build/
HSK_RPC=https://testnet.hsk.xyz node scripts/deploy.mjs   # needs a signer; see scripts/deploy.mjs
npm run agent            # dry-run decision loop (no trades)
EXECUTE=1 MAX_CYCLES=1 npm run demo                       # one live autonomous cycle
```

Signing in this repo's scripts is wired to the author's local wallet vault
(`airdrop-engine` wallet-ops, in-memory decryption — no keys in the repo).
To use your own key, replace `mainSigner()` with any ethers `Wallet`.

## Network note

The HashKey docs list `hashkeychain-testnet.alt.technology` as the testnet
RPC; that host was unreachable from the build environment (repeated
connection failures), so deployment and the live runs used
`https://testnet.hsk.xyz` — the chainId-133 endpoint listed in the public
chain registry (chainid.network / Chainlist) — with the Blockscout explorer
at `testnet-explorer.hskchain.net`. Same chain ID (133), same testnet asset.

## Roadmap

- Point `executeTrade` at a real HSKSwap pair when testnet liquidity exists
  (the vault interface is venue-agnostic).
- Replace the rule-based signal layer with an LLM decision module that must
  still pass the same on-chain guards.
- Multi-asset vaults and per-asset risk budgets.

## License

MIT
