# NeX_GEn Gov Credential Vault

> 🏆 **2do Lugar — Track Bolivia (Dev3pack Hackathon + Accelerator Pass)** | **Arquitectura Zero-Trust / Cero-PII** para emitir, cifrar en cliente y verificar credenciales institucionales al instante sobre **Solana Devnet**, **Anchor 0.31.1**, **Next.js 16**, **Web Crypto API** y **Supabase**.

- **Demo en vivo (Netlify):** https://nex-gen-governance-credentials.netlify.app/
- **Video demo (YouTube):** https://www.youtube.com/watch?v=eKiPEb3BPZU&t=1s
- **Postulación Dev3pack:** https://app.dev3pack.xyz/hackathon/projects/jx73gkky8xgp9a6m1ps9bymg6d8k41cc
- **Program ID (`v1`, Solana Devnet):** [`3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko`](https://explorer.solana.com/address/3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko?cluster=devnet)

### Qué ve cualquier tercero en `/verificar` (sin wallet, en < 3 segundos)

| Estado en UI | Condición verificada on-chain + directorio | Qué garantiza |
|---|---|---|
| **`VÁLIDO`** | PDA `CredentialAccount` existe (`Active`) + emisor verificado en directorio (`is_verified = true`) | El PDF coincide byte a byte (`SHA-256`) y proviene de una institución autorizada. |
| **`ALTERADO / NO REGISTRADO`** | No existe PDA para el `SHA-256` del archivo subido | Detecta cualquier modificación de 1 byte o archivo falso. |
| **`REVOCADO`** | PDA `CredentialAccount` existe con estado `Revoked` y `revoked_at` | La institución emisora anuló el documento on-chain. |
| **`EMISOR NO VERIFICADO`** | PDA `CredentialAccount` existe pero su wallet no está validada en directorio oficial | Impide suplantación en `v1` mientras `register_issuer` sigue abierto *(en `v2` pasa a `RootConfig` + DNS `.edu.bo` on-chain)*. |

---

## El Problema (Contexto Bolivia)

La validación de diplomas de bachiller, títulos académicos universitarios, certificados SEGIP y folios reales aún depende de trámites presenciales, sellos físicos fácilmente falsificables y consultas fragmentadas entre instituciones. Al mismo tiempo, publicar documentos personales en una blockchain pública violaría la privacidad ciudadana (PII inmutable en cadena).

## Solución: Arquitectura Zero-Trust / Cero-PII

1. **Navegador del Emisor y Ciudadano (`Web Crypto API`)**
   - Calcula la huella criptográfica `SHA-256` (`doc_hash` de 32 bytes) localmente en el navegador.
   - Cifra el archivo original en el cliente usando **AES-256-GCM** con el formato binario `version (1B = 0x01) || IV (12B) || ciphertext + GCM tag (>=16B)`.
   - **Ningún dato personal (PII) ni clave de descifrado sale jamás en texto plano al servidor o a Solana.**

2. **Blockchain Solana Devnet (`anchor/programs/gov_credential_vault`)**
   - **Program ID (Devnet):** `3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko`
   - **Wallet Autoridad Demo (Devnet):** `J1yL8oK4gejBQquTzmLDr1htsoW7dFnqn6eFhDB2x5hV`
   - Almacena únicamente cuentas PDA sin PII:
     - `IssuerAccount` (111 bytes, PDA `["issuer", authority]`): institución verificada (`MinEdu`, `University`, `Segip`), nombre legal y estado `is_active`.
     - `CredentialAccount` (223 bytes, PDA `["credential", doc_hash]`): huella `doc_hash`, wallet `issuer` (offset 40 para filtros `memcmp`), `credential_type`, `encrypted_uri`, estado `Active | Revoked`, `issued_at` y `revoked_at`.
   - Instrucciones: `register_issuer`, `set_issuer_status`, `issue_credential`, `revoke_credential`.
   - **Modelo de confianza v1:** `register_issuer` es abierto (cualquier wallet puede crear su `IssuerAccount`), así que una PDA por sí sola no prueba autenticidad institucional. El verificador y la bóveda sólo muestran `VÁLIDO` si el emisor figura en el directorio oficial off-chain (`issuers.is_verified = true`, escrito únicamente con la service role); si no, muestran `EMISOR NO VERIFICADO`. Un `ConfigAccount` con admin on-chain queda para v2.

3. **Backend API & Almacenamiento (`web/src/app/api/*` + `supabase/`)**
   - Next.js 16 Route Handlers validados con `zod` que actúan como proxy con `SUPABASE_SERVICE_ROLE_KEY` (solo servidor):
     - `POST /api/credentials/upload` — Exige la firma Ed25519 de la wallet emisora sobre el `doc_hash` (ventana de 5 min) y que la wallet figure en `issuers` con `is_verified = true` (`401`/`403`); valida cabecera `.enc` (`0x01`, min 29B, max 4 MiB por el límite de payload de las funciones de Netlify, `413`) y la guarda en el bucket privado `credentials` de Supabase Storage.
     - `GET /api/credentials/[doc_hash_hex]/file` — Sirve el blob cifrado bajo demanda.
     - `POST` / `GET /api/verification-logs` — Registra y consulta auditoría anónima (`VALID`, `TAMPERED`, `REVOKED`). El servidor recalcula el veredicto contra Solana y el directorio de emisores: sólo guarda filas coherentes con la cadena (`409` si no coinciden, `422` emisor no verificado, `503` sin RPC), con el tipo leído on-chain y límite de 30 registros/min por IP (`429`).
   - Cabeceras de seguridad globales en `next.config.ts` (`web/src/lib/security/headers.ts`): CSP sin nonce (compatible con Cache Components), `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, HSTS y `nosniff`.
     - `GET /api/issuers` y `GET /api/issuers/[wallet_address]` — Catálogo público de emisores institucionales verificados.
     - `POST /api/voice/read` *(Opcional, flag `NEXT_PUBLIC_ENABLE_VOICE=false`)* — Proxy server-side hacia ElevenLabs TTS (`eleven_multilingual_v2`) para lectura accesible sin exponer `ELEVENLABS_API_KEY`.

---

## Arquitectura C4 (Contexto y Contenedores)

### Nivel 1 — Diagrama de Contexto

```mermaid
flowchart LR
    Institucion["Institucion Emisora (Wallet + Navegador)"] -->|"1. Calcula SHA-256 y cifra AES-256-GCM en cliente"| App["NeX_GEn Gov Credential Vault (Next.js 16 / Netlify)"]
    Ciudadano["Ciudadano (/boveda#c=...&k=...)"] -->|"Descarga .enc y descifra localmente en navegador"| App
    Verificador["Tercero / RRHH / Universidad (/verificar sin wallet)"] -->|"Arrastra PDF para comparar SHA-256"| App
    App -->|"Registra o consulta solo doc_hash y estado (Cero-PII)"| Solana["Solana Devnet (gov_credential_vault Anchor 0.31.1)"]
    App -->|"Almacena blob cifrado .enc y directorio off-chain"| Supabase["Supabase (Storage privado + PostgreSQL RLS)"]
```

### Nivel 2 — Contenedores y Flujo de Capas

```mermaid
flowchart TD
    subgraph Browser["Navegador (Web Crypto API - Cero PII en transito)"]
        EmisorUI["/emitir y /panel (firma wallet + SHA-256 + AES-256-GCM)"]
        VerifUI["/verificar (solo SHA-256 local, sin wallet)"]
        BovedaUI["/boveda (extrae llave AES desde fragmento #k= sin enviarla al servidor)"]
    end

    subgraph NextAPI["Next.js 16 App & API Routes (Netlify)"]
        SolanaClient["Cliente @solana/kit (codecs Borsh + PDAs)"]
        ApiUpload["POST /api/credentials/upload (Ed25519 + 4 MiB guard)"]
        ApiFile["GET /api/credentials/hash/file"]
        ApiLogs["POST/GET /api/verification-logs (rate limit + consenso on-chain)"]
        ApiIssuers["GET /api/issuers"]
    end

    subgraph Chain["Solana Devnet (Programa Anchor 0.31.1)"]
        PDACred["PDA CredentialAccount (223B, issuer en offset 40)"]
        PDAIssuer["PDA IssuerAccount (111B)"]
    end

    subgraph Data["Supabase (Service Role solo en servidor)"]
        Bucket["Bucket privado credentials (.enc)"]
        Tables["Tablas issuers y verification_logs (RLS)"]
    end

    EmisorUI -->|"Hash 32B + tx firmada"| SolanaClient --> PDACred
    EmisorUI -->|"Blob .enc + firma Ed25519"| ApiUpload --> Bucket
    VerifUI --> SolanaClient --> PDAIssuer
    VerifUI -->|"Auditoria anonima"| ApiLogs --> Tables
    VerifUI --> ApiIssuers --> Tables
    BovedaUI -->|"Descarga .enc"| ApiFile --> Bucket
```

```text
[PDF/Imagen Ciudadano]
        │
        ├─► SHA-256 (32B) ─────────────────────────► Solana PDA ["credential", doc_hash]
        │                                             (Hash, Emisor, Tipo, URI, Estado Active/Revoked)
        └─► AES-256-GCM (en navegador)
                  │
                  └─► Blob .enc (0x01|IV|Ciphertext) ─► Next.js API ─► Supabase Private Storage
```

---

## Estructura del Repositorio

| Carpeta / Archivo | Contenido | Responsable |
|---|---|---|
| `web/` | Next.js 16, Web Crypto, `@solana/kit` (Capa 1), API Routes Supabase & Voz (Capa 3) | Marcelo (Frontend) / Fernando (Backend) |
| `anchor/` | Programa Rust/Anchor `gov_credential_vault`, IDL y suite de pruebas en TypeScript | Fernando |
| `supabase/` | Migración SQL (`issuers`, `verification_logs`, RLS, Storage privado) y `seed.sql` | Fernando |
| `docs/contrato-onchain.md` | Contrato compartido `v1` entre capas: cuentas, offsets, instrucciones y endpoints | Ambos |
| `docs/plan-maestro-v2-sprints.md` | Planificación y arquitectura objetivo `v2` (Solana Latam Hackathon, código desde el 22 ene) | Equipo |
| `docs/plan-marcelo-v2.md` | Hitos `0–3` del cliente `v2`, criterios de aceptación y Gherkin (`docs/gherkin-cliente-v2.md`) | Marcelo |
| `docs/plan-v2-seguridad-y-cuentas.md` | Propuesta de seguridad, biometría WebAuthn y gobernanza institucional `v2` | Fernando |
| `docs/tareas-marcelo.md` | Estado de Capa 1 y guía de desarrollo local | Marcelo |

---

## Base Pre-existente vs. Trabajo Construido en la Hackathon

- **Base / Scaffolding pre-existente:** Plantillas iniciales de Next.js 16 y workspace estándar de Anchor (`package.json`, `Cargo.toml`, `tsconfig.json`, `AGENTS.md`).
- **Construido durante la Dev3pack Hackathon:**
  - Contrato inteligente `gov_credential_vault` en Rust/Anchor 0.31.1 alineado byte a byte con `@solana/kit` (`docs/contrato-onchain.md`), más suite de seguridad de 7 pruebas en `anchor/tests/gov_credential_vault.ts`.
  - Esquema SQL de Supabase (`001_initial_schema.sql`), políticas RLS, bucket privado `credentials` y seed institucional boliviano (`seed.sql`).
  - API Routes en Next.js 16 (`/api/credentials/*`, `/api/verification-logs`, `/api/issuers/*`, `/api/voice/read`) con validación Zod y tests unitarios en Vitest.
  - Cifrado/descifrado AES-GCM + SHA-256 en navegador, codecs binarios `@solana/kit`, y vistas `/emitir`, `/verificar`, `/boveda`, `/panel`.

---

## Arranque Rápido y Verificación Local

### 1. Frontend & API Routes (`web/`)

Requisitos: **Node.js 24+** y Corepack (`yarn@4.18.1`).

```powershell
cd web
Copy-Item .env.example .env.local
# Configurar SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (o dejar NEXT_PUBLIC_USE_MOCKS=true para modo offline)

corepack yarn install
corepack yarn test       # Vitest (crypto, codecs Solana, API routes y proxy de voz)
corepack yarn lint       # ESLint
corepack yarn typecheck  # next typegen + tsc --noEmit
corepack yarn build      # Build de producción Next.js 16
corepack yarn dev        # Servidor local en http://localhost:3000
```

### 2. Contrato Anchor (`anchor/`)

```powershell
# Verificación estática del contrato Rust y de la suite de pruebas TS:
cargo check --manifest-path anchor/Cargo.toml
npm --prefix anchor run typecheck
```

### 3. Base de Datos (`supabase/`)

Ejecutar en el SQL Editor de Supabase:
1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/seed.sql`

---

## Checklist Final de Entrega `v1.0.0-baseline`

- **URL Demo en Producción (Netlify):** https://nex-gen-governance-credentials.netlify.app/
- **Video Demo (YouTube):** https://www.youtube.com/watch?v=eKiPEb3BPZU&t=1s
- **Postulación Dev3pack (2do Lugar Bolivia Track):** https://app.dev3pack.xyz/hackathon/projects/jx73gkky8xgp9a6m1ps9bymg6d8k41cc
- **Program ID en Solana Devnet:** [`3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko`](https://explorer.solana.com/address/3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko?cluster=devnet)
- **TX Upgrade Contrato Alineado (Devnet):** [`3VbSQbxjxTx2ZQGvbhdTxXLRvKLjESqmupmUDvgwbkS9c35z17E2VCPkEuujAk3F8GRSjje5Ch3Jx5qfdbbDrPHm`](https://explorer.solana.com/tx/3VbSQbxjxTx2ZQGvbhdTxXLRvKLjESqmupmUDvgwbkS9c35z17E2VCPkEuujAk3F8GRSjje5Ch3Jx5qfdbbDrPHm?cluster=devnet)
- **TX Registro Emisor Demo MinEdu (Devnet):** [`iWcKJsqXj7BfA8CWbwj96BY2pfk69uhjzmm6b4UDhSg81b8t3GTC1ocXyAEnUDVbqDfmLiF1LVxPLBDCXihhYL6`](https://explorer.solana.com/tx/iWcKJsqXj7BfA8CWbwj96BY2pfk69uhjzmm6b4UDhSg81b8t3GTC1ocXyAEnUDVbqDfmLiF1LVxPLBDCXihhYL6?cluster=devnet) *(PDA [`632Tdefr7SPzHj4JbS9KQfL8hKbk3qbf5tYRa9vbLRHv`](https://explorer.solana.com/address/632Tdefr7SPzHj4JbS9KQfL8hKbk3qbf5tYRa9vbLRHv?cluster=devnet))*
- **TX Demo Revocación (Suite Devnet 7/7):** [`4Bkt6LzaRczhECgJxfJDZpearZC21nragWK3HvMqfiu3wSazErqY8TvcY1CHVSr1AAHdCvsUy6cmcJubRzJebUbD`](https://explorer.solana.com/tx/4Bkt6LzaRczhECgJxfJDZpearZC21nragWK3HvMqfiu3wSazErqY8TvcY1CHVSr1AAHdCvsUy6cmcJubRzJebUbD?cluster=devnet)
