# Gate Faucet — MANDATE COURT (13 Des 2026 ~01:05 WIB)

Principal `0x7dD6523216222374253D33097C62d28B3eb4e28B`, agent
`0x4aeBe9B5343415f8b32BA9E560ce1aF634e3498B`. Saldo 0 di semua chain yang
dicek (Base/ETH/OP/Arbitrum Sepolia, Amoy, BSC testnet, Linea Sepolia,
Chiado) dan 0 ETH mainnet (gate Alchemy gagal). Tidak ada captcha/login
yang di-bypass, tidak ada kredensial dipakai, tidak ada pembelian.

## Jalur yang dicoba & mentoknya

| Faucet | Hasil |
|---|---|
| Chainlink faucets.chain.link/base-sepolia | Connect wallet + captcha + Login via GitHub (docs resmi). Drip 0,5 ETH. |
| QuickNode faucet.quicknode.com/base/sepolia | Bot check/captcha; tanpa akun & tanpa gate mainnet. |
| Alchemy alchemy.com/faucets/base-sepolia | Tanpa akun, tapi wajib ≥0,001 ETH mainnet + aktivitas mainnet di alamat yang sama — kedua wallet 0 mainnet. |
| Google Cloud Web3 faucet | Login Google + reCAPTCHA (terverifikasi di halaman). Hanya ETH Sepolia/Holesky. |
| Coinbase CDP / faucet.base.org | Wajib akun CDP/API key. |
| Superchain console.optimism.io/faucet | Sign-in Optimism Dev Console + reCAPTCHA. |
| thirdweb thirdweb.com/base-sepolia-testnet | Connect wallet/login; 0,01 ETH/hari. |
| L2Faucet l2faucet.com/superchain | World ID (Worldcoin) gated. |
| ethfaucet.com | BringID identity gated. |
| Stakely | Path lama 404; faucet pakai Turnstile. |
| Bware Labs | HTTP 530 (down). |
| LearnWeb3 | HTTP 503 (down). |
| Triangle faucet | HTTP 503 (down). |
| Zalalena (Base/Chiado) | hCaptcha/Turnstile; situs SEO pihak ketiga, tidak direkomendasikan. |
| PoW pk910 sepolia-faucet.pk910.de | Hidup, saldo faucet besar, min claim 0,05 SepETH — TAPI captcha custom wajib untuk MULAI mining (`requiredForStart:true` di /api/getFaucetConfig). |
| Gnosis Chiado faucet.gnosischain.com/?chain=chiado | API terbuka (/api/info), tapi claim wajib OTP email + altcha PoW; maks 0,001 xDAI/7 hari. |
| Polygon Amoy faucet.polygon.technology | HTTP 403 dari VM. |
| BSC testnet bnbchain.org/en/testnet-faucet | hCaptcha (+gate saldo mainnet BNB). |
| dRPC faucet | 404 untuk base-sepolia. |

## Rekomendasi 1-klik untuk Danis (dari HP, ±1 menit)

1. **Chainlink Base Sepolia** — https://faucets.chain.link/base-sepolia
   Connect wallet apa saja, tempel alamat principal, captcha + GitHub,
   dapat 0,5 ETH. Ulangi untuk alamat agent (atau kirim sebagian dari
   principal ke agent sesudahnya — cukup 1 claim saja sebenarnya).
2. Cadangan tanpa GitHub: **QuickNode** https://faucet.quicknode.com/base/sepolia
   (tempel alamat + bot check, claim tiap 12 jam).
3. Cadangan chain lain: **Gnosis Chiado** https://faucet.gnosischain.com/?chain=chiado
   (OTP email, 0,001 xDAI — cukup untuk gas Chiado yang sangat murah;
   DelegationManager live di Chiado juga).

Catatan: cukup SATU alamat terisi (principal) — principal bisa transfer
sebagian kecil ke agent untuk gas redeem. Kebutuhan total Base Sepolia
kecil (<0,01 ETH untuk semua tx demo).
