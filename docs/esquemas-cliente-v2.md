# Esquemas del cliente v2 (M1.2)

> Tipos TypeScript y esquemas Zod del cliente para v2, **como documentación**. El código se escribe desde el 22 de enero de 2027 (ver [`plan-marcelo-v2.md`](plan-marcelo-v2.md)); estos bloques están pensados para copiarse a `web/src/` ese día.
>
> **Estado: borrador.** Fernando todavía no publicó `docs/contrato-onchain-v2.md`. Los layouts de las cuentas salen del [plan maestro](plan-maestro-v2-sprints.md) (§2.1) y los payloads de API, de su [plan técnico](plan-v2-seguridad-y-cuentas.md) y del plan maestro (§2.2–2.3). Todo lo marcado con ⚠️ es una suposición que hay que confirmar contra el contrato v2 antes de cerrar M1.2.

## Cómo leer este documento

1. [Cuentas on-chain](#1-cuentas-on-chain): enums, layouts Borsh con offsets y tamaños, y tipos TS.
2. [Estado efectivo y veredicto](#2-estado-efectivo-y-veredicto): cómo el cliente decide VÁLIDO / EXPIRADO / REVOCADO / EMISOR NO VERIFICADO.
3. [Payloads de API](#3-payloads-de-api): esquemas Zod con TTL y códigos de error.
4. [Mapeo campo por campo y huecos](#4-mapeo-con-el-contrato-v2-y-huecos): lo que falta cerrar con Fernando.

Convenciones heredadas de v1: JSON de la API en `snake_case`, enums con el índice Borsh (u8) en Rust, hashes en hex minúsculo de 64 caracteres, tiempos de cuentas en segundos Unix como `bigint`, validación con Zod 4 e `import "../zodConfig"` antes de crear esquemas.

---

## 1. Cuentas on-chain

### 1.1 Enums

| Enum | 0 | 1 | 2 | Cambio |
|---|---|---|---|---|
| `InstitutionCategory` | `MinEdu` | `University` | `Segip` | sin cambios |
| `CredentialType` | `AcademicDegree` | `BaccalaureateDiploma` | `SegipCertificate` (3: `PropertyTitle`) | sin cambios |
| `CredentialStatus` | `Active` | `Revoked` | — | sin cambios ⚠️ |
| **`VerificationTier`** | `SelfClaimed` | `DomainVerified` | `FederatedRoot` | **nuevo** |

⚠️ **`EXPIRADO` no es un valor de `CredentialStatus`.** Ni el plan maestro ni el de Fernando lo agregan al enum: solo añaden `expires_at`. El cliente lo **deriva** (sección 2). Si Fernando decide guardar el estado on-chain, cambia el layout.

### 1.2 Layouts Borsh (offsets calculados)

Los offsets suponen que los campos van **en el orden de las tablas del plan maestro** ⚠️, con `String` como `u32 LE` de largo + bytes UTF-8 y `bool` de 1 byte.

#### `RootConfig` — seeds `["config"]` — 74 bytes

| Offset | Campo | Tipo | Bytes |
|---|---|---|---|
| 0 | discriminator | `[u8; 8]` | 8 |
| 8 | `admin` | `Pubkey` | 32 |
| 40 | `domain_verifier` | `Pubkey` | 32 |
| 72 | `paused` | `bool` | 1 |
| 73 | `bump` | `u8` | 1 |

#### `IssuerAccount` v2 — seeds `["issuer", authority]` — 188 bytes (v1: 111)

| Offset | Campo | Tipo | Bytes |
|---|---|---|---|
| 0 | discriminator | `[u8; 8]` | 8 |
| 8 | `authority` | `Pubkey` | 32 |
| 40 | `category` | `InstitutionCategory` | 1 |
| 41 | `name` | `String` (máx 64) | 4 + 64 |
| 109 | **`domain`** | `String` (máx 64) | 4 + 64 |
| 177 | **`verification_tier`** | `VerificationTier` | 1 |
| 178 | `is_active` | `bool` | 1 |
| 179 | **`verified_at`** | `i64` | 8 |
| 187 | `bump` | `u8` | 1 |

Con `name` y `domain` ocupando su máximo. Los offsets de `domain` en adelante cambian si Fernando pone los campos nuevos en otro orden. Para leer un `IssuerAccount` el cliente decodifica con los largos reales de las cadenas, no con estos offsets fijos.

#### `OperatorAccount` — seeds `["operator", issuer_pda, operator]` — 76 bytes (*Should*)

| Offset | Campo | Tipo | Bytes |
|---|---|---|---|
| 0 | discriminator | `[u8; 8]` | 8 |
| 8 | `issuer` | `Pubkey` | 32 |
| 40 | `operator` | `Pubkey` | 32 |
| 72 | `can_issue` | `bool` | 1 |
| 73 | `can_revoke` | `bool` | 1 |
| 74 | `is_active` | `bool` | 1 |
| 75 | `bump` | `u8` | 1 |

#### `CredentialAccount` v2 — seeds `["credential", doc_hash]` — 263 bytes (v1: 223)

| Offset | Campo | Tipo | Bytes |
|---|---|---|---|
| 0 | discriminator | `[u8; 8]` | 8 |
| 8 | `doc_hash` | `[u8; 32]` | 32 |
| **40** | `issuer` | `Pubkey` | 32 |
| 72 | **`issued_by`** | `Pubkey` | 32 |
| 104 | `credential_type` | `CredentialType` | 1 |
| 105 | `encrypted_uri` | `String` (máx 128) | 4 + 128 |
| 237 | `status` | `CredentialStatus` | 1 |
| 238 | `issued_at` | `i64` | 8 |
| 246 | **`expires_at`** | `i64` (0 = sin vencimiento) | 8 |
| 254 | `revoked_at` | `i64` (0 si activa) | 8 |
| 262 | `bump` | `u8` | 1 |

`issuer` se mantiene en el **offset 40**, así que el filtro `memcmp` del panel no cambia. Cambian el `dataSize` (hoy `CREDENTIAL_ACCOUNT_SIZE = 223n` en `rpc.ts`) y el offset de todo lo que va después de `issuer`.

⚠️ `issued_by` es la wallet del operador que firmó. Con un solo operador es igual a `issuer`. El plan no dice si `issuer` pasa a ser la PDA del emisor o sigue siendo la wallet `authority`; este documento supone que **sigue siendo la wallet** (confirmado en v1).

### 1.3 Discriminadores

Se calculan como `sha256("account:<Nombre>")[..8]` y `sha256("global:<instrucción>")[..8]`. Los de las cuentas y las instrucciones de v1 **no cambian** si Fernando conserva los nombres.

| Elemento | Discriminador | Estado |
|---|---|---|
| `account:IssuerAccount` | `[126, 234, 14, 239, 71, 204, 88, 61]` | igual que v1 |
| `account:CredentialAccount` | `[163, 33, 82, 244, 191, 35, 220, 78]` | igual que v1 |
| `account:RootConfig` | `[42, 216, 8, 82, 19, 209, 223, 246]` | nuevo ⚠️ nombre |
| `account:OperatorAccount` | `[65, 8, 134, 32, 87, 254, 91, 212]` | nuevo ⚠️ nombre |
| `global:issue_credential` | `[255, 193, 171, 224, 68, 171, 194, 87]` | igual que v1 |
| `global:revoke_credential` | `[38, 123, 95, 95, 223, 158, 169, 87]` | igual que v1 |
| `global:verify_issuer` | `[175, 158, 45, 6, 185, 85, 67, 61]` | nuevo ⚠️ nombre |
| `global:renew_credential` | `[181, 54, 171, 106, 20, 185, 136, 131]` | nuevo ⚠️ nombre |

Las instrucciones de `RootConfig` (inicializar, pausar) y las de operadores no están nombradas en los planes: faltan. Si Fernando agrega argumentos a `issue_credential` (p. ej. `expires_at`), el discriminador no cambia pero sí el cuerpo de la instrucción.

### 1.4 Tipos TypeScript

```ts
import type { Address } from "@solana/kit";
import { CredentialStatus, type CredentialType, type InstitutionCategory } from "@/types/credential";

export enum VerificationTier {
  SelfClaimed = 0,
  DomainVerified = 1,
  FederatedRoot = 2,
}

export interface RootConfig {
  admin: Address;
  domainVerifier: Address;
  paused: boolean;
  bump: number;
}

export interface IssuerAccountV2 {
  authority: Address;
  category: InstitutionCategory;
  name: string;
  /** FQDN declarado por el emisor, p. ej. `universidad-ejemplo.edu.bo`. Vacío si no declaró uno. */
  domain: string;
  verificationTier: VerificationTier;
  isActive: boolean;
  /** Segundos Unix; 0n mientras sea `SelfClaimed`. */
  verifiedAt: bigint;
  bump: number;
}

export interface OperatorAccount {
  issuer: Address;
  operator: Address;
  canIssue: boolean;
  canRevoke: boolean;
  isActive: boolean;
  bump: number;
}

export interface CredentialAccountV2 {
  /** SHA-256 del PDF original (32 bytes). */
  docHash: Uint8Array;
  /** Wallet `authority` de la institución emisora (offset 40). */
  issuer: Address;
  /** Wallet del operador que firmó la emisión. */
  issuedBy: Address;
  credentialType: CredentialType;
  encryptedUri: string;
  status: CredentialStatus;
  issuedAt: bigint;
  /** Segundos Unix; 0n = sin vencimiento. */
  expiresAt: bigint;
  /** Segundos Unix; 0n si no fue revocada. */
  revokedAt: bigint;
  bump: number;
}

export const MAX_ISSUER_DOMAIN_LEN = 64;
```

---

## 2. Estado efectivo y veredicto

El cliente no lee "EXPIRADO" de la cadena: lo calcula con `expires_at` y la hora del cluster.

```ts
export type EffectiveStatus = "ACTIVE" | "EXPIRED" | "REVOKED";

/**
 * `nowSeconds` debe salir del reloj de Solana (hora del bloque), no de `Date.now()`:
 * un navegador con la fecha mal puesta daría un veredicto falso.
 * Regla del plan maestro: vencida cuando `expires_at` es menor que el reloj; en el instante exacto sigue vigente.
 */
export function effectiveStatus(
  credential: Pick<CredentialAccountV2, "status" | "expiresAt">,
  nowSeconds: bigint,
): EffectiveStatus {
  if (credential.status === CredentialStatus.Revoked) return "REVOKED";
  if (credential.expiresAt !== 0n && credential.expiresAt < nowSeconds) return "EXPIRED";
  return "ACTIVE";
}

export type TrustBadge = "DOMAIN_VERIFIED" | "FEDERATED" | "UNVERIFIED";

export function trustBadge(tier: VerificationTier): TrustBadge {
  switch (tier) {
    case VerificationTier.DomainVerified:
      return "DOMAIN_VERIFIED";
    case VerificationTier.FederatedRoot:
      return "FEDERATED";
    default:
      return "UNVERIFIED";
  }
}
```

### 2.1 Veredicto del verificador

Se extiende el `VerificationOutcome` de `verify.ts`. En v1 el orden de decisión es: huella inexistente → emisor no verificado → revocada → válida. En v2 se agregan **EXPIRADO** y **EMISOR SUSPENDIDO** (H-10, cerrado por Fernando). Orden final: `EMISOR NO VERIFICADO > REVOCADO > EXPIRADO > EMISOR SUSPENDIDO > VÁLIDO`.

| Orden | Condición | Veredicto (`status`) | Insignia |
|---|---|---|---|
| 1 | No existe `CredentialAccount` | `TAMPERED` | — |
| 2 | `verification_tier = SelfClaimed` (o no se pudo leer el emisor) | `UNVERIFIED_ISSUER` | — |
| 3 | `status = Revoked` | `REVOKED` | según el tier |
| 4 | `expires_at ≠ 0` y `< ahora` | `EXPIRED` | según el tier |
| 5 | tier verificado pero `is_active = false` | `SUSPENDED_ISSUER` | según el tier |
| 6 | resto | `VALID` | según el tier |

```ts
export type VerificationResultV2 = "VALID" | "TAMPERED" | "REVOKED" | "EXPIRED";

/** Detalle que suma v2 a `CredentialDetails` (ver `verify.ts`). */
export interface CredentialDetailsV2 {
  issuerDomain: string;
  trust: Exclude<TrustBadge, "UNVERIFIED">;
  /** Segundos Unix; 0n = sin vencimiento. */
  expiresAt: bigint;
}
```

En v1 la señal de "emisor verificado" viene de `issuers.is_verified` en Supabase. En v2 es el `verification_tier` **on-chain** (cerrado, H-4): `tier != SelfClaimed`. `is_active = false` con tier verificado da `SUSPENDED_ISSUER`, distinto de `UNVERIFIED_ISSUER`. Supabase queda como directorio de nombres.

---

## 3. Payloads de API

Todos en `snake_case` y bajo `web/src/app/api/**`. **Nunca** reciben el PDF en claro ni la llave AES. Los TTL y códigos salen de los planes; los nombres de campo son propuesta ⚠️.

```ts
import "@/lib/zodConfig";
import { z } from "zod";
import { docHashHexSchema, walletAddressSchema } from "@/lib/api/schemas";

/** Firma base58 Ed25519 (64 bytes → 86–88 caracteres). */
const base58SignatureSchema = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{64,90}$/, "signature inválida");

/** Reto de un solo uso: 32 bytes en hex minúscula (64 caracteres). */
export const nonceSchema = z.string().regex(/^[0-9a-f]{64}$/, "nonce inválido");

export const challengePurposeSchema = z.enum(["siws", "webauthn", "dns"]);
export const gatedActionSchema = z.enum(["issue", "revoke", "renew"]);
export type GatedAction = z.infer<typeof gatedActionSchema>;

/** TTL del `nonce` y del token de confirmación biométrica, en segundos. */
export const CHALLENGE_TTL_SECONDS = 60;
```

### 3.1 `POST /api/auth/challenge`

Entrega un reto de un solo uso (TTL 60 s). Lo piden SIWS, WebAuthn y la verificación de dominio.

```ts
export const challengeRequestSchema = z.object({
  wallet_address: walletAddressSchema,
  purpose: challengePurposeSchema,
  /** Solo cuando el reto queda atado a un documento. */
  doc_hash_hex: docHashHexSchema.optional(),
});

export const challengeResponseSchema = z.object({
  nonce: nonceSchema,
  /** Segundos Unix en que vence. */
  expires_at: z.number().int().positive(),
  /** Texto exacto que la wallet debe firmar (SIWS). El cliente no lo reconstruye. */
  message: z.string().min(1),
});
```

**Qué firma la wallet (cerrado, H-6).** La wallet firma los bytes UTF-8 exactos de `message`: `signMessage(new TextEncoder().encode(message))`. No se firma `challenge_b64u` ni se rearma el texto en el cliente. El servidor lo genera con este formato (el mismo de v1):

```text
gov-credential-vault:auth
purpose:<siws|webauthn|dns>
wallet:<wallet_address>
nonce:<64 hex>
expires_at:<segundos Unix>
doc_hash_hex:<64 hex o "none">
```

La firma viaja en base58 en el campo `signature`. Consecuencia para el cliente: `buildUploadAuthMessage` y `createUploadAuth` de v1 (`lib/api/uploadAuth.ts`) dejan de armar el texto; pasan a pedir el reto y firmar lo que reciben.

| Código | Cuándo |
|---|---|
| `201` | Reto creado |
| `400` | Wallet o propósito inválidos |
| `429` | Demasiados retos por IP o wallet (C2) |

### 3.2 `POST /api/webauthn/register/*` (B1)

```ts
/** Credencial WebAuthn serializada por `@simplewebauthn/browser`; el servidor la valida a fondo. */
const webauthnResponseSchema = z.object({
  id: z.string().min(1),
  rawId: z.string().min(1),
  type: z.literal("public-key"),
  response: z.record(z.string(), z.unknown()),
});

export const deviceLabelSchema = z
  .string()
  .trim()
  .min(1, "Ponle un nombre al dispositivo")
  .max(40);

/** `register/options`: pide las opciones de creación. */
export const registerOptionsRequestSchema = z.object({
  wallet_address: walletAddressSchema,
  nonce: nonceSchema,
  signature: base58SignatureSchema,
});

/** `register/verify`: entrega la credencial creada por el dispositivo. */
export const registerVerifyRequestSchema = z.object({
  wallet_address: walletAddressSchema,
  nonce: nonceSchema,
  device_label: deviceLabelSchema,
  response: webauthnResponseSchema,
});

export const registerVerifyResponseSchema = z.object({
  credential_id: z.string().min(1),
  device_label: deviceLabelSchema,
  created_at: z.number().int().positive(),
});
```

El servidor guarda solo `credential_id`, `public_key`, `counter` y la etiqueta en `operator_passkeys`. El cliente nunca ve la llave pública ni el contador.

| Código | Cuándo |
|---|---|
| `201` | Passkey registrada |
| `400` | Payload inválido |
| `401` | Firma de la wallet inválida |
| `409` | `credential_id` ya registrado |
| `410` | Reto vencido o ya usado |

### 3.3 `POST /api/webauthn/authenticate/*` (B2)

```ts
export const authenticateOptionsRequestSchema = z.object({
  wallet_address: walletAddressSchema,
  doc_hash_hex: docHashHexSchema,
  action: gatedActionSchema,
});

/** `authenticate/options`: opciones para el dispositivo y el reto atado a `wallet + doc_hash + acción`. */
export const authenticateOptionsResponseSchema = z.object({
  options: z.record(z.string(), z.unknown()),
  nonce: nonceSchema,
  expires_at: z.number().int().positive(),
});

export const authenticateVerifyRequestSchema = authenticateOptionsRequestSchema.extend({
  response: webauthnResponseSchema,
});

/** Token efímero de un solo uso, atado a un `doc_hash` y a una acción. */
export const gateTokenResponseSchema = z.object({
  token: z.string().min(32),
  /** Segundos Unix en que vence (TTL 60 s). */
  expires_at: z.number().int().positive(),
});
```

| Código | Cuándo |
|---|---|
| `200` | Aserción válida; devuelve el token |
| `400` | Payload inválido |
| `401` | Aserción inválida |
| `404` | La wallet no tiene Passkeys |
| `410` | Reto vencido o ya usado |

### 3.4 `POST /api/issuers/verify-domain` (A3)

```ts
/** FQDN estricto: minúsculas, sin esquema, sin puerto, sin ruta. La validación fuerte (anti-SSRF) es del servidor. */
export const domainSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(64)
  .regex(/^(?=.{1,64}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/, "Dominio inválido");

export const verifyDomainRequestSchema = z.object({
  wallet_address: walletAddressSchema,
  domain: domainSchema,
  nonce: nonceSchema,
  signature: base58SignatureSchema,
});

export const verifyDomainResponseSchema = z.object({
  status: z.literal("verified"),
  tier: z.literal("DomainVerified"),
  verified_at: z.number().int().positive(),
  domain: domainSchema,
  /** Transacción `verify_issuer` firmada por `domain_verifier`. */
  tx_signature: z.string().min(1),
});

/** `GET /api/issuers/verify-domain?wallet_address=…` (Should). Si no se implementa, se lee el tier on-chain. */
export const verifyDomainStatusSchema = z.object({
  status: z.enum(["NONE", "PENDING", "VERIFIED", "REJECTED", "FAILED"]),
  domain: domainSchema.optional(),
  tx_signature: z.string().optional(),
  verified_at: z.number().int().positive().optional(),
});
```

| Código | Cuándo | Mensaje al usuario |
|---|---|---|
| `200` | Dominio verificado | — |
| `400` | Dominio inválido | "Revisa el dominio." |
| `401` | Firma inválida o reto vencido | "Vuelve a firmar con tu wallet." |
| `422` | No se pudo comprobar el dominio (archivo ausente, dominio privado, redirección, tiempo agotado) | "No pudimos comprobar tu dominio. Revisa que el archivo esté publicado en tu sitio." |
| `429` | Demasiados intentos | "Espera un momento e inténtalo de nuevo." |

El cliente muestra **el mismo mensaje** para todos los `422` (escenario A5.8): no expone el motivo.

### 3.5 `POST /api/credentials/upload` (C1)

El upload de v1 ya exige `wallet`, `issued_at` y `signature` (ventana de 5 min), y valida `Content-Length` antes de leer el cuerpo. En v2:

```ts
export const uploadAuthV2Schema = z.object({
  wallet_address: walletAddressSchema,
  /** Reto de servidor de un solo uso (reemplaza a `issued_at`). */
  nonce: nonceSchema,
  signature: base58SignatureSchema,
  /** Token de la confirmación biométrica de 3.3, atado a este `doc_hash` y a la acción `issue`. */
  webauthn_token: z.string().min(32),
});
```

Los campos `file` y `doc_hash_hex` no cambian. ⚠️ Que el upload exija **ambas** autenticaciones es la decisión C-3 del plan; si Fernando elige "o", `webauthn_token` pasa a ser opcional.

| Código | Cuándo |
|---|---|
| `201` | Subido (`{ "encrypted_uri": "credentials/<doc_hash_hex>.enc" }`, sin cambios) |
| `400` | Payload o `.enc` inválido |
| `401` | Firma o token inválidos |
| `403` | Wallet sin permiso para emitir |
| `409` | Ya existe un archivo para ese `doc_hash` |
| `410` | Reto o token vencidos o ya usados |
| `413` | `.enc` mayor a 4 MiB |

### 3.6 `POST /api/verification-logs`

```ts
/** v1 acepta VALID | TAMPERED | REVOKED. v2 agrega EXPIRED. */
export const verificationResultV2Schema = z.enum(["VALID", "TAMPERED", "REVOKED", "EXPIRED"]);
```

El servidor recalcula el veredicto contra la cadena (como hoy), así que el cliente no puede falsearlo. ⚠️ Agregar `EXPIRED` exige que el `CHECK` de la tabla `verification_logs` también lo admita (SQL v2 de Fernando). `UNVERIFIED_ISSUER` sigue sin registrarse.

El hash de la aserción WebAuthn (`webauthn_assertion_hash` o `webauthn_challenge_hash`, decisión C-4) lo calcula y guarda **el servidor** al verificar la confirmación biométrica. No viaja en ningún payload del cliente.

### 3.7 Passkeys de una wallet (H-9, cerrado)

```ts
/** `GET /api/webauthn/passkeys?wallet_address=…`: público, sin firma. No expone etiquetas ni identificadores. */
export const passkeyCountResponseSchema = z.object({
  has_passkey: z.boolean(),
  count: z.number().int().nonnegative(),
});

/** `POST /api/webauthn/passkeys` (Should): exige SIWS válido; devuelve la lista para gestionar dispositivos. */
export const passkeyListRequestSchema = z.object({
  wallet_address: walletAddressSchema,
  nonce: nonceSchema,
  signature: base58SignatureSchema,
});

export const passkeyListResponseSchema = z.object({
  has_passkey: z.boolean(),
  passkeys: z.array(
    z.object({ id: z.string().min(1), device_label: deviceLabelSchema, created_at: z.number().int().positive() }),
  ),
});
```

Qué implica para las pantallas: la consulta pública alcanza para el bloqueo "Primero registra tu dispositivo" (B2.8) y para mostrar "2 dispositivos registrados". Ver los nombres de los dispositivos cuesta **una firma de la wallet**, así que en Seguridad del operador la lista queda detrás de un botón "Ver mis dispositivos".

### 3.8 `POST /api/issuance-logs` (H-11, cerrado)

Auditoría interna de revocar y renovar. **No pide segunda firma de mensaje**: el servidor valida el `webauthn_token` y comprueba on-chain la transacción.

```ts
export const issuanceLogRequestSchema = z.object({
  doc_hash_hex: docHashHexSchema,
  wallet_address: walletAddressSchema,
  action: z.enum(["revoke", "renew"]),
  /** Firma de la transacción ya confirmada en Devnet. */
  tx_signature: base58SignatureSchema,
  webauthn_token: z.string().min(32),
});
```

Orden en el cliente al revocar: confirmación con Passkey (token) → firma de la transacción en la wallet (único popup) → `POST /api/issuance-logs` con la `tx_signature`. Códigos: `201 { id }`, `400`, `401`, `403`, `409`, `410`.

### 3.9 `GET /api/issuers` y `GET /api/issuers/{wallet}`

```ts
export const issuerProfileV2Schema = z.object({
  wallet_address: walletAddressSchema,
  legal_name: z.string().min(1),
  institution_category: z.string().min(1),
  is_verified: z.boolean(),
  /** Nuevos en v2. */
  domain: domainSchema.nullable(),
  domain_verified: z.boolean(),
});
```

---

## 4. Mapeo con el contrato v2 y huecos

### 4.1 Lo que falta confirmar contra `contrato-onchain-v2.md`

| # | Tema | Suposición de este documento | Quién confirma |
|---|---|---|---|
| E-1 | Orden de campos de `IssuerAccount` y `CredentialAccount` | El de las tablas del plan maestro | Fernando |
| E-2 | `issuer` de la credencial sigue siendo la wallet `authority` | Sí (confirmado en v1) | Fernando |
| E-3 | `EXPIRADO` se deriva, no es un `CredentialStatus` | Derivado en el cliente | Fernando |
| E-4 | Regla de vencimiento en el límite | `expires_at < ahora` → vencida | Fernando (debe coincidir con `renew_credential`) |
| E-5 | Cómo expone el programa la hora del cluster | Hora del bloque vía RPC | Fernando |
| E-6 | Nombres de cuentas e instrucciones nuevas | `RootConfig`, `OperatorAccount`, `verify_issuer`, `renew_credential` | Fernando |
| E-7 | `Program ID` y `IDL` v2 | Nuevos (ADR-02) | Fernando, 22 ene |

### 4.2 Huecos del lado de la API (no están en ningún plan)

| # | Hueco | Por qué lo necesita el cliente |
|---|---|---|
| H-1 | Endpoint para **listar las Passkeys** de una wallet (`GET /api/webauthn/passkeys`) | Saber si mostrar "Primero registra tu dispositivo" (B2.8) y listar dispositivos (B1.6). Sin él, el cliente solo se entera al fallar. |
| H-2 | Endpoint para **consultar el estado de la verificación de dominio** | Mostrar "Verificando dominio…" y el resultado final en `/panel` (A5.7). El tier también se puede leer on-chain. |
| H-3 | Cómo se entrega `expires_at` al emitir | `issue_credential` necesita recibirlo; el formulario de `/emitir` necesita un campo "Vigencia" (permanente / fecha). |
| H-4 | Qué pasa con `issuers.is_verified` (Supabase) en v2 | Hoy decide `UNVERIFIED_ISSUER`. En v2 debería decidirlo el tier on-chain; falta definir si la tabla queda solo como directorio de nombres. |
| H-5 | Etiqueta de dispositivo y política de varias Passkeys | Propuestas de los wireframes. |

### 4.3 Checklist de cierre de M1.2

- [x] Enums, cuentas, tipos y esquemas de los 4 grupos del plan (cuentas, estado efectivo, API, logs).
- [x] Cada payload indica su TTL (nonce y token de 60 s) y sus códigos de error.
- [x] `issuer` sigue en el offset 40 en `CredentialAccount`.
- [x] Los bloques TypeScript compilan con el `tsconfig` del proyecto (comprobado el 21 dic 2026 contra `main`).
- [x] Cada campo mapeado 1:1 contra `docs/contrato-onchain-v2.md` (borrador del PR #20; ver 4.4).
- [x] Revisado por Fernando (E-1 a E-7 y H-1 a H-11; ver 4.4).

### 4.4 Contraste con el borrador del contrato (PR #20)

Revisado el 21 dic 2026 contra `docs/contrato-onchain-v2.md` (PR #20, aún sin mergear).

| # | Resultado |
|---|---|
| E-1 | **Confirmado.** El orden de campos y los offsets de las 4 cuentas coinciden (74, 188, 76 y 263 bytes). |
| E-2 | **Confirmado.** `issuer` sigue en el offset 40 y es la wallet `authority`. |
| E-3 | **Confirmado.** `CredentialStatus` solo tiene `Active` y `Revoked`; `EXPIRADO` se deriva. |
| E-4 | **Confirmado.** Vencida si `expires_at != 0 && ahora > expires_at`; en el segundo exacto sigue válida. |
| E-5 | **Confirmado.** Reloj del cluster: sysvar `Clock` (`unix_timestamp` en el offset 32) o `getBlockTime`. Nunca `Date.now()`. |
| E-6 | **Confirmado.** Nombres de cuentas e instrucciones; discriminadores recalculados con SHA-256, todos coinciden. |
| E-7 | **Pendiente.** El contrato deja `<PROGRAM_ID_V2_DEVNET>` hasta el 22 ene. |
| H-3 | **Resuelto.** `issue_credential` recibe `expires_at: i64` como último argumento (`0` = sin vencimiento). |
| H-1 | **Resuelto.** `GET /api/webauthn/passkeys?wallet_address=…` (Must) devuelve `{ has_passkey, passkeys: [{ id, device_label, created_at }] }`. |
| H-2 | **Resuelto.** `GET /api/issuers/verify-domain?wallet_address=…` (Should) devuelve `status` (`NONE`, `PENDING`, `VERIFIED`, `REJECTED`, `FAILED`); si no se implementa, se lee el tier on-chain. |
| H-4 | **Resuelto.** En v2 la confianza del emisor es 100 % on-chain: `verification_tier != SelfClaimed` e `is_active == true`. `public.issuers` queda como directorio de nombres y caché. |

Respuestas de Fernando a las preguntas de la revisión (21 dic):

| # | Pregunta | Respuesta |
|---|---|---|
| H-7 | `OperatorAccount`: seeds con la PDA del emisor, campo `issuer` con la wallet | **A propósito.** El cliente deriva con `["operator", issuer_pda, operator]` y compara `OperatorAccount.issuer` con la `authority`. |
| H-8 | `webauthn_assertion_hash` en el log público | **Se sacó.** Queda en `issuance_audit_logs` (cerrada), que se llena en `POST /api/credentials/upload` y en `POST /api/issuance-logs` (revocar y renovar). |

Cierre de las preguntas de M2.3 (Fernando, 21 dic; documentado en `contrato-onchain-v2.md`, secciones 1.4, 2.3 y 2.4):

| # | Pregunta | Respuesta |
|---|---|---|
| H-6 | Texto que firma la wallet | **Cerrado.** El servidor devuelve `message` y la wallet firma sus bytes UTF-8 exactos. El formato está en 3.1. |
| H-9 | Etiquetas de dispositivo públicas | **Cerrado.** `GET /api/webauthn/passkeys` devuelve solo `{ has_passkey, count }`. La lista con etiquetas es `POST /api/webauthn/passkeys` con SIWS (3.7). |
| H-10 | Emisor suspendido | **Cerrado.** Veredicto propio `EMISOR SUSPENDIDO`. Precedencia: `EMISOR NO VERIFICADO > REVOCADO > EXPIRADO > EMISOR SUSPENDIDO > VÁLIDO`. |
| H-11 | Dos firmas al revocar | **Cerrado.** `POST /api/issuance-logs` no pide segunda firma de mensaje (3.8). |

También confirmado: el volcado hexadecimal de cuentas reales llega el 22 ene al correr `anchor test` (5.4), y los PDF de demo se reemiten con el Program ID v2 (M2.2).

Ajustes a los esquemas por el contrato actualizado: `renew` entra en las acciones protegidas, el reto acepta `doc_hash_hex`, `register/verify` suma `nonce`, la respuesta de `verify-domain` suma `domain` y `tx_signature`, y el campo de la wallet en el upload se llama `wallet_address`.

Preguntas nuevas:

- **H-12 · Registro de `EMISOR SUSPENDIDO`.** **Cerrado el 21 dic.** No se registra en `/api/verification-logs`, igual que `EMISOR NO VERIFICADO`. El `CHECK` de `verification_logs` queda en `VALID`, `TAMPERED`, `REVOKED` y `EXPIRED`.
- **H-13 · Lista de dispositivos.** **Cerrado el 21 dic.** Se muestra el conteo ("2 dispositivos") sin firma con el `GET /api/webauthn/passkeys` público, y la lista con nombres queda detrás del botón "Ver mis dispositivos" (`POST /api/webauthn/passkeys` con SIWS).
- **Dominio en `verify-domain`.** **Confirmado el 21 dic.** No exige el sufijo `.edu.bo`: valida cualquier FQDN válido (con anti-SSRF) que sirva `/.well-known/gov-vault.json`. La insignia en `/verificar` dice "Dominio verificado" y muestra el dominio debajo.

---

## 5. Mapa de impacto en el cliente (M2.3)

Qué se toca en `web/src` el 22 ene, en orden de dependencia. Es solo documentación: no se modifica código antes del 22 ene 00:00. Tamaños orientativos: **S** menos de 1 h, **M** de 1 a 3 h, **L** más de 3 h.

### 5.1 Decisión: codecs manuales primero, Codama después

**Recomendación:** mantener los codecs escritos a mano en `lib/solana/codecs.ts` durante el hackathon y evaluar Codama después.

| Criterio | Codecs manuales | Codama (cliente generado del IDL) |
|---|---|---|
| Cuándo se puede empezar | Hoy: el layout ya está en el contrato | Solo con el IDL v2, que sale de `anchor build` el 22 ene |
| Trabajo del día 1 | Editar 2 cuentas y 2 instrucciones; 4 cuentas nuevas simples | Instalar y configurar el generador, adaptar `repository.ts`, `mock.ts` y todos los tests a la API generada |
| Riesgo | Error de offset (se mitiga con vectores de prueba) | Que lo generado no encaje con `@solana/kit` 8.x o con el modo mock; no lo probé |
| Mantenimiento | Manual: cada cambio del programa se replica a mano | Se regenera |

Contexto comprobado el 21 dic en npm: existen `codama` 1.11.1, `@codama/nodes-from-anchor` 1.5.7 y `@codama/renderers-js` 2.9.1. El 21 dic generé un cliente desde el IDL **v1** con esas versiones y pasa `tsc` en modo estricto con `@solana/kit` 8.7.0 y con 8.6.0, la que fija el `yarn.lock` (detalle en [`entorno-v2-m2-4.md`](entorno-v2-m2-4.md), sección 4.1). Falta probar con el IDL v2 y con los vectores de prueba (5.4).

**Cuándo reconsiderar:** si el IDL v2 está listo antes de las 10:00 del 22 ene y una prueba de 30 minutos genera un cliente que pasa los mismos vectores de prueba (5.4), se adopta. Si no, se sigue a mano y Codama queda para después de la entrega.

### 5.2 Archivos que cambian

| # | Archivo | Qué cambia en v2 | Tamaño | Día |
|---|---|---|---|---|
| 1 | `types/credential.ts` | Nuevo enum `VerificationTier`. `IssuerAccount` suma `domain`, `verificationTier`, `verifiedAt`. `CredentialAccount` suma `issuedBy` y `expiresAt`. `VerificationResult` suma `"EXPIRED"`. Tipos nuevos `RootConfig` y `OperatorAccount`. Los comentarios apuntan a `contrato-onchain.md` y deben apuntar al v2. | M | 1 |
| 2 | `lib/solana/codecs.ts` | Orden nuevo de campos en `issuerBodyCodec` y `credentialBodyCodec`. Discriminadores nuevos de `RootConfig` y `OperatorAccount`, y de las instrucciones `renew_credential` y `verify_issuer`. Los de las cuentas `IssuerAccount` y `CredentialAccount` y los de `issue_credential` y `revoke_credential` **no cambian**. | M | 1 |
| 3 | `lib/solana/pda.ts` | `deriveConfigPda` (`["config"]`) y `deriveOperatorPda` (`["operator", issuerPda, operator]`). Pasan al Program ID v2. | S | 1 |
| 4 | `lib/solana/config.ts` | `DEPLOYED_PROGRAM_ID` pasa al Program ID v2. Revisar si `NEXT_PUBLIC_PROGRAM_ID` está definida en Netlify: si lo está, sigue apuntando a v1 aunque cambie el código. Actualizar también `web/.env.example`. | S | 1 |
| 5 | `lib/solana/instructions/issue.ts` | Argumento nuevo `expires_at` (i64) al final. Cuentas nuevas y en otro orden: `credential`, `issuer_account`, `config`, `signer`, `operator_account` (opcional) y `system_program`. Cuando no hay operador, en el lugar opcional va el Program ID. | M | 1 |
| 6 | `lib/solana/instructions/revoke.ts` | Hoy pasa 2 cuentas (`credential`, `issuer`). v2 pasa `credential`, `issuer_account` (PDA derivada de `credential.issuer`), `config`, `signer` y `operator_account` opcional. | M | 1 |
| 7 | `lib/solana/instructions/renew.ts` (nuevo) | `renew_credential(new_expires_at)`. **Decidir si entra en la demo**: el plan no lo pide a la interfaz. | M | 3 *(Could)* |
| 8 | `lib/solana/repository.ts` | `IssueCredentialParams` suma `expiresAt`. `VaultErrorCode` suma los errores 6005–6010. La interfaz suma `getClusterTime()`. | S | 1 |
| 9 | `lib/solana/rpc.ts` | `CREDENTIAL_ACCOUNT_SIZE` pasa de `223n` a `263n`. `ANCHOR_ERROR_BY_CODE` suma 6005–6010. Implementa `getClusterTime()` (sysvar `Clock` o `getBlockTime`). El filtro `memcmp` del emisor no cambia. | M | 1 |
| 10 | `lib/solana/mock.ts` | Guarda los campos nuevos, valida `expires_at`, tiene un reloj simulado inyectable y un `tier` por emisor (`setMockIssuer` acepta tier). Por defecto, el emisor de demo debe quedar en un tier que permita probar `SelfClaimed` y `DomainVerified`. | M | 1 |
| 11 | `components/verifier/verify.ts` | Nuevos veredictos `EXPIRED` y `SUSPENDED_ISSUER`. Orden: emisor no verificado, revocado, expirado, emisor suspendido, válido. La confianza del emisor sale del tier on-chain (`tier != SelfClaimed` e `is_active`), no de `issuers.is_verified` (H-4, resuelto). Necesita leer la `IssuerAccount`. Necesita la hora del cluster. | L | 2 |
| 12 | `components/verifier/VerificationResultCard.tsx`, `VoiceReadButton.tsx` | Tarjetas nuevas para `EXPIRED` y `SUSPENDED_ISSUER`, fila "Vigente hasta", etiqueta del tier. Texto nuevo para el audio. | M | 2 |
| 13 | `components/vault/openVault.ts`, `CredentialView.tsx` | `issuerVerified` y `revoked` pasan a derivarse del tier y suman `expired` y `issuerSuspended`. | M | 2 |
| 14 | `lib/crypto/index.ts` (línea 148) y `components/vault/VaultViewer.tsx` (línea 99) | **C3.** `importKeyB64u` importa con `extractable = true` y `["encrypt","decrypt"]`. Para la bóveda debe ser `extractable = false` y `["decrypt"]`. Probablemente dos funciones: una para emitir (necesita cifrar) y otra para abrir. | M | 2 |
| 15 | `lib/api/schemas.ts` (línea 45), `lib/api/client.ts` | `verificationResultSchema` suma `"EXPIRED"`; sin `webauthn_assertion_hash` (H-8: se sacó del log público). | S | 2 |
| 16 | `lib/api/verificationVerdict.ts`, `lib/api/issuerDirectory.ts`, `app/api/verification-logs/route.ts` | El veredicto del servidor repite las reglas del cliente (incluido el orden y el reloj de Solana). `isVerifiedIssuer` pasa a leer la cadena (tier e `is_active`); Supabase solo da el nombre (H-4). Debe coincidir con la restricción SQL nueva de Fernando. | L | 2 |
| 17 | `lib/api/uploadAuth.ts`, `uploadAuthServer.ts`, `app/api/credentials/upload/route.ts`, `components/issuance/issueFlow.ts` | Hoy la firma lleva `issued_at` con ventana de 5 minutos. v2 usa un `nonce` pedido a `/api/auth/challenge` (60 s, un solo uso) **y** un `webauthn_token`. El cliente ya no arma el texto a firmar: pide el reto y firma los bytes UTF-8 de `message` (H-6). Cambian el formulario y los dos lados. Revocar suma una llamada a `POST /api/issuance-logs` con la `tx_signature` y el token, sin segunda firma de mensaje (H-11). | L | 1–2 |
| 18 | `components/issuance/IssuanceFlow.tsx`, `IssueSuccess.tsx` | Campo "Vigencia" (permanente o fecha) y `expiresAt` en la emisión. | M | 2 |
| 19 | `components/panel/PanelClient.tsx`, `panelLogic.ts`, `RevokeDialog.tsx` | Estado "Expirada" en la insignia y en los filtros; contadores; confirmación con Passkey antes de revocar; insignia del tier del emisor. | L | 2 |
| 20 | Archivos nuevos: cliente WebAuthn, panel de Seguridad del operador, diálogo de confirmación | Falta la dependencia `@simplewebauthn/browser`; no está en `package.json`. Seguridad del operador usa `GET /api/webauthn/passkeys` (cantidad) y, tras una firma, `POST` (lista) (H-9). | L | 1–2 |
| 21 | `components/layout/*` | **El layout ya tiene barra lateral** (`SiteHeader.tsx` es un `<aside>`). Los wireframes la simplifican (sin códigos ni insignias en la navegación) y agregan "Credenciales emitidas" y "Seguridad del operador" bajo el Panel. Es cambio de estilo y de `navItems.ts`, no de estructura. | M | 2 |

### 5.3 Tests existentes que cambian

| Archivo | Qué comprueba hoy | Qué cambia |
|---|---|---|
| `lib/solana/rpc.test.ts` (líneas 125–136) | `dataSize` 223 y `CREDENTIAL_ACCOUNT_SIZE === 223n` | 263 |
| `lib/solana/foundation.test.ts` (línea 51 y el caso de `IssuerAccount`) | Tamaño ≤ 223; ida y vuelta con los campos v1 | Tamaño 263; campos nuevos |
| `lib/solana/instructions/issue.test.ts` (3 casos) | Cuentas y datos de `issue_credential` | Cuentas nuevas, orden nuevo, `expires_at` |
| `lib/solana/instructions/revoke.test.ts` (línea 20) | `credential` e `issuer` en ese orden | 5 cuentas |
| `lib/solana/config.test.ts` | Usa la constante `DEPLOYED_PROGRAM_ID`, no el texto | Pasa solo; se agrega un caso para v2 |
| `components/verifier/verify.test.ts` | Veredictos `TAMPERED`, `UNVERIFIED_ISSUER`, `REVOKED`, `VALID` | Agregar `EXPIRED`, `SUSPENDED_ISSUER`, borde exacto y la precedencia completa |
| `components/vault/openVault.test.ts` | `revoked`, `issuerVerified` | Agregar `expired`, tier |
| `components/panel/panelLogic.test.ts` | Contadores y filtros activa/revocada | Agregar expirada |
| `lib/crypto/crypto.test.ts` (línea 35) | La llave importada es `extractable` | Para la bóveda: `exportKey` debe fallar |
| `lib/api/verificationVerdict.test.ts`, `app/api/__tests__/routes.test.ts` | Veredicto del servidor y subida con `issued_at` | `EXPIRED`; nonce y token WebAuthn |
| `components/issuance/issueFlow.test.ts` | Subida con la firma de v1 | Firma y token nuevos |

Tests nuevos: codecs de `RootConfig` y `OperatorAccount`; PDAs `config` y `operator`; reloj (`ahora == expires_at` sigue válida, `ahora == expires_at + 1` expirada); `expires_at = 0` nunca vence; precedencia completa (no verificado > revocado > expirado > suspendido > válido).

### 5.4 Vectores de prueba con bytes reales

El mayor riesgo del día 1 es un offset equivocado que solo se nota contra la red. Para cerrarlo pido a Fernando, desde `anchor test`, un volcado en hexadecimal de **una `IssuerAccount` y una `CredentialAccount` reales** (una con `expires_at = 0` y otra con fecha), junto con los valores que contienen. El cliente los usa como pruebas: decodificar el volcado debe dar esos valores, y codificarlos debe dar el mismo volcado.

### 5.5 Orden de trabajo del 22 ene

1. Tipos (`types/credential.ts`) y codecs, con los vectores de prueba (5.4).
2. `pda.ts`, `config.ts` y `.env.example` con el Program ID v2.
3. `rpc.ts` y `repository.ts` (tamaño, errores, reloj).
4. `issue.ts` y `revoke.ts`.
5. `mock.ts`, para que la interfaz siga funcionando sin red.
6. Con todo en verde (`yarn lint`, `yarn typecheck`, `yarn vitest run`, `yarn build`): empezar B1 (Passkey).

### 5.6 Riesgos que salen del mapa

- **Los documentos de v1 no se verán en v2.** Las PDAs dependen del Program ID, así que los PDF emitidos en v1 no existen en el programa nuevo. Hay que reemitir los PDF de demo con el programa v2 (ver M2.2). v1 sigue vivo en su despliegue congelado.
- **Quién decide la confianza del emisor.** Decidido (H-4): el tier on-chain. `SelfClaimed` debe seguir mostrando "EMISOR NO VERIFICADO": la huella sola no prueba autenticidad institucional. El servidor y el cliente deben aplicar la misma regla.
- **Reloj.** Verificar en el cliente y en el servidor con el reloj de Solana, no con `Date.now()`, para que coincida con lo que decide el programa.
- **Variable de entorno en Netlify.** Si `NEXT_PUBLIC_PROGRAM_ID` está definida allí, hay que cambiarla o borrarla; si no, el sitio sigue hablando con v1.
- **Presupuesto de tests.** La suite hoy tarda unos 2,7 s; los tests nuevos deben mantenerla bajo 10 s (M2.1).
