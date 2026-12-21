---
title: Git Branches & Pull Requests Map
aliases:
  - Git Map
  - PR Status
tags:
  - git
  - pull-requests
  - workflow
date: 2026-11-28
---

# Git Branches & Pull Requests Map

> [!NOTE] Related Notes
> Back to [[00 - Home (MOC)]] · Previous: [[03 - Verification & Test Results Ledger]] · Next: [[05 - Bolivia Hackathon Demo & Pre-Freeze Runbook]]

---

## 1. Branch Topology

```mermaid
flowchart LR
    main["main (protected, code freeze target)"]
    dev["dev (integration base)"]
    main --> dev

    subgraph "Dev A — Fernando"
      A1["feat/anchor-contracts (6c4d815)"]
      A2["test/anchor-security-suite (c39790a)"]
      A3["feat/supabase-schema-audit (49533e9)"]
      A4["feat/vault-api-routes (37241e3)"]
      A5["feat/elevenlabs-voice-proxy (1b914a3)"]
      A6["docs/readme-submission (3ae9436)"]
      A7["docs/obsidian-vault (docs only)"]
      A1 --> A2
      A4 --> A5
    end

    subgraph "Dev B — Marcelo"
      B0["ccr-e2399fa3-qm44e1 (e2ddc91)"]
      B1["feat/marcelo-crypto (581d1c6)"]
      B2["feat/marcelo-emision (8ebd790)"]
      B3["feat/marcelo-boveda (a07713c)"]
      B4["feat/marcelo-verificador (77c2084)"]
      B5["feat/marcelo-panel (4f723d3)"]
      B0 --> B1 & B2 & B3 & B4 & B5
    end

    INT["feat/devnet-integration (6b5d9a8) — PR #14"]
    A2 & A3 & A5 & A6 & B1 & B2 & B3 & B4 & B5 --> INT
    INT -->|"PR #14 (0 conflicts)"| dev
    A7 -->|"Docs-only PR"| dev
    dev -->|"Final release at freeze"| main
```

---

## 2. Pull Requests Inventory

### Dev A & Unified Integration PRs (Created with `gh`)
| PR | Branch (`head → base`) | Scope | Notes |
|---|---|---|---|
| **#14** | `feat/devnet-integration → dev` | **Full H1–H4 Unified Stack** | Combines all Dev A + Marcelo (`#3`–`#8`) branches cleanly with `90/90` tests + RPC translation + 10 MB alignment |
| **#9** | `feat/anchor-contracts → dev` | Rust contract + unit tests + Devnet IDL | Subset already merged into `#14` |
| **#10** | `test/anchor-security-suite → dev` | 7 Devnet security tests (`gov_credential_vault.ts`) | Subset already merged into `#14` |
| **#11** | `feat/supabase-schema-audit → dev` | SQL migration, RLS, private bucket, Bolivia seed | Subset already merged into `#14` |
| **#12** | `feat/elevenlabs-voice-proxy → dev` | Supabase API Routes + `/api/voice/read` proxy | Subset already merged into `#14` |
| **#13** | `docs/readme-submission → dev` | Root `README.md` submission & Explorer TX links | Subset already merged into `#14` |

### Marcelo PRs (Audited & Answered)
| PR | Branch (`head → base`) | Status / Action |
|---|---|---|
| **#3** | `ccr-e2399fa3-qm44e1 → dev` | Replied (`issuecomment-7243815688`) confirming all 4 on-chain questions + Devnet Program ID |
| **#4–#8** | `feat/marcelo-{crypto,verificador,emision,panel,boveda} → ccr-e2399fa3-qm44e1` | Already consolidated cleanly inside **PR #14** (`feat/devnet-integration`) |
| **#1–#2** | `feat/marcelo-{crypto,panel} → main` | Recommended closing or retargeting to `dev` before freeze |

---

## 3. Recommended Merge Sequence

1. Review & merge **PR #14** (`feat/devnet-integration → dev`) — automatically satisfies `#3`–`#13` with zero merge conflicts.
2. Close stale PRs `#1` and `#2` targeting `main`.
3. Merge the `docs/obsidian-vault` PR into `dev`.
4. After live Netlify smoke check + recording final Demo URLs in `README.md`, perform final release PR **`dev → main`** before **22:30 BOT**.
