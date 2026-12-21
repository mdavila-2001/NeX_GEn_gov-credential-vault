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

Se extiende el `VerificationOutcome` de `verify.ts`. En v1 el orden de decisión es: huella inexistente → emisor no verificado → revocada → válida. En v2 se agrega **EXPIRADO al final**:

| Orden | Condición | Veredicto (`status`) | Insignia |
|---|---|---|---|
| 1 | No existe `CredentialAccount` | `TAMPERED` | — |
| 2 | `verification_tier = SelfClaimed` (o no se pudo leer el emisor) | `UNVERIFIED_ISSUER` | — |
| 3 | `status = Revoked` | `REVOKED` | según el tier |
| 4 | `expires_at ≠ 0` y `< ahora` | `EXPIRED` | según el tier |
| 5 | resto | `VALID` | según el tier |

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

En v1 la señal de "emisor verificado" viene de `issuers.is_verified` en Supabase. En v2 pasa a ser el `verification_tier` **on-chain**. Hay que decidir si el directorio de Supabase sigue siendo un requisito adicional o solo una fuente de nombre legal (ver huecos, sección 4).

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
export const gatedActionSchema = z.enum(["issue", "revoke"]);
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
});

export const challengeResponseSchema = z.object({
  nonce: nonceSchema,
  /** Segundos Unix en que vence. */
  expires_at: z.number().int().positive(),
  /** Mensaje exacto que la wallet debe firmar (SIWS). */
  message: z.string().min(1),
});
```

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
  wallet: walletAddressSchema,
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

### 3.7 `GET /api/issuers` y `GET /api/issuers/{wallet}`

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
- [ ] Cada campo mapeado 1:1 contra `docs/contrato-onchain-v2.md` (bloqueado hasta que Fernando lo publique).
- [ ] Revisado por Fernando (E-1 a E-7 y H-1 a H-4).
