# Contrato Capa 1 ⇄ Capas 2/3 — Especificación v2 (Borrador para Revisión M1.2 / M1.3)

> **Estado:** Borrador en revisión de arquitectura (Pre-Hackathon, solo documentación).  
> **Regla de aislamiento (ADR-02):** La demo `v1` (`3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko`, tag `v1.0.0-baseline`) **no se modifica ni se migra destructivamente**. El programa `v2` se despliega el 22 de enero de 2027 en un **nuevo Program ID** en Solana Devnet.  
> **Cliente:** Al existir el IDL `v2`, el cliente `@solana/kit` puede generarse con **Codama** o mantenerse alineado byte a byte en `web/src/lib/solana/{codecs,pda,rpc}.ts` según este documento.

---

## 1. Programa `gov_credential_vault` v2 (Solana / Anchor 0.31.1)

### 1.1 Program ID
- **Program ID v1 (congelado):** `3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko`
- **Program ID v2 (nuevo, Devnet):** `<PROGRAM_ID_V2_DEVNET>` *(distinto de `3Z5F3Gtx…`; se completa tras `anchor keys sync && anchor deploy` el 22 ene).*
- Variable de entorno cliente: `NEXT_PUBLIC_PROGRAM_ID` (en `.env.example` v2).

---

### 1.2 Enums (Borsh: `u8`, 1 byte, orden inmutable)

| Enum | `0` | `1` | `2` | `3` |
|---|---|---|---|---|
| `InstitutionCategory` | `MinEdu` | `University` | `Segip` | — |
| `CredentialType` | `AcademicDegree` | `BaccalaureateDiploma` | `SegipCertificate` | `PropertyTitle` |
| `CredentialStatus` | `Active` | `Revoked` | — | — |
| `VerificationTier` *(nuevo)* | `SelfClaimed` | `DomainVerified` | `FederatedRoot` | — |

---

### 1.3 Cuentas PDA y Layout Binario Exacto

> Todos los discriminadores son los primeros 8 bytes de `sha256("account:<AccountName>")` calculados según Anchor 0.31.1.

#### 1) `RootConfig` *(A1 — nueva)*
- **Seeds:** `[b"config"]`
- **Discriminador:** `[42, 216, 8, 82, 19, 209, 223, 246]`
- **Space fijo:** `8 + 32 + 32 + 1 + 1 = 74` bytes (`ROOT_CONFIG_SIZE = 74n`)

| Offset | Campo | Tipo Rust | Borsh | Bytes | Notas |
|---|---|---|---|---|---|
| `0` | `discriminator` | `[u8; 8]` | fijo | `8` | `[42, 216, 8, 82, 19, 209, 223, 246]` |
| `8` | `admin` | `Pubkey` | fijo | `32` | Cold wallet / multisig (pausa + `FederatedRoot`) |
| `40` | `domain_verifier` | `Pubkey` | fijo | `32` | Llave acotada de servidor (`DomainVerified`, ADR-03) |
| `72` | `paused` | `bool` | `u8` | `1` | Bloquea escrituras operativas si `true` |
| `73` | `bump` | `u8` | `u8` | `1` | Bump canónico |

---

#### 2) `IssuerAccount` *(A2 — extendida)*
- **Seeds:** `[b"issuer", authority.key().as_ref()]`
- **Discriminador:** `[126, 234, 14, 239, 71, 204, 88, 61]` *(igual nombre en Anchor)*
- **Space asignado (`init`):** `8 + 32 + 1 + (4 + 64) + (4 + 64) + 1 + 1 + 8 + 1 = 188` bytes *(en v1 era `111` bytes)*

| Offset | Campo | Tipo Rust | Borsh | Bytes | Notas |
|---|---|---|---|---|---|
| `0` | `discriminator` | `[u8; 8]` | fijo | `8` | `[126, 234, 14, 239, 71, 204, 88, 61]` |
| `8` | `authority` | `Pubkey` | fijo | `32` | Wallet institucional principal |
| `40` | `category` | `InstitutionCategory` | `u8` | `1` | `MinEdu \| University \| Segip` |
| `41` | `name` | `String` (`#[max_len(64)]`) | `u32 LE + utf8` | `4 + <=64` | Nombre legal |
| `var` | `domain` *(nuevo)* | `String` (`#[max_len(64)]`) | `u32 LE + utf8` | `4 + <=64` | FQDN en minúsculas (ej. `uagrm.edu.bo`), `""` si `SelfClaimed` |
| `var` | `verification_tier` *(nuevo)* | `VerificationTier` | `u8` | `1` | Inicia en `SelfClaimed (0)` |
| `var` | `is_active` | `bool` | `u8` | `1` | `true` al registrar |
| `var` | `verified_at` *(nuevo)* | `i64` | `i64 LE` | `8` | Unix s; `0` si aún es `SelfClaimed` |
| `var` | `bump` | `u8` | `u8` | `1` | Bump canónico |

---

#### 3) `OperatorAccount` *(A4 — Should Have, Día 3)*
- **Seeds:** `[b"operator", issuer_pda.key().as_ref(), operator.key().as_ref()]` *(el cliente deriva la PDA usando **`issuer_pda` = PDA `["issuer", authority]`**, no la `authority` en crudo)*
- **Discriminador:** `[65, 8, 134, 32, 87, 254, 91, 212]`
- **Space fijo:** `8 + 32 + 32 + 1 + 1 + 1 + 1 = 76` bytes (`OPERATOR_ACCOUNT_SIZE = 76n`)

| Offset | Campo | Tipo Rust | Borsh | Bytes | Notas |
|---|---|---|---|---|---|
| `0` | `discriminator` | `[u8; 8]` | fijo | `8` | `[65, 8, 134, 32, 87, 254, 91, 212]` |
| `8` | `issuer` | `Pubkey` | fijo | `32` | Guarda **`IssuerAccount.authority`** (a propósito: mantiene paridad con `CredentialAccount.issuer` y checks `has_one = issuer`) |
| `40` | `operator` | `Pubkey` | fijo | `32` | Wallet personal/institucional del operador |
| `72` | `can_issue` | `bool` | `u8` | `1` | Autorizado a ejecutar `issue_credential` y `renew_credential` |
| `73` | `can_revoke` | `bool` | `u8` | `1` | Autorizado a ejecutar `revoke_credential` |
| `74` | `is_active` | `bool` | `u8` | `1` | Habilitado/suspendido por `IssuerAccount.authority` |
| `75` | `bump` | `u8` | `u8` | `1` | Bump canónico |

---

#### 4) `CredentialAccount` *(C4, D1 — extendida manteniendo offset `40`)*
- **Seeds:** `[b"credential", doc_hash.as_ref()]`
- **Discriminador:** `[163, 33, 82, 244, 191, 35, 220, 78]`
- **Space asignado (`init`):** `8 + 32 + 32 + 32 + 1 + (4 + 128) + 1 + 8 + 8 + 8 + 1 = 263` bytes (`CREDENTIAL_ACCOUNT_SIZE = 263n`; en v1 era `223n`)

| Offset | Campo | Tipo Rust | Borsh | Bytes | Notas |
|---|---|---|---|---|---|
| `0` | `discriminator` | `[u8; 8]` | fijo | `8` | `[163, 33, 82, 244, 191, 35, 220, 78]` |
| `8` | `doc_hash` | `[u8; 32]` | fijo | `32` | SHA-256 del PDF; **prohibido `[0u8; 32]`** (`NullDocHash`) |
| **`40`** | **`issuer`** | `Pubkey` | fijo | `32` | **`IssuerAccount.authority`** — invariante en offset `40` para filtros `memcmp` |
| `72` | `issued_by` *(nuevo)* | `Pubkey` | fijo | `32` | `Signer` real que ejecutó `issue_credential` (`authority` u `operator`) |
| `104` | `credential_type` | `CredentialType` | `u8` | `1` | Enum 1 byte |
| `105` | `encrypted_uri` | `String` (`#[max_len(128)]`) | `u32 LE + utf8` | `4 + <=128` | Ej. `credentials/<doc_hash_hex>.enc` |
| `var` | `status` | `CredentialStatus` | `u8` | `1` | `Active (0) \| Revoked (1)` |
| `var` | `issued_at` | `i64` | `i64 LE` | `8` | Unix timestamp de emisión |
| `var` | `expires_at` *(nuevo)* | `i64` | `i64 LE` | `8` | Unix timestamp; **`0` = sin vencimiento** |
| `var` | `revoked_at` | `i64` | `i64 LE` | `8` | `0` mientras siga activa |
| `var` | `bump` | `u8` | `u8` | `1` | Bump canónico |

**Filtro RPC en `/panel`:**
`getProgramAccounts` con `memcmp { offset: 0, bytes: CREDENTIAL_ACCOUNT_DISCRIMINATOR }`, `memcmp { offset: 40, bytes: <issuer_authority> }` y `dataSize: 263n` (`CREDENTIAL_ACCOUNT_SIZE`).

---

### 1.4 Reglas de Tiempo, Expiración y Precedencia (`D1.4`–`D1.6`)

1. **Precedencia de estados en `/verificar` y `/boveda` (`D1.4`, `A5.9`, `H-10`):**
   **`EMISOR NO VERIFICADO` > `REVOCADO` > `EXPIRADO` > `EMISOR SUSPENDIDO` > `VÁLIDO`**.
   - `verification_tier == SelfClaimed` ⇒ siempre **`EMISOR NO VERIFICADO`** (nunca insignia verde).
   - `DomainVerified | FederatedRoot` + `status == Revoked` ⇒ **`REVOCADO`**.
   - `DomainVerified | FederatedRoot` + `status == Active` + expirado ⇒ **`EXPIRADO`**.
   - `DomainVerified | FederatedRoot` + `status == Active` + vigente + `IssuerAccount.is_active == false` ⇒ **`EMISOR SUSPENDIDO`** *(mensaje propio: institución verificada actualmente suspendida para nuevas operaciones; se distingue de `SelfClaimed`)*.
2. **Regla estricta de vencimiento (`D1.5`):**
   Una credencial `Active` se considera **`EXPIRADO`** si y solo si:
   ```text
   expires_at != 0 && cluster_unix_timestamp > expires_at
   ```
   - En el instante exacto `cluster_unix_timestamp == expires_at` sigue siendo `VÁLIDO`; un segundo después pasa a `EXPIRADO`.
   - En `renew_credential(new_expires_at)`: se acepta `new_expires_at == 0` (pasar a permanente) o `new_expires_at > Clock::get()?.unix_timestamp`; si `new_expires_at < 0` o `0 < new_expires_at <= now`, falla con `InvalidExpiration`.
3. **Fuente de reloj (`D1.6`):**
   - On-chain: `Clock::get()?.unix_timestamp`.
   - Cliente (`web/`): **nunca `Date.now()`**; leer cuenta sysvar `Clock` (`SysvarC1ock11111111111111111111111111111111`, offset `32` `i64 LE` `unix_timestamp`) o `getBlockTime(slot)` del cluster Solana en el mismo flujo de consulta.

---

### 1.5 Instrucciones (Discriminadores y Orden de Cuentas)

> Discriminadores exactos `sha256("global:<instruction_name>")[..8]`. En instrucciones con `operator_account: Option<Account<OperatorAccount>>`, cuando firma directamente `IssuerAccount.authority` (`Must` de Días 1–2 o sin `A4`), el cliente pasa el **Program ID v2** en la posición opcional (convención estándar Anchor para `Option<Account>` = `None`).

#### 1) `initialize_config(domain_verifier: Pubkey)`
- **Discriminador:** `[208, 127, 21, 1, 194, 190, 196, 70]`

| # | Cuenta | Signer | Writable | Restricciones |
|---|---|---|---|---|
| 0 | `config` | – | ✔ | `init`, seeds `[b"config"]`, payer = `admin` |
| 1 | `admin` | ✔ | ✔ | Autoridad raíz inicial |
| 2 | `system_program` | – | – | `11111111111111111111111111111111` |

#### 2) `set_paused(paused: bool)`
- **Discriminador:** `[91, 60, 125, 192, 176, 225, 166, 218]`

| # | Cuenta | Signer | Writable | Restricciones |
|---|---|---|---|---|
| 0 | `config` | – | ✔ | seeds `[b"config"]`, `has_one = admin` |
| 1 | `admin` | ✔ | – | Cold wallet `RootConfig.admin` |

#### 3) `update_domain_verifier(new_verifier: Pubkey)`
- **Discriminador:** `[12, 236, 28, 53, 69, 171, 215, 77]`

| # | Cuenta | Signer | Writable | Restricciones |
|---|---|---|---|---|
| 0 | `config` | – | ✔ | seeds `[b"config"]`, `has_one = admin` |
| 1 | `admin` | ✔ | – | Cold wallet `RootConfig.admin` |

#### 4) `register_issuer(category: InstitutionCategory, name: String, domain: String)`
- **Discriminador:** `[145, 117, 52, 59, 189, 27, 127, 18]`

| # | Cuenta | Signer | Writable | Restricciones |
|---|---|---|---|---|
| 0 | `issuer_account` | – | ✔ | `init`, seeds `[b"issuer", authority.key().as_ref()]`, payer = `authority` |
| 1 | `config` | – | – | seeds `[b"config"]`, `!config.paused` |
| 2 | `authority` | ✔ | ✔ | Paga el rent |
| 3 | `system_program` | – | – | `11111111111111111111111111111111` |

*Efecto:* `verification_tier = SelfClaimed`, `is_active = true`, `verified_at = 0`. Valida `1 <= name.len() <= 64` y `domain.len() <= 64`.

#### 5) `verify_issuer(tier: VerificationTier, domain: String)`
- **Discriminador:** `[175, 158, 45, 6, 185, 85, 67, 61]`

| # | Cuenta | Signer | Writable | Restricciones |
|---|---|---|---|---|
| 0 | `issuer_account` | – | ✔ | seeds `[b"issuer", issuer_account.authority.as_ref()]` |
| 1 | `config` | – | – | seeds `[b"config"]`, `!config.paused` |
| 2 | `verifier` | ✔ | – | Si `tier == DomainVerified`: `verifier == config.domain_verifier`; si `tier == FederatedRoot`: `verifier == config.admin` (`InvalidVerificationTier` si `SelfClaimed`) |

#### 6) `set_issuer_status(is_active: bool)`
- **Discriminador:** `[31, 160, 75, 115, 119, 98, 91, 15]`

| # | Cuenta | Signer | Writable | Restricciones |
|---|---|---|---|---|
| 0 | `issuer_account` | – | ✔ | seeds `[b"issuer", issuer_account.authority.as_ref()]` |
| 1 | `config` | – | – | seeds `[b"config"]` |
| 2 | `signer` | ✔ | – | `signer == issuer_account.authority \|\| signer == config.admin` |

#### 7) `register_operator(can_issue: bool, can_revoke: bool)` *(Should — A4)*
- **Discriminador:** `[49, 242, 151, 125, 212, 136, 31, 89]`

| # | Cuenta | Signer | Writable | Restricciones |
|---|---|---|---|---|
| 0 | `operator_account` | – | ✔ | `init`, seeds `[b"operator", issuer_account.key().as_ref(), operator.key().as_ref()]`, payer = `authority` |
| 1 | `issuer_account` | – | – | `has_one = authority`, `is_active` |
| 2 | `authority` | ✔ | ✔ | `IssuerAccount.authority` |
| 3 | `operator` | – | – | Wallet del operador a habilitar (`!= Pubkey::default()`) |
| 4 | `system_program` | – | – | `11111111111111111111111111111111` |

#### 8) `set_operator_status(can_issue: bool, can_revoke: bool, is_active: bool)` *(Should — A4)*
- **Discriminador:** `[114, 48, 114, 58, 120, 8, 223, 128]`

| # | Cuenta | Signer | Writable | Restricciones |
|---|---|---|---|---|
| 0 | `operator_account` | – | ✔ | seeds `[b"operator", issuer_account.key().as_ref(), operator_account.operator.as_ref()]` |
| 1 | `issuer_account` | – | – | `has_one = authority` |
| 2 | `authority` | ✔ | – | `IssuerAccount.authority` |

#### 9) `issue_credential(doc_hash: [u8; 32], credential_type: CredentialType, encrypted_uri: String, expires_at: i64)`
- **Discriminador:** `[255, 193, 171, 224, 68, 171, 194, 87]`

| # | Cuenta | Signer | Writable | Restricciones |
|---|---|---|---|---|
| 0 | `credential` | – | ✔ | `init`, seeds `[b"credential", doc_hash.as_ref()]`, payer = `signer` |
| 1 | `issuer_account` | – | – | seeds `[b"issuer", issuer_account.authority.as_ref()]`, `issuer_account.is_active` |
| 2 | `config` | – | – | seeds `[b"config"]`, `!config.paused` |
| 3 | `signer` | ✔ | ✔ | `issuer_account.authority` u operador válido; paga el rent |
| 4 | `operator_account` *(Option)* | – | – | Si `signer != issuer_account.authority`, debe existir, `is_active && can_issue`, `operator == signer`, `issuer == issuer_account.authority`. Si firma `authority`, pasar Program ID v2. |
| 5 | `system_program` | – | – | `11111111111111111111111111111111` |

*Validaciones extra:* `doc_hash != [0u8; 32]` (`NullDocHash`), `1 <= encrypted_uri.len() <= 128` (`UriTooLong`), `expires_at == 0 || expires_at > now` (`InvalidExpiration`).

#### 10) `revoke_credential()`
- **Discriminador:** `[38, 123, 95, 95, 223, 158, 169, 87]`

| # | Cuenta | Signer | Writable | Restricciones |
|---|---|---|---|---|
| 0 | `credential` | – | ✔ | seeds `[b"credential", credential.doc_hash.as_ref()]`, `credential.status == Active` |
| 1 | `issuer_account` | – | – | seeds `[b"issuer", credential.issuer.as_ref()]` |
| 2 | `config` | – | – | seeds `[b"config"]`, `!config.paused` |
| 3 | `signer` | ✔ | – | `credential.issuer` u operador válido con `can_revoke` |
| 4 | `operator_account` *(Option)* | – | – | Obligatorio si `signer != credential.issuer` (`is_active && can_revoke`); si firma `authority`, pasar Program ID v2. |

#### 11) `renew_credential(new_expires_at: i64)`
- **Discriminador:** `[181, 54, 171, 106, 20, 185, 136, 131]`

| # | Cuenta | Signer | Writable | Restricciones |
|---|---|---|---|---|
| 0 | `credential` | – | ✔ | seeds `[b"credential", credential.doc_hash.as_ref()]`, `credential.status == Active` *(no revocada)* |
| 1 | `issuer_account` | – | – | seeds `[b"issuer", credential.issuer.as_ref()]`, `issuer_account.is_active` |
| 2 | `config` | – | – | seeds `[b"config"]`, `!config.paused` |
| 3 | `signer` | ✔ | – | `credential.issuer` u operador válido con `can_issue` |
| 4 | `operator_account` *(Option)* | – | – | Obligatorio si `signer != credential.issuer`; si firma `authority`, pasar Program ID v2. |

*Validación:* `new_expires_at == 0 || new_expires_at > Clock::get()?.unix_timestamp` (`InvalidExpiration`).

---

### 1.6 Eventos (`event:<EventName>`)

| Evento | Campos principales | Discriminador |
|---|---|---|
| `ConfigInitialized` | `admin, domain_verifier` | `[181, 49, 200, 156, 19, 167, 178, 91]` |
| `IssuerRegistered` | `authority, category, domain` | `[98, 108, 156, 224, 9, 0, 195, 21]` |
| `IssuerVerified` | `authority, domain, verification_tier, verified_at` | `[107, 217, 29, 220, 224, 88, 99, 234]` |
| `OperatorUpdated` | `issuer, operator, can_issue, can_revoke, is_active` | `[28, 104, 226, 145, 253, 229, 17, 245]` |
| `CredentialIssued` | `doc_hash, issuer, issued_by, credential_type, issued_at, expires_at` | `[194, 216, 28, 159, 89, 29, 72, 177]` |
| `CredentialRevoked` | `doc_hash, issuer, revoked_by, revoked_at` | `[127, 131, 241, 234, 50, 139, 145, 204]` |
| `CredentialRenewed` | `doc_hash, issuer, renewed_by, new_expires_at` | `[73, 139, 15, 16, 82, 181, 69, 191]` |

---

### 1.7 Códigos de Error (`#[error_code] VaultError`, 6000+)

Se mantiene el orden exacto de `v1` para `6000`–`6004` y se agregan al final:

| Código | Nombre | Causa |
|---|---|---|
| `6000` | `IssuerInactive` | Emisor inactivo o suspendido |
| `6001` | `AlreadyRevoked` | Credencial ya revocada (también bloquea `renew_credential`) |
| `6002` | `UriTooLong` | `encrypted_uri` vacío o `> 128` bytes |
| `6003` | `NameTooLong` | `name` vacío o `> 64` bytes |
| `6004` | `Unauthorized` | Firmante sin permisos sobre emisor/credencial/config |
| `6005` | `ProgramPaused` | `RootConfig.paused == true` |
| `6006` | `NullDocHash` | `doc_hash == [0u8; 32]` |
| `6007` | `DomainTooLong` | `domain.len() > 64` o formato inválido |
| `6008` | `InvalidExpiration` | `expires_at != 0 && expires_at <= now` (o negativo) |
| `6009` | `OperatorNotAuthorized` | `OperatorAccount` inactivo, de otro emisor o sin permiso `can_issue`/`can_revoke` |
| `6010` | `InvalidVerificationTier` | `verify_issuer` recibió `SelfClaimed` o firmante incorrecto para el tier |

---

## 2. Especificación `/.well-known/gov-vault.json` y APIs v2

### 2.1 Archivo DNS Institucional (`https://<domain>/.well-known/gov-vault.json`)
Formato JSON UTF-8 servido directamente con HTTP `200`, `Content-Type: application/json`, sin redirecciones a HTTP ni a IPs privadas:

```json
{
  "version": "1",
  "institution_name": "Universidad Ejemplo - Facultad de Ingenieria",
  "domain": "universidad-ejemplo.edu.bo",
  "authorized_wallets": [
    "J1yL8oK4gejBQquTzmLDr1htsoW7dFnqn6eFhDB2x5hV"
  ]
}
```

### 2.2 Rol de `public.issuers` en `v2` (Fuente de Confianza On-Chain)
- En `v1`, `issuers.is_verified` en Supabase decidía `"EMISOR NO VERIFICADO"`.
- **En `v2`, la autoridad de confianza es on-chain (`IssuerAccount.verification_tier` y `IssuerAccount.is_active`):**
  - `DomainVerified (1)` o `FederatedRoot (2)` + `is_active == true` ⇒ veredicto **`VÁLIDO`** (o `EXPIRADO`/`REVOCADO`) con su insignia.
  - `SelfClaimed (0)` ⇒ **`EMISOR NO VERIFICADO`** en `/verificar` y `/boveda` (nunca insignia verde).
- La tabla `public.issuers` queda como **directorio de nombres y caché de metadatos** para `GET /api/issuers` (sincronizada automáticamente cuando `verify-domain` aprueba un dominio). `POST /api/credentials/upload` valida emisor/operador activo contra la cadena (o caché sincronizada), no por activación manual en BD.

### 2.3 Formato Canónico de Firma SIWS (`H-6`) y Sin Doble Firma en Revocación (`H-11`)

1. **Mensaje exacto firmado por la wallet (`H-6`):**
   `POST /api/auth/challenge` devuelve `{ nonce, expires_at, message }` (TTL 60 s). El cliente **no reconstruye** ni firma bytes binarios crudos de un challenge: firma directamente los bytes UTF-8 del campo `message` recibido (`signMessage(new TextEncoder().encode(message))`), generado determinísticamente por el servidor siguiendo la convención de `v1`:
   ```text
   gov-credential-vault:auth
   purpose:<siws|webauthn|dns>
   wallet:<wallet_address>
   nonce:<nonce_64_hex>
   expires_at:<unix_seconds>
   doc_hash_hex:<doc_hash_hex|none>
   ```
   El servidor verifica la firma Ed25519 contra `TextEncoder().encode(stored_message)`, comprueba `used_at IS NULL && now <= expires_at` y marca `used_at = now`.

2. **Una sola firma de wallet al revocar o renovar (`H-11`):**
   `POST /api/issuance-logs` **no pide un segundo popup de firma SIWS** tras firmar la transacción en Solana. Autentica exigiendo `{ doc_hash_hex, wallet_address, action: "revoke" | "renew", tx_signature, webauthn_token }`, donde el servidor valida:
   - Que `webauthn_token` sea válido, no usado y ligado a `(wallet_address, doc_hash_hex, action)`.
   - Que `tx_signature` corresponda a una transacción confirmada en Devnet sobre `PROGRAM_ID_V2` firmada por `wallet_address` sobre la PDA `credential`.

### 2.4 API Routes (`web/src/app/api/**`) — Payloads, TTL y Códigos HTTP

| Ruta | Request | Response éxito | TTL / Reglas de seguridad | Códigos de error |
|---|---|---|---|---|
| `POST /api/auth/challenge` | `{ wallet_address, purpose: "siws" \| "webauthn" \| "dns", doc_hash_hex? }` | `201 { nonce, expires_at, message }` | `nonce` aleatorio de 32 bytes; **TTL 60 s**, un solo uso (`used_at`); devuelve el `message` UTF-8 exacto a firmar (`H-6`) | `400`, `429` |
| `GET /api/webauthn/passkeys` *(Must — H-9)* | Query: `?wallet_address=<pubkey>` | `200 { has_passkey, count }` | Público sin firma para saber si mostrar *"Primero registra tu dispositivo"* sin exponer etiquetas (`device_label`), `credential_id` ni `public_key` | `400` |
| `POST /api/webauthn/passkeys` *(Should — H-9)* | `{ wallet_address, nonce, signature }` | `200 { has_passkey, passkeys: [{ id, device_label, created_at }] }` | Solo cuando `/panel` requiere mostrar etiquetas o gestionar dispositivos; exige SIWS válido | `400`, `401`, `410` |
| `POST /api/webauthn/register/options` | `{ wallet_address, nonce, signature }` | `200 { options }` | Exige SIWS válido (emisor/operador activo) | `400`, `401`, `403`, `410` (nonce expirado) |
| `POST /api/webauthn/register/verify` | `{ wallet_address, nonce, device_label, response }` | `201 { credential_id, device_label, created_at }` | Guarda solo `credential_id`, `public_key`, `counter` (0 PII); permite **múltiples passkeys por operador** (`B1.6`) | `400`, `401`, `409` (cred_id duplicado), `410` |
| `POST /api/webauthn/authenticate/options` | `{ wallet_address, doc_hash_hex, action: "issue" \| "revoke" \| "renew" }` | `200 { options, nonce, expires_at }` | Reto ligado a `wallet_address + doc_hash_hex`, **TTL 60 s** | `400`, `404` (sin passkey), `429` |
| `POST /api/webauthn/authenticate/verify` | `{ wallet_address, doc_hash_hex, action, response }` | `200 { token, expires_at }` | Token efímero de un solo uso (**TTL 60 s**); el servidor calcula y guarda `webauthn_assertion_hash` sin exponerlo como PII | `400`, `401`, `409` (ya usado), `410` (expirado) |
| `POST /api/issuers/verify-domain` | `{ wallet_address, domain, nonce, signature }` | `200 { status: "verified", tier: "DomainVerified", verified_at, domain, tx_signature }` | SIWS válido + FQDN estricto + **anti-SSRF** (`lookup` rechaza loopback/RFC1918/link-local/IPv6 privadas, solo HTTPS, `redirect: "error"`, `AbortSignal.timeout(5000)`) + firma on-chain con `domain_verifier` y sincroniza `issuers` | `400`, `401`, `422`, `409`, `410`, `502`/`503` |
| `GET /api/issuers/verify-domain` *(Should — opcional)* | Query: `?wallet_address=<pubkey>` | `200 { status: "NONE" \| "PENDING" \| "VERIFIED" \| "REJECTED" \| "FAILED", domain?, tx_signature?, verified_at? }` | Consulta el último estado en `domain_verifications` para mostrar *"Verificando dominio…"* en `/panel` (si no se implementa, se lee directo `IssuerAccount` on-chain) | `400` |
| `POST /api/credentials/upload` | `multipart/form-data`: `file` (`.enc`), `doc_hash_hex`, `wallet_address`, `nonce`, `signature`, `webauthn_token` | `201 { encrypted_uri }` | Check `Content-Length` previo a `arrayBuffer()` (`<= 4 MiB`); **exige SIWS + `webauthn_token` válido de un solo uso (C-3)** y registra `webauthn_assertion_hash` en `issuance_audit_logs` | `400`, `401`, `403`, `409` (token/nonce reusado), `410` (expirado), `413` (>4 MiB) |
| `POST /api/issuance-logs` *(Should — B3, H-11)* | `{ doc_hash_hex, wallet_address, action: "revoke" \| "renew", tx_signature, webauthn_token }` | `201 { id }` | Auditoría interna de revocación/renovación; valida `webauthn_token` + confirmación de `tx_signature` on-chain (**sin segunda firma de mensaje**) | `400`, `401`, `403`, `409`, `410` |
| `POST /api/verification-logs` | `{ doc_hash_hex, credential_type, verification_result: "VALID" \| "TAMPERED" \| "REVOKED" \| "EXPIRED" }` | `201` | Auditoría pública de `/verificar` (sin `webauthn_assertion_hash`); revalida consenso contra Solana y limita frecuencia por IP (`429`) | `400`, `409`, `422`, `429`, `503` |
| `GET /api/actions/verify/[doc_hash_hex]` *(Could — D3b)* | – | `200` JSON Solana Action / Blink | Cabeceras CORS de Solana Actions; sin exponer PII | `400`, `404` |

---

## 3. Esquema SQL v2 (Borrador `supabase/migrations/002_v2_security_and_passkeys.sql`)

```sql
-- 1. Passkeys FIDO2 por operador (Zero-PII: sin vectores biométricos)
create table if not exists public.operator_passkeys (
  id uuid primary key default gen_random_uuid(),
  wallet_address text not null check (wallet_address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  credential_id text unique not null,
  public_key bytea not null,
  counter bigint not null default 0 check (counter >= 0),
  device_label text not null check (char_length(device_label) between 1 and 64),
  created_at timestamptz not null default now()
);

create index if not exists idx_operator_passkeys_wallet
  on public.operator_passkeys (wallet_address);

alter table public.operator_passkeys enable row level security;
-- Sin políticas públicas de lectura/escritura: acceso exclusivo vía Service Role en API Routes.

-- 2. Retos efímeros anti-replay (SIWS, WebAuthn, DNS)
create table if not exists public.auth_challenges (
  nonce text primary key check (nonce ~ '^[0-9a-f]{64}$'),
  wallet_address text not null check (wallet_address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  purpose text not null check (purpose in ('siws', 'webauthn', 'webauthn_token', 'dns')),
  doc_hash_hex text null check (doc_hash_hex is null or doc_hash_hex ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  used_at timestamptz null,
  created_at timestamptz not null default now()
);

alter table public.auth_challenges enable row level security;

-- 3. Auditoría de verificaciones DNS por dominio institucional
create table if not exists public.domain_verifications (
  id uuid primary key default gen_random_uuid(),
  issuer_wallet text not null check (issuer_wallet ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  domain text not null check (char_length(domain) between 3 and 64),
  checked_url text not null,
  status text not null check (status in ('PENDING', 'VERIFIED', 'REJECTED', 'FAILED')),
  tx_signature text null,
  verified_at timestamptz not null default now()
);

alter table public.domain_verifications enable row level security;

drop policy if exists "domain_verifications_public_read" on public.domain_verifications;
create policy "domain_verifications_public_read"
  on public.domain_verifications
  for select
  to anon, authenticated
  using (status = 'VERIFIED');

-- 4. Auditoría interna de emisión / revocación / renovación con evidencia FIDO2 (B3, sin PII)
-- Separada de public.verification_logs para no mezclar verificaciones públicas con acciones de operadores.
create table if not exists public.issuance_audit_logs (
  id uuid primary key default gen_random_uuid(),
  doc_hash_hex text not null check (doc_hash_hex ~ '^[0-9a-f]{64}$'),
  issuer_wallet text not null check (issuer_wallet ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  operator_wallet text not null check (operator_wallet ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  action text not null check (action in ('issue', 'revoke', 'renew')),
  webauthn_assertion_hash text not null check (webauthn_assertion_hash ~ '^[0-9a-f]{64}$'),
  tx_signature text null,
  created_at timestamptz not null default now()
);

create index if not exists idx_issuance_audit_logs_doc_hash
  on public.issuance_audit_logs (doc_hash_hex);

alter table public.issuance_audit_logs enable row level security;
-- Sin políticas públicas: acceso exclusivo vía Service Role en API Routes autenticadas.

-- 5. Extensión de issuers (caché directorio) y verification_logs (+ EXPIRED, sin webauthn_assertion_hash)
alter table public.issuers
  add column if not exists domain text null check (domain is null or char_length(domain) <= 64),
  add column if not exists verification_tier text not null default 'SelfClaimed'
    check (verification_tier in ('SelfClaimed', 'DomainVerified', 'FederatedRoot'));

alter table public.verification_logs
  drop constraint if exists verification_logs_verification_result_check;

alter table public.verification_logs
  add constraint verification_logs_verification_result_check
    check (verification_result in ('VALID', 'TAMPERED', 'REVOKED', 'EXPIRED'));
```
