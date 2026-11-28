---
title: Step-by-Step Build & Deployment Log
aliases:
  - Build Log
  - Deployment Steps
tags:
  - build-log
  - solana-playground
  - supabase
  - nextjs
  - elevenlabs
date: 2026-11-28
---

# Step-by-Step Build & Deployment Log

> [!NOTE] Related Notes
> Back to [[00 - Home (MOC)]] · Previous: [[01 - Architecture & Zero-PII Contract]] · Next: [[03 - Verification & Test Results Ledger]]

This note records the exact sequence of steps we executed from initial codebase alignment through live Devnet deployment, Supabase setup, multi-agent auditing, and unified integration.

---

## Step 1 — Cross-Layer Contract Audit & Rust/Anchor Alignment (`feat/anchor-contracts`)
1. Inspected Marcelo's `docs/contrato-onchain.md` and `@solana/kit` codecs on `origin/ccr-e2399fa3-qm44e1`.
2. Realigned `anchor/programs/gov_credential_vault/src/` (`lib.rs`, `state.rs`, `errors.rs`, `events.rs`, `instructions/*.rs`) byte-for-byte with Marcelo's contract:
   - Placed `issuer` wallet Pubkey at offset `40` of `CredentialAccount` (`memcmp` support).
   - Updated `revoked_at` to `i64` (`0` when active).
   - Added `set_issuer_status` instruction and aligned account order on `issue_credential` and `revoke_credential`.
   - Aligned `VaultError` codes (`6000..6004`).
3. Added Rust `#[cfg(test)]` layout tests in `state.rs` verifying `IssuerAccount::INIT_SPACE` (`111 B` total), `CredentialAccount::INIT_SPACE` (`223 B` total), exact discriminators, and `offset 40` Borsh serialization.
4. Verified locally with `cargo check` and `cargo test --manifest-path anchor/Cargo.toml` (`3/3` passed).

---

## Step 2 — Solana Playground Upgrade & IDL Export (Devnet)
1. Because local Windows had Rust/Cargo + Node 24 without local `solana`/`anchor` CLIs, we deployed via **Solana Playground (`https://beta.solpg.io`)**.
2. Updated all 9 Rust source files in Playground `src/` (adding `src/instructions/set_issuer_status.rs` and updating `src/instructions/mod.rs`).
3. Built (`Build successful` on Anchor 0.29) and ran **Upgrade** against existing Devnet Program ID `3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko`:
   - Finalized Upgrade TX: `3VbSQbxjxTx2ZQGvbhdTxXLRvKLjESqmupmUDvgwbkS9c35z17E2VCPkEuujAk3F8GRSjje5Ch3Jx5qfdbbDrPHm` (slot `527311232`).
4. Exported the upgraded IDL (`idl (1).json`), formatted and saved it to `anchor/idl/gov_credential_vault.json`, and propagated it to `feat/anchor-contracts`, `test/anchor-security-suite`, and `feat/devnet-integration`.

---

## Step 3 — Live Devnet Security Suite & MinEdu Issuer Registration (`test/anchor-security-suite`)
1. Fixed Node v24.20.0 ESM/CommonJS handling in `anchor/package.json` (`"type": "commonjs"`) and `anchor/tests/gov_credential_vault.ts` (`fs.readFileSync` for the IDL JSON + `import type { Idl }`).
2. Ran the 7-test security & lifecycle suite live on **Solana Devnet** using `wallet-1-keypair.json` (`J1yL8oK4gejBQquTzmLDr1htsoW7dFnqn6eFhDB2x5hV`): `7 passing (13s)`.
3. Initialized the live `MinEdu` demo `IssuerAccount` PDA on Devnet:
   - PDA: `632Tdefr7SPzHj4JbS9KQfL8hKbk3qbf5tYRa9vbLRHv`
   - TX: `iWcKJsqXj7BfA8CWbwj96BY2pfk69uhjzmm6b4UDhSg81b8t3GTC1ocXyAEnUDVbqDfmLiF1LVxPLBDCXihhYL6`

---

## Step 4 — Supabase Provisioning & Server API Routes (`feat/supabase-schema-audit`, `feat/vault-api-routes`, `feat/elevenlabs-voice-proxy`)
1. Created Supabase project `scjuyupbroqbzzmrsjkn.supabase.co` with **Enable Data API** and **Grant API access to new tables automatically** enabled.
2. Executed `supabase/migrations/001_initial_schema.sql` and `supabase/seed.sql` in SQL Editor:
   - Tables `public.issuers` (with Base58 `CHECK` constraint and RLS `SELECT` policy) and `public.verification_logs` (with 64-hex `CHECK` and RLS `SELECT` policy).
   - Private Storage bucket `credentials` (`public = false`, `10 MiB`, `allowed_mime_types = ['application/octet-stream']`, idempotent `ON CONFLICT DO UPDATE`).
   - Seeded 3 verified Bolivia demo institutions (including `J1yL8oK4gejBQquTzmLDr1htsoW7dFnqn6eFhDB2x5hV`).
3. Built all 5 Next.js 16 Route Handlers (`web/src/app/api/**`) + Zod schemas (`web/src/lib/api/schemas.ts`) + `supabase/server.ts`, accounting for Next.js 16 `cacheComponents: true` (`await connection()`) and `Promise` `params`.
4. Built optional server-side ElevenLabs TTS proxy (`POST /api/voice/read`) gated behind `NEXT_PUBLIC_ENABLE_VOICE=false`, using `eleven_multilingual_v2`, Zod bounds (`1..600` chars), and a `10s` upstream `AbortSignal.timeout`.
5. Configured `web/.env.local` (gitignored) with `SUPABASE_URL` and `sb_secret_...` (`SUPABASE_SERVICE_ROLE_KEY`), keeping `sb_publishable_...` unused on the client by design, and verified live DB + Storage roundtrip (`ok: true`).

---

## Step 5 — Parallel Multi-Agent Cross-Audit & H3 Integration (`feat/devnet-integration`)
Ran 4 read-only audit subagents simultaneously (`Contract Integration Auditor`, `API & Supabase Reviewer`, `Zero-PII Security Auditor`, `Demo & Merge Architect`) and shipped every actionable integration fix on `feat/devnet-integration`:
1. **Spanish label normalization in `POST /api/verification-logs`**: Marcelo's `verify.ts` passes Spanish labels (e.g., `"Diploma de bachiller"`) while Postgres validates enum keys (`"BaccalaureateDiploma"`). Added `normalizedCredentialTypeSchema` in `schemas.ts` so both formats succeed without touching Marcelo's branch.
2. **Real Devnet Anchor RPC error translation (`web/src/lib/solana/rpc.ts`)**: Added `mapRpcErrorToVaultError` + unit tests (`rpc.test.ts`) converting `0x1770..0x1774`, `"already in use"`, and `"AccountNotInitialized"` into `VaultError`.
3. **10 MiB Upload Cap Alignment (`IssuanceFlow.tsx` & `issueFlow.ts`)**: Aligned client PDF cap from `20 MiB` to `10 MB - 1 KiB` so `.enc` blobs never violate the server/Supabase `10 MiB` cap, and added explicit HTTP `409` handling.
4. **Hardening**: Added `X-Content-Type-Options: nosniff` on `.enc` downloads and validated query parameter reuse in `GET /api/verification-logs`.
5. Installed and authenticated GitHub CLI (`gh`), posted the full technical reply on **PR #3**, and opened **PRs #9–#14** into `dev`.
