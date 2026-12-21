# Contrato Capa 1 ⇄ Capas 2/3

Documento de acuerdo entre **Marcelo** (cliente Next.js) y **Fernando** (programa Anchor + API/Supabase).
El frontend se construye contra este contrato con mocks (`NEXT_PUBLIC_USE_MOCKS=true`). Si algo cambia en Rust o en la API, **se actualiza este archivo primero** y luego `web/src/types/credential.ts` + `web/src/lib/solana/codecs.ts`.

> Cuando exista el IDL real (`anchor build` → `target/idl/gov_credential_vault.json`), el cliente pasa a generarse con Codama y los codecs manuales se eliminan.

---

## 1. Programa `gov_credential_vault` (Capa 2 – Fernando)

### 1.1 Enums (Borsh: 1 byte, índice en el orden declarado)

| Enum | 0 | 1 | 2 | 3 |
|---|---|---|---|---|
| `InstitutionCategory` | `MinEdu` | `University` | `Segip` | — |
| `CredentialType` | `AcademicDegree` | `BaccalaureateDiploma` | `SegipCertificate` | `PropertyTitle` |
| `CredentialStatus` | `Active` | `Revoked` | — | — |

**No reordenar variantes** una vez desplegado: rompe la decodificación.

### 1.2 Cuentas (orden de campos = orden Borsh)

#### `IssuerAccount` — seeds `[b"issuer", authority.key().as_ref()]`
Discriminador: `[126, 234, 14, 239, 71, 204, 88, 61]` (`sha256("account:IssuerAccount")[..8]`)

| Offset | Campo | Tipo | Bytes |
|---|---|---|---|
| 0 | discriminator | `[u8; 8]` | 8 |
| 8 | `authority` | `Pubkey` | 32 |
| 40 | `category` | `InstitutionCategory` | 1 |
| 41 | `name` | `String` (u32 LE len + utf8, máx 64) | 4 + ≤64 |
| … | `is_active` | `bool` | 1 |
| … | `bump` | `u8` | 1 |

`space = 8 + 32 + 1 + (4 + 64) + 1 + 1 = 111`

#### `CredentialAccount` — seeds `[b"credential", doc_hash.as_ref()]`
Discriminador: `[163, 33, 82, 244, 191, 35, 220, 78]` (`sha256("account:CredentialAccount")[..8]`)

| Offset | Campo | Tipo | Bytes |
|---|---|---|---|
| 0 | discriminator | `[u8; 8]` | 8 |
| 8 | `doc_hash` | `[u8; 32]` | 32 |
| **40** | `issuer` | `Pubkey` | 32 |
| 72 | `credential_type` | `CredentialType` | 1 |
| 73 | `encrypted_uri` | `String` (máx 128) | 4 + ≤128 |
| … | `status` | `CredentialStatus` | 1 |
| … | `issued_at` | `i64` (unix s) | 8 |
| … | `revoked_at` | `i64` (0 si activa) | 8 |
| … | `bump` | `u8` | 1 |

`space = 8 + 32 + 32 + 1 + (4 + 128) + 1 + 8 + 8 + 1 = 223`

El panel institucional lista credenciales con `getProgramAccounts` + `memcmp { offset: 40, bytes: <issuer> }` + `memcmp { offset: 0, bytes: <discriminador> }`. **Por eso `issuer` debe quedar en el offset 40.**

> ⚠️ **Supuesto a confirmar (Fernando):** `CredentialAccount.issuer` guarda la **pubkey de la wallet `authority`** (no la PDA `IssuerAccount`), para que `revoke_credential` pueda usar `has_one = issuer` contra un `Signer`.

### 1.3 Instrucciones (orden de cuentas = orden en el struct `#[derive(Accounts)]`)

#### `issue_credential(doc_hash: [u8; 32], credential_type: CredentialType, encrypted_uri: String)`
Discriminador: `[255, 193, 171, 224, 68, 171, 194, 87]`

| # | Cuenta | Signer | Writable | Restricciones |
|---|---|---|---|---|
| 0 | `credential` | – | ✔ | `init`, seeds `["credential", doc_hash]`, payer = authority |
| 1 | `issuer_account` | – | – | seeds `["issuer", authority]`, `constraint = issuer_account.is_active` |
| 2 | `authority` | ✔ | ✔ | paga el rent |
| 3 | `system_program` | – | – | `11111111111111111111111111111111` |

Efecto: `issuer = authority`, `status = Active`, `issued_at = Clock::unix_timestamp`, `revoked_at = 0`. Emite `CredentialIssued`.
Reintento con el mismo PDF → falla por `init` (cuenta ya existe) = imposible registrar dos veces.

#### `revoke_credential()`
Discriminador: `[38, 123, 95, 95, 223, 158, 169, 87]`

| # | Cuenta | Signer | Writable | Restricciones |
|---|---|---|---|---|
| 0 | `credential` | – | ✔ | seeds `["credential", credential.doc_hash]`, `has_one = issuer`, `constraint = status == Active` |
| 1 | `issuer` | ✔ | – | wallet authority emisora |

Efecto: `status = Revoked`, `revoked_at = now`. Emite `CredentialRevoked`.

#### Administración (no la consume el frontend todavía)
- `register_issuer(category, name)` — disc. `[145, 117, 52, 59, 189, 27, 127, 18]` — **v1 desplegada: abierta**, la firma la propia `authority` (no hay admin on-chain).
- `set_issuer_status(is_active: bool)` — disc. `[31, 160, 75, 115, 119, 98, 91, 15]` — **v1 desplegada: la controla la propia `authority`** (`has_one = authority`).

> La autorización institucional en v1 es off-chain: tabla `issuers.is_verified` (sólo service role). El frontend
> muestra `VALID` únicamente para emisores verificados y la subida del `.enc` exige firma de una wallet verificada.
> Restringir ambas instrucciones a un admin on-chain requiere un `ConfigAccount` y un upgrade del programa (v2).

### 1.7 Programa v2: aprobación de emisores (**no desplegado**)

Diseño completo en [`diseno-aprobacion-emisores-onchain.md`](./diseno-aprobacion-emisores-onchain.md). Resumen para el cliente:

- `issue_credential` recibe una **5.ª cuenta** al final: `issuer_approval`, PDA `["approval", authority]` (readonly). Sin aprobación
  vigente el programa v2 responde `IssuerNotApproved` (**6005**). El programa v1 desplegado ignora cuentas extra, por lo que
  el cliente la envía siempre.
- `IssuerApproval` (57 B), discriminador `[213, 122, 197, 171, 200, 192, 85, 127]`: `authority` (32) · `approved_at` i64 · `revoked_at` i64 (0 = vigente) · `bump`.
- `ConfigAccount` (74 B), PDA `["config"]`, discriminador `[189, 255, 97, 70, 186, 189, 24, 102]`: `admin` · `pending_admin: Option<Pubkey>` · `bump`.
- Instrucciones de administración (no las usa el frontend): `initialize_config`, `approve_issuer`, `set_issuer_approval`, `propose_admin`, `accept_admin`.
- Cliente: `NEXT_PUBLIC_REQUIRE_ISSUER_APPROVAL=true` hace que verificador, bóveda, auditoría del servidor y emisión exijan la aprobación
  (falla cerrado). Apagado por defecto: activarlo contra el programa v1 dejaría a todos los emisores como "no verificados".

### 1.4 Eventos
- `CredentialIssued { doc_hash: [u8;32], issuer: Pubkey, credential_type: CredentialType, issued_at: i64 }` — disc. `[194, 216, 28, 159, 89, 29, 72, 177]`
- `CredentialRevoked { doc_hash: [u8;32], issuer: Pubkey, revoked_at: i64 }` — disc. `[127, 131, 241, 234, 50, 139, 145, 204]`

### 1.5 Errores sugeridos (`#[error_code]`, códigos 6000+ en este orden)
`IssuerInactive`, `AlreadyRevoked`, `UriTooLong`, `NameTooLong`, `Unauthorized`.

### 1.6 Program ID
Desplegado en Solana Devnet: `3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko` (declarado en `anchor/programs/gov_credential_vault/src/lib.rs`, `anchor/Anchor.toml` y `web/.env.example` → `NEXT_PUBLIC_PROGRAM_ID`). Si no se configura `NEXT_PUBLIC_PROGRAM_ID`, el frontend entra en modo mock local (`NEXT_PUBLIC_USE_MOCKS`).

---

## 2. API Routes (Capa 3 – Fernando)

Todas bajo `web/src/app/api/**`. JSON en `snake_case`. **Nunca** reciben el PDF en claro ni la llave AES.

| Método y ruta | Request | Response | Notas |
|---|---|---|---|
| `POST /api/credentials/upload` | `multipart/form-data`: `file` (blob `.enc`), `doc_hash_hex` | `201 { "encrypted_uri": "credentials/<doc_hash_hex>.enc" }` | Bucket privado. Proteger (p. ej. firma de mensaje con la wallet emisora). |
| `GET /api/credentials/{doc_hash_hex}/file` | – | `200 application/octet-stream` (blob `.enc`) | Puede responder `302` a una signed URL. |
| `POST /api/verification-logs` | `{ "doc_hash_hex", "credential_type": string \| null, "verification_result": "VALID" \| "TAMPERED" \| "REVOKED" }` | `201` | Fire-and-forget desde el verificador. |
| `GET /api/issuers` | – | `200 [{ "wallet_address", "legal_name", "institution_category", "is_verified" }]` | Catálogo para mostrar nombres. |
| `GET /api/issuers/{wallet_address}` | – | `200 { … }` \| `404` | |

---

## 3. Formatos del cliente (Capa 1 – Marcelo)

- **`doc_hash`**: `SHA-256(bytes del PDF original)` → 32 bytes. En texto: hex **siempre en minúsculas** (64 chars); `parseVaultFragment` rechaza mayúsculas.
- **Archivo `.enc`**: `[0x01 versión][12 bytes IV][ciphertext AES-GCM-256 + tag 16B]`.
- **Llave**: AES-GCM 256 generada en el navegador, exportada `raw` → base64url **canónica sin padding de exactamente 43 caracteres** (se rechazan otras longitudes, caracteres fuera de `A-Za-z0-9_-` y codificaciones no canónicas).
- **Enlace al ciudadano**: `/boveda#c=<doc_hash_hex>&k=<llave_base64url>` — el fragmento (`#…`) **nunca** se envía al servidor.
