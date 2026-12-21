---
title: Home — NeX_GEn Gov-Credential Vault (MOC)
aliases:
  - Home
  - Index
tags:
  - moc
  - hackathon
  - dev3pack
  - bolivia
  - solana
  - zero-pii
status: integration-ready
date: 2026-11-28
---

# NeX_GEn Gov-Credential Vault — Engineering Obsidian Vault

> [!IMPORTANT] Hackathon Context
> Built for the **Dev3pack Hackathon — Bolivia GovTech Track** (targeting **MinEdu / SEDUCA**, Bolivian Universities, and **SEGIP**). Code Freeze: **Saturday, Nov 28, 2026 at 22:30 BOT**.

This Obsidian vault documents every architectural decision, implementation milestone, step-by-step Devnet & Supabase deployment, live test result, cross-layer audit finding, and Git workflow completed up to integration (`feat/devnet-integration` / PR #14).

---

## Vault Navigation (Map of Content)

1. [[01 - Architecture & Zero-PII Contract]] — Three-layer Zero-Trust / Zero-PII architecture, binary AES-GCM format, Anchor PDA byte layouts, and `@solana/kit` parity.
2. [[02 - Step-by-Step Build & Deployment Log]] — Chronological engineering log covering Anchor Playground upgrade, IDL export, Supabase PostgreSQL/Storage provisioning, Next.js 16 API proxies, and multi-agent integration fixes.
3. [[03 - Verification & Test Results Ledger]] — Exact test suites, passing counts (`3/3` Rust, `7/7` live Solana Devnet, `90/90` Web Vitest, live Supabase roundtrip), and Explorer proof links.
4. [[04 - Git Branches & Pull Requests Map]] — Complete branch topology, PR `#1`–`#14` inventory, and conflict-free merge sequence into `dev` and `main`.
5. [[05 - Bolivia Hackathon Demo & Pre-Freeze Runbook]] — Exact 2.5-minute live demo script (`/`, `/emitir`, `/boveda`, `/verificar`, `/panel`), Netlify environment checklist, and remaining H4 freeze items.

---

## Live Infrastructure Snapshot

| Component | Identifier / Endpoint | Verified Status |
|---|---|---|
| **Solana Program (Devnet)** | `3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko` | Upgraded & executable (`slot 527311232`) |
| **Authority Wallet (Devnet)** | `J1yL8oK4gejBQquTzmLDr1htsoW7dFnqn6eFhDB2x5hV` | Funded (~`3.5 SOL`), registered on-chain as `MinEdu` |
| **On-Chain `IssuerAccount` PDA** | `632Tdefr7SPzHj4JbS9KQfL8hKbk3qbf5tYRa9vbLRHv` | Initialized (`isActive: true`) |
| **Supabase Project** | `scjuyupbroqbzzmrsjkn.supabase.co` | Schema + RLS + `3` demo issuers + private `credentials` bucket (`10 MiB`) |
| **Integration PR** | `feat/devnet-integration` → `dev` (**PR #14**) | Zero merge conflicts, `90/90` Vitest + `next build` green |

---

## Team Split

- **Fernando (Dev A — Web3, Rust/Anchor, Solana Devnet, Supabase & Next.js API Routes):** `anchor/`, `supabase/`, `web/src/app/api/**`, `web/src/lib/supabase/server.ts`, `web/src/lib/api/schemas.ts`, RPC error translation, and submission documentation.
- **Marcelo (Dev B — Next.js 16 Frontend, Web Crypto, `@solana/kit` & Demo UI):** `web/src/lib/crypto/`, `web/src/lib/solana/`, `web/src/app/{emitir,boveda,verificar,panel}`, and component flows.
