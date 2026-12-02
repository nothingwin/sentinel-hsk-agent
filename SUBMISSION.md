# DoraHacks BUIDL submission — copy-paste content
Hackathon: HSK Chain Horizon Hackathon · Seoul (https://dorahacks.io/hackathon/hskchainseoul/detail)
Track: **Track 1 — AI Agent Trading**
Deadline: **3 Dec 2026, 03:00 WIB** (page shows 2026/12/03 03:00 UTC+7)

---

## Project name
Sentinel — HSK Testnet Trading Agent

## One-liner / tagline
An autonomous trading agent on HashKey Chain Testnet whose risk limits live in an on-chain vault — the agent can trade, but it cannot break its own rules.

## Description (long form)

**Problem.** AI trading agents are easy to demo and dangerous to trust. Once an agent controls a wallet, a bad signal, a stuck loop, or a compromised model can spend everything it holds. "Be careful" instructions in a prompt are not a risk control.

**Solution.** Sentinel splits trading into a decision layer that proposes and a guard layer that disposes:

1. **AgentVault (Solidity, on-chain).** Holds the trading capital on HashKey Chain Testnet. Only the designated agent address can trade, and every trade passes on-chain checks before execution: a per-trade value cap, a minimum cooldown between trades, and a vault-level stop-loss — if the vault balance drops 25% from its peak, the vault freezes itself and rejects all further trades until the owner intervenes.
2. **Sentinel agent (Node.js + ethers).** Polls the market every 2 seconds, runs an SMA + momentum signal engine with per-position stop-loss / take-profit and trend-break exits, sizes positions as a configurable % of vault balance, and routes every order through the vault's `executeTrade` — so the on-chain guards see (and can veto) every single trade.
3. **Conversational interface.** A live CLI shows positions and PnL in real time and lets the operator adjust risk appetite, stop-loss / take-profit and position size mid-run (`status`, `risk sl=… tp=… maxpos=…`, `pause`, `resume`) — exactly the control surface the track brief asks for.

**Market.** HashKey Chain Testnet has no liquid public HSKSwap pair yet, so Sentinel trades on MockDEX, a deterministic testnet venue deployed with the project: real tHSK and a mock ERC20 (mUSD) change hands at a quoted price following a smooth ±15% wave. The agent, vault and execution path are venue-agnostic — pointing them at a live HSKSwap pair changes one contract address, nothing else.

**Proven on-chain, not just in slides.** Deployed and run live on HashKey Chain Testnet (chainId 133):
- AgentVault: 0x42A2cb2b458Cb36b95A87aa681d2B49906f15d74
- MockDEX: 0xD4B21c2925f4d0Ce90c5CD7B3cF48256673e0FE5
- MockToken (mUSD): 0xE4F086C04310079f08302dCAc7c786f3132aFF9F
- Explorer: https://testnet-explorer.hskchain.net

The agent completed two full autonomous BUY → SELL cycles (signal → guard check → execution → risk exit), e.g. BUY tx 0x7ce40575aaa5ef63bde2bbb90c1cb2aa9b57a34a0ddbaec241454bbf9443f47f and SELL tx 0x18e2bba08d2fd37bec7c703b36f45e829bdfee35d1d1c851325ca57881726601, ending flat with capital preserved (0.04995 of 0.05 tHSK after two cycles). Full logs and a demo video are in the repo.

**Why it matters.** Sentinel is a template for deploying AI agents in DeFi safely: intelligence off-chain, authority on-chain, and a hard budget the agent cannot argue with. The same vault pattern can guard LLM-driven agents, copy-trading bots, or treasury automation on HSK Chain mainnet.

## Tags / categories
AI Agent, Trading, DeFi, Risk Management, HashKey Chain, Solidity, Node.js

## Links
- GitHub repo: https://github.com/nothingwin/sentinel-hsk-agent  ← (repo prepared locally; push pending PAT — see SUBMIT.md)
- Demo video: demo/sentinel-demo.mp4 in repo (upload to YouTube/Vimeo and paste the link in the BUIDL form if it asks for a URL)

## Team
Solo — nothingwin (DoraHacks: hacker3df4e1e)

## Contract addresses (if the form has a dedicated field)
Network: HashKey Chain Testnet (chainId 133)
AgentVault 0x42A2cb2b458Cb36b95A87aa681d2B49906f15d74 · MockDEX 0xD4B21c2925f4d0Ce90c5CD7B3cF48256673e0FE5 · MockToken 0xE4F086C04310079f08302dCAc7c786f3132aFF9F
Explorer: https://testnet-explorer.hskchain.net
