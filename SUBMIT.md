# SUBMIT.md — status & langkah submit (untuk agen utama / browser)
**Deadline: BESOK 3 Des 2026, 03:00 WIB** (halaman resmi: 2026/12/03 03:00 UTC+7). Target aman: submit terkirim ≤ 02:30 WIB.
Registrasi DoraHacks: ✅ SUDAH (solo, akun hacker3df4e1e).

## Status build: SIAP SUBMIT ✅ (per 2 Des ±22:55 WIB)
- ✅ Kontrak compile bersih (solc 0.8.39): AgentVault + MockToken + MockDEX
- ✅ DEPLOYED ke HashKey Chain Testnet (chainId 133) — alamat + tx di bawah
- ✅ Agent jalan live: **2 siklus otonom BUY→SELL lengkap** terverifikasi on-chain (receipt status 1)
- ✅ Demo video: `demo/sentinel-demo.mp4` (25 dtk, replay terminal asli: compile → deploy → siklus live)
- ✅ README.md + SUBMISSION.md (teks form siap copy-paste) + repo git lokal ter-commit (9b7b64f)
- ⚠️ SATU blocker tersisa: **push repo ke GitHub butuh PAT nothingwin** (blocker lama yang sama seperti make.fun). Repo lokal sudah rapi; perintah push persis ada di langkah 1.

## ⚠️ Catatan endpoint (penting, baca sebelum submit)
- RPC di docs resmi HashKey (`https://hashkeychain-testnet.alt.technology`) **tidak bisa dijangkau dari VM** (koneksi kosong/timeout berulang kali; DNS-nya resolve ke IP fake via egress proxy). Deploy + semua run live memakai **`https://testnet.hsk.xyz`** — endpoint chainId **133** yang tercatat di registry publik chainid.network/Chainlist, dengan explorer Blockscout yang jalan: `https://testnet-explorer.hskchain.net`. Chain ID sama (133), aset testnet sama.
- Saldo di chain endpoint ini: wallet memegang 0,1 tHSK (cukup; semua deploy+trade habis dari situ). Klaim faucet 1 HSK (tx 0x1d0a…62d34, 22:14) tampaknya masuk ke jaringan alt.technology — tidak terlihat dari endpoint testnet.hsk.xyz. Kalau juri memverifikasi lewat explorer alt.technology dan kontrak tidak ditemukan, itu penyebabnya; mitigasi: sebutkan alamat + explorer testnet-explorer.hskchain.net secara eksplisit di form (sudah ada di SUBMISSION.md), dan/atau deploy ulang di alt.technology bila jaringan itu bisa diakses dari browser cloud.

## Alamat & bukti (untuk form)
- AgentVault: `0x42A2cb2b458Cb36b95A87aa681d2B49906f15d74` (deploy tx 0x48edd572eed954f642263d4b8d705a2d2c45cbe050b0b927631d1f44b5781336; deposit 0,05 tHSK tx 0x4946b6b46a40789d067c5295a46a57c0e4ae2d0437396c01287b77a94f52e760)
- MockDEX: `0xD4B21c2925f4d0Ce90c5CD7B3cF48256673e0FE5` (tx 0x742628aa4fb41f486fbb2ba0003a8fbaeff0635128893f85f0903c960ea57afb)
- MockToken: `0xE4F086C04310079f08302dCAc7c786f3132aFF9F` (tx 0xa6bda6056e161b0e757cb3dbf5427a3fcc233160bcd2c9a28965b31820dc72a0)
- Siklus bukti: BUY 0x7ce40575aaa5ef63bde2bbb90c1cb2aa9b57a34a0ddbaec241454bbf9443f47f (blok 36519718) → SELL 0x18e2bba08d2fd37bec7c703b36f45e829bdfee35d1d1c851325ca57881726601 (blok 36519737); siklus 1: BUY 0x2734ce79e180a8790f85f9acfb26b12c417e93d5523e7e4a1308ba3a1039136b → SELL 0x192f1cf9370515050fbfc31b0e1b406c9f0b6604b84456717a89492b7dec2588
- Explorer: https://testnet-explorer.hskchain.net

## Langkah submit persis
### 1) Push repo (butuh PAT nothingwin dari bos)
Buat repo publik `sentinel-hsk-agent` di github.com/nothingwin (kosong, tanpa README), lalu dari VM:
```bash
cd ~/workspace/garapan/hsk-horizon
git remote add origin https://github.com/nothingwin/sentinel-hsk-agent.git
git branch -M main
git push -u origin main   # autentikasi pakai PAT
```
Hasil: https://github.com/nothingwin/sentinel-hsk-agent

### 2) Demo video
File `demo/sentinel-demo.mp4` sudah di dalam repo. Bila form DoraHacks minta URL video: upload file yang sama ke YouTube (channel nothingwin, unlisted cukup) dan pakai URL-nya.

### 3) Submit BUIDL di DoraHacks (browser, akun hacker3df4e1e)
1. Buka https://dorahacks.io/hackathon/hskchainseoul/detail → tombol **Submit BUIDL** / "Submit" (harus sudah join hackathon — registrasi solo sudah beres).
2. Isi field dari **SUBMISSION.md** (sudah disiapkan copy-paste):
   - Project name: `Sentinel — HSK Testnet Trading Agent`
   - Tagline/one-liner: dari SUBMISSION.md
   - Description: teks long-form SUBMISSION.md (problem → solusi → market → bukti on-chain)
   - Track: **Track 1 — AI Agent Trading**
   - GitHub/Git link: https://github.com/nothingwin/sentinel-hsk-agent
   - Demo video: URL YouTube dari langkah 2 (atau file bila form menerima upload)
   - Contract addresses / chain: HashKey Chain Testnet (chainId 133) + tiga alamat di atas + explorer
   - Team: solo
3. Review sekali lagi → **Submit** sebelum 03:00 WIB. Simpan screenshot/ID konfirmasi submission.

## Yang masih kurang / opsional (hanya bila waktu sisa)
- Push GitHub (blocker PAT) — satu-satunya yang benar-benar kurang.
- Upload demo ke YouTube untuk URL video.
- Deploy ulang di RPC alt.technology bila bisa diakses dari browser cloud (mitigasi catatan endpoint di atas).
