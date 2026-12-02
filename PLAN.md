# HSK Chain Horizon Hackathon — Execution Plan
Deadline: **3 Des 2026 13:00 KST = 11:00 WIB** (registration + submission tutup bersamaan)
Pool: 12,000 USDT (2 track × 6,000; 1st 3,000 / 2nd 2,000 / 3rd 1,000)
Sumber resmi: https://dorahacks.io/hackathon/hskchainseoul/detail — terverifikasi 2 Des 22:1x WIB. Organizer menegaskan tidak ada fee dalam bentuk apa pun.

## Track yang dipilih: Track 1 — AI Agent Trading (fallback Track 2 bila HSP API kebuka)
Alasan: bisa dibangun penuh di VM malam ini (Node.js + ethers), semua di testnet.
- HashKey Chain Testnet: chainId **133**, RPC https://hashkeychain-testnet.alt.technology, explorer https://hashkeychain-testnet-explorer.alt.technology
- Faucet resmi: https://faucet.hsk.xyz (docs.hskchain.net) — KLAIM DULU sebelum build (aturan testnet bos). Faucet butuh wallet address → pakai burn wallet 0x3C3428b2FFF4ABa3e0DBE550F5BB70F3A943241f. Klaim faucet = aksi browser (parent/browser agent).
- (Chain 230315 = testnet lama "discard" — JANGAN dipakai.)

## Produk: "Sentinel — HSK Testnet Trading Agent"
- Agent Node.js: pantau harga pair di HSKSwap testnet (atau mock price feed bila DEX testnet kosong), deteksi spread/momentum, eksekusi order via AgentVault contract dengan risk control keras (max position, stop-loss, cooldown).
- AgentVault.sol: vault testnet sederhana — deposit tHSK, hanya agent address yang bisa trade, guard limit per trade + stop-loss di level kontrak.
- Antarmuka percakapan: CLI chat sederhana (status posisi/PnL, ubah risk appetite & target) — sesuai brief track ("conversational interface").
- Bukti: tx hashes testnet + demo video <3 mnt (rekam terminal) + repo publik GitHub nothingwin (push butuh PAT — blocker lama make.fun, sama).

## Sisa langkah (urut)
1. [BROWSER — parent] Registrasi hackathon di DoraHacks pakai akun hacker3df4e1e (sudah login Env 1) + join/apply HSK Chain Horizon.
2. [BROWSER — parent] Klaim faucet faucet.hsk.xyz ke burn wallet.
3. [VM — sudah mulai] Scaffold kode (folder ini): AgentVault.sol + agent/agent.mjs kerangka.
4. [VM] Isi logika agent, deploy testnet (signing programmatic via airdrop-engine wallet-ops), kumpulkan tx hash.
5. [VM] Rekam demo video, tulis README.
6. [BROWSER — parent] Submit di DoraHacks sebelum 11:00 WIB 3 Des (repo link + demo video + alamat kontrak).
Catatan jujur: langkah 4–5 belum selesai malam ini; yang tuntas = riset, plan, scaffold awal. Deadline ketat — kalau parent tidak bisa menjalankan langkah browser malam ini, kandidat ini gugur dan prioritas pindah ke Reactive Omni (tutup 5 Des).
