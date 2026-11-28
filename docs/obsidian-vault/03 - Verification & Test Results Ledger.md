---
title: Verification & Test Results Ledger
aliases:
  - Test Ledger
  - QA Results
tags:
  - testing
  - verification
  - vitest
  - anchor-tests
  - devnet
  - supabase
date: 2026-11-28
---

# Verification & Test Results Ledger

> [!NOTE] Related Notes
> Back to [[00 - Home (MOC)]] · Previous: [[02 - Step-by-Step Build & Deployment Log]] · Next: [[04 - Git Branches & Pull Requests Map]]

Every result listed below was directly executed and observed after the final edits on the corresponding branch.

---

## Summary Scorecard

| Suite / Check | Scope | Command / Environment | Result |
|---|---|---|---|
| **Rust Anchor ABI Unit Tests** | `IssuerAccount` / `CredentialAccount` `INIT_SPACE`, discriminators, `offset 40` serialization | `cargo test --manifest-path anchor/Cargo.toml` | **3 / 3 passed** (`0` failed) |
| **Anchor TS Typecheck** | Upgraded IDL types + Mocha security suite | `npm --prefix anchor run typecheck` | **Passed** (`exit 0`) |
| **Live Solana Devnet Security Suite** | All 7 on-chain scenarios against `3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko` | `ANCHOR_PROVIDER_URL=https://api.devnet.solana.com npm --prefix anchor test` | **7 / 7 passing (`13s`)** |
| **Web Unit & Integration Tests** | Crypto, hash, Solana codecs/instructions/RPC errors, vault, panel, verifier, API routes, ElevenLabs proxy | `cd web && corepack yarn test` | **12 files / 90 tests passed** |
| **Web Lint & TypeScript** | ESLint + Next.js route typegen + `tsc --noEmit` | `cd web && corepack yarn lint && corepack yarn typecheck` | **Passed** (`exit 0`) |
| **Next.js 16 Production Build** | Full Turbopack build (`/` static + 4 UI pages + 6 dynamic API routes) | `cd web && corepack yarn build` | **Passed** (`12/12` static workers + `6` `ƒ` API routes) |
| **Live Supabase Smoke Test** | `public.issuers`, private `credentials` bucket (`upload`/`download`/`remove`), `public.verification_logs` (`insert`/`delete`) | `node --env-file=.env.local` against `scjuyupbroqbzzmrsjkn.supabase.co` | **`ok: true`** (`3` issuers, `bucketPublic: false`, `29 B` roundtrip) |
| **Pre-Freeze Secret & Log Audit** | Scan of `web/src` for `console.log`, `SUPABASE_SERVICE_ROLE_KEY`, `ELEVENLABS_API_KEY` | `git grep` on `feat/devnet-integration` | **`0` stray `console.log`**, secrets strictly server-only |

---

## Detailed Breakdown

### 1. Live Solana Devnet Anchor Suite (`7 passing in 13s`)
Executed via `wallet-1-keypair.json` (`J1yL8oK4gejBQquTzmLDr1htsoW7dFnqn6eFhDB2x5hV`) funding ephemeral test signers on Devnet:
1. `1. Registers an authorized public institution (MinEdu) matching Borsh layout` — **`865 ms`** ✔
2. `2. Rejects empty institution name with NameTooLong` — **`902 ms`** ✔
3. `3. Issues an immutable Zero-PII credential with issuer pubkey at offset 40` — **`1356 ms`** ✔ *(verified `program.account.credentialAccount.all([{ memcmp: { offset: 40, ... } }])`)*
4. `4. Rejects duplicate credential issuance for the same doc_hash` — **`319 ms`** ✔
5. `5. Rejects credential issuance from an unregistered wallet or inactive issuer` (`IssuerInactive`) — **`2357 ms`** ✔
6. `6. Rejects credential revocation by a third party (Unauthorized)` — **`2790 ms`** ✔
7. `7. Revokes credential by original issuer and rejects double revocation (AlreadyRevoked)` — **`1997 ms`** ✔

### 2. Web Vitest Breakdown (`12 files · 90 tests`) on `feat/devnet-integration`
- `src/lib/crypto/crypto.test.ts` — `33` tests ✔
- `src/lib/crypto/hash.test.ts` — `4` tests ✔
- `src/components/vault/openVault.test.ts` — `10` tests ✔
- `src/components/verifier/verify.test.ts` — `9` tests ✔
- `src/lib/solana/foundation.test.ts` — `7` tests ✔
- `src/components/panel/panelLogic.test.ts` — `6` tests ✔
- `src/app/api/voice/__tests__/voice.route.test.ts` — `5` tests ✔
- `src/app/api/__tests__/routes.test.ts` — `4` tests ✔ *(includes Spanish label normalization + `nosniff`)*
- `src/lib/solana/instructions/issue.test.ts` — `3` tests ✔
- `src/lib/solana/instructions/revoke.test.ts` — `3` tests ✔
- `src/components/issuance/issueFlow.test.ts` — `3` tests ✔
- `src/lib/solana/rpc.test.ts` — `3` tests ✔ *(Anchor `0x1770..0x1774`, `"already in use"`, `"AccountNotInitialized"`)*

### 3. On-Chain Explorer Proof Signatures (Devnet)
- **Program Address:** `3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko`
- **Program Upgrade TX (Aligned Contract):** `3VbSQbxjxTx2ZQGvbhdTxXLRvKLjESqmupmUDvgwbkS9c35z17E2VCPkEuujAk3F8GRSjje5Ch3Jx5qfdbbDrPHm`
- **Demo MinEdu Registration TX:** `iWcKJsqXj7BfA8CWbwj96BY2pfk69uhjzmm6b4UDhSg81b8t3GTC1ocXyAEnUDVbqDfmLiF1LVxPLBDCXihhYL6` (PDA `632Tdefr7SPzHj4JbS9KQfL8hKbk3qbf5tYRa9vbLRHv`)
- **Test Suite Live Revocation TX:** `4Bkt6LzaRczhECgJxfJDZpearZC21nragWK3HvMqfiu3wSazErqY8TvcY1CHVSr1AAHdCvsUy6cmcJubRzJebUbD`
