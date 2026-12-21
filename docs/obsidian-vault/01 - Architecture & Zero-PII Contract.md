---
title: Architecture & Zero-PII Contract
aliases:
  - Architecture
  - Zero-PII Contract
tags:
  - architecture
  - anchor
  - webcrypto
  - supabase
  - solana-kit
date: 2026-11-28
---

# Architecture & Zero-PII Contract

> [!NOTE] Related Notes
> Back to [[00 - Home (MOC)]] · Next: [[02 - Step-by-Step Build & Deployment Log]]

---

## 1. End-to-End Zero-Trust Data Flow

Personal documents (PDFs containing citizen PII) **never leave the client browser in plaintext** and **no decryption key is ever transmitted to the server or stored on Solana**.

```mermaid
flowchart LR
    PDF["Citizen / Issuer PDF (Browser Only)"] --> HASH["Web Crypto SHA-256 (32 bytes)"]
    PDF --> AES["Web Crypto AES-256-GCM (Browser Only)"]
    HASH --> PDA["Solana Devnet PDA: ['credential', doc_hash]"]
    AES --> ENC["Binary .enc (0x01 || 12B IV || ciphertext+16B GCM tag)"]
    ENC --> API["Next.js 16 Route Handler (Zod Validated)"]
    API --> BUCKET["Supabase Private Storage: credentials/{hash}.enc"]
    KEY["AES Key (43-char base64url)"] --> FRAG["URL Fragment: /boveda#c=hash&k=key"]
    FRAG -. "Never sent in HTTP headers" .-> BOVEDA["Citizen Browser Decrypt & Verify SHA-256"]
```

---

## 2. Layer 1 — Browser Cryptography (`web/src/lib/crypto/`)

- **`doc_hash`**: `SHA-256` of raw PDF bytes (`32` bytes), encoded in lowercase 64-char hex (`[0-9a-f]{64}`).
- **`.enc` Wire Format**:
  - Byte `0`: format version `0x01`
  - Bytes `1..12`: fresh CSPRNG 12-byte AES-GCM IV
  - Bytes `13..`: AES-256-GCM ciphertext + 16-byte authentication tag (`MIN_ENCRYPTED_BLOB_BYTES = 29`, `MAX_ENCRYPTED_BLOB_BYTES = 4 MiB`, bounded by Netlify's serverless function payload limit)
- **Key Fragment**: `#c=<64-hex>&k=<43-char-canonical-base64url>` handled strictly via `location.hash`.

---

## 3. Layer 2 — Solana Anchor Program (`anchor/programs/gov_credential_vault/`)

- **Program ID (Devnet):** `3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko`
- **PDA Derivations:**
  - `IssuerAccount`: seeds `["issuer", authority.key().as_ref()]`
  - `CredentialAccount`: seeds `["credential", doc_hash.as_ref()]`

### Account Byte Layouts (Matched Byte-for-Byte with `@solana/kit` Codecs)

#### `IssuerAccount` — `111 bytes` (`8 + 103`)
| Offset | Field | Borsh Type | Notes |
|---|---|---|---|
| `0..8` | Discriminator | `[u8; 8]` | `[126, 234, 14, 239, 71, 204, 88, 61]` |
| `8..40` | `authority` | `Pubkey` | Institution signing wallet |
| `40` | `category` | `u8` | `MinEdu = 0`, `University = 1`, `Segip = 2` |
| `41..` | `name` | `String` | `u32 LE` + UTF-8 (max `64` bytes) |
| `+` | `is_active` | `bool` | Controls issuance permission |
| `+` | `bump` | `u8` | Canonical PDA bump |

#### `CredentialAccount` — `223 bytes` (`8 + 215`)
| Offset | Field | Borsh Type | Notes |
|---|---|---|---|
| `0..8` | Discriminator | `[u8; 8]` | `[163, 33, 82, 244, 191, 35, 220, 78]` |
| `8..40` | `doc_hash` | `[u8; 32]` | SHA-256 of PDF |
| **`40..72`** | **`issuer`** | **`Pubkey`** | Authority wallet Pubkey — used by `memcmp` at **offset `40`** in `/panel` |
| `72` | `credential_type` | `u8` | `AcademicDegree = 0`, `BaccalaureateDiploma = 1`, `SegipCertificate = 2`, `PropertyTitle = 3` |
| `73..` | `encrypted_uri` | `String` | `u32 LE` + UTF-8 (max `128` bytes, e.g., `credentials/<hash>.enc`) |
| `+` | `status` | `u8` | `Active = 0`, `Revoked = 1` |
| `+` | `issued_at` | `i64` | Unix seconds |
| `+` | `revoked_at` | `i64` | `0` while active, Unix seconds on revocation |
| `+` | `bump` | `u8` | Canonical PDA bump |

### Instructions & Custom Errors (`6000..6004`)
- `register_issuer(category, name)` — accounts: `issuer`, `authority`, `system_program`
- `set_issuer_status(is_active)` — accounts: `issuer`, `authority`
- `issue_credential(doc_hash, credential_type, encrypted_uri)` — accounts: `credential`, `issuer_account`, `authority`, `system_program`
- `revoke_credential()` — accounts: `credential`, `issuer` (checks `has_one = issuer` and `status == Active`)
- Errors: `6000 IssuerInactive`, `6001 AlreadyRevoked`, `6002 UriTooLong`, `6003 NameTooLong`, `6004 Unauthorized`.

---

## 4. Layer 3 — Next.js 16 API Proxies & Supabase (`supabase/` + `web/src/app/api/`)

All database writes and private storage transfers run strictly server-side using `SUPABASE_SERVICE_ROLE_KEY` (`sb_secret_...`). Public `anon`/`publishable` keys are never required by client browsers.

| Route | Method | Validation / Purpose |
|---|---|---|
| `/api/credentials/upload` | `POST` | Requires an Ed25519 wallet signature over the `doc_hash` (5-min window, `401`) from an `is_verified` issuer (`403`); validates 64-hex hash + `.enc` header (`0x01`, `29B..4 MiB`, `413`), uploads with `upsert: false` once anchored (`409` on collision) |
| `/api/credentials/[doc_hash_hex]/file` | `GET` | Streams encrypted blob with `Cache-Control: private, no-store` & `X-Content-Type-Options: nosniff` |
| `/api/verification-logs` | `POST` / `GET` | Records & queries anonymous audit rows (`VALID`, `TAMPERED`, `REVOKED`). `POST` recomputes the verdict server-side against Solana + the issuer directory and stores only chain-consistent rows with the on-chain credential type (`409` mismatch, `422` unverified issuer, `503` RPC down, `429` above 30/min per IP) |
| `/api/issuers` | `GET` | Lists institutional directory (`snake_case`) |
| `/api/issuers/[wallet_address]` | `GET` | Looks up institutional metadata (`404` if unknown) |
| `/api/voice/read` *(optional)* | `POST` | Server-side ElevenLabs TTS (`eleven_multilingual_v2`), gated by `NEXT_PUBLIC_ENABLE_VOICE=true` + 10s timeout |

> [!TIP] Governance Trust Boundary
> Because `register_issuer` on Anchor is permissionless at the hackathon stage, verifiers rely on the curated `public.issuers.is_verified` directory in Supabase to distinguish official institutions (`MinEdu`, `SEGIP`, Universities) from arbitrary test wallets.
