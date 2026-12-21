---
title: Bolivia Hackathon Demo & Pre-Freeze Runbook
aliases:
  - Demo Script
  - Pre-Freeze Runbook
tags:
  - demo
  - pitch
  - netlify
  - runbook
  - bolivia
date: 2026-11-28
---

# Bolivia Hackathon Demo & Pre-Freeze Runbook

> [!NOTE] Related Notes
> Back to [[00 - Home (MOC)]] · Previous: [[04 - Git Branches & Pull Requests Map]]

---

## 1. Environment Configuration (`web/.env.local` & Netlify)

> [!WARNING] Netlify Deployment Settings
> The build is configured in `netlify.toml` (`base = "web"`, Next.js runtime plugin). Configure **all** secrets below under Site configuration → Environment variables without committing `.env.local`.

```env
NEXT_PUBLIC_SOLANA_CLUSTER=devnet
NEXT_PUBLIC_SOLANA_RPC_URL=https://api.devnet.solana.com
NEXT_PUBLIC_PROGRAM_ID=3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko
NEXT_PUBLIC_USE_MOCKS=false

SUPABASE_URL=https://scjuyupbroqbzzmrsjkn.supabase.co
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...

NEXT_PUBLIC_ENABLE_VOICE=false
```

- Notice `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `Publishable key` is intentionally **unused** — browser components communicate exclusively through Next.js 16 Route Handlers.
- Demo authority wallet `wallet-1-keypair.json` (`J1yL8oK4gejBQquTzmLDr1htsoW7dFnqn6eFhDB2x5hV`) should be imported into Phantom / Solflare (set to **Solana Devnet**) for live signing during the demo.

---

## 2. Exact 2.5-Minute Dev3pack Demo Script (MinEdu / SEDUCA / SEGIP)

**Pre-conditions:** Sample PDF under `4 MB` (e.g., *Diploma de bachiller*), wallet `J1yL8oK4gejBQquTzmLDr1htsoW7dFnqn6eFhDB2x5hV` (seeded as `is_verified = true`, must support `solana:signMessage`, e.g. Phantom) connected on Devnet. Issuance asks for two wallet approvals: the upload authorization message, then the Solana transaction.

1. **`0:00 – 0:20` | `/` — Problem & Zero-PII Value Proposition**
   - Pitch the Bolivian validation bottleneck (*MinEdu / SEDUCA*, *SEGIP*, Universities) and explain that citizen PDFs are encrypted locally via AES-256-GCM while only SHA-256 hashes (`32 bytes`) and institutional PDAs live on Solana.
2. **`0:20 – 0:55` | `/emitir` — Institutional Credential Issuance**
   - Header confirms `Ministerio de Educación - Bolivia (Demo)`.
   - Select **Diploma de bachiller** (`CredentialType.BaccalaureateDiploma`), pick the PDF, and click **Emitir credencial**.
   - Highlight the 5 live steps (`hash → check → encrypt → upload to private Supabase bucket → sign Solana tx`).
   - Show the QR code, **Ver en el explorador de Solana**, and click **Copiar enlace** (`/boveda#c=...&k=...`, noting key `k` remains strictly in the URL fragment).
3. **`0:55 – 1:30` | `/boveda` — Citizen Local Decryption**
   - Open the copied `#c=...&k=...` URL.
   - Show decrypted metadata + inline PDF preview + integrity badge, and click **Descargar PDF**.
4. **`1:30 – 1:55` | `/verificar` — Public Zero-Wallet Verification**
   - Show that employers / third parties need **zero crypto wallet or account**.
   - Drop the PDF → immediately displays **`✔ VÁLIDO`** with institutional issuer and Solana Explorer proof link (logging `VALID` to `public.verification_logs`).
5. **`1:55 – 2:30` | `/panel` → `/verificar` — Instant Institutional Revocation**
   - Open `/panel` (`getProgramAccounts` filtering `memcmp` at `offset 40`), click **Revocar** → **Revocar definitivamente** → approve wallet tx.
   - Drop the exact same PDF again in `/verificar` → immediately displays **`⚠ REVOCADO`** with `revoked_at` timestamp.

---

## 3. Remaining Pre-Freeze Checklist (`22:30 BOT`)

- [ ] Merge **PR #14** (`feat/devnet-integration → dev`) and close PRs `#1` and `#2`.
- [ ] Share `web/.env.local` securely with Marcelo and deploy to **Netlify** (`base = web`, see `netlify.toml`).
- [ ] Run one complete end-to-end live test in browser (`NEXT_PUBLIC_USE_MOCKS=false`).
- [ ] *(Optional Bonus)* Supply `ELEVENLABS_API_KEY` + `NEXT_PUBLIC_ENABLE_VOICE=true` if wiring the accessibility TTS button in UI.
- [ ] Fill `[TODO]` placeholders in `README.md` (Netlify live URL + 2–3 min Demo Video link).
- [ ] Final release merge **`dev → main`** at code freeze (`22:30 BOT`).
