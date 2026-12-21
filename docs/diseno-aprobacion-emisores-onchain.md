# Diseño v2: aprobación on-chain de emisores (cierra el squatting de hashes)

Estado: **programa Rust implementado en esta rama; NO desplegado** y sin cliente/IDL/pruebas de integración.

- Hecho: cuentas, instrucciones, error 6005, eventos y cambio de `issue_credential` en `anchor/programs/gov_credential_vault/src`.
  Verificado con `cargo test --lib` (7 tests: espacios 74/57, discriminadores, layouts v1 intactos, roundtrip Borsh)
  y con `idl-build` (las 9 instrucciones generan discriminadores correctos y `issue_credential` lleva `issuer_approval` al final).
- Cliente web (§4) **implementado** detrás de `NEXT_PUBLIC_REQUIRE_ISSUER_APPROVAL` (apagado por defecto, compatible con v1):
  PDAs, codec, 5.ª cuenta de `issue_credential`, error 6005, `getApproval`, regla en verificador/bóveda/servidor/emisión y mock.
  Política de credenciales ya emitidas: **A (falla cerrado)**, a la espera de que el equipo confirme (§3.5).
- Pendiente: pruebas on-chain en localnet (no hay `solana-test-validator` en este entorno), regenerar `anchor/idl`,
  pruebas TS (`anchor/tests` sigue apuntando al programa v1 desplegado) y el despliegue (§6).
- Diferencias con el diseño original: `set_issuer_approval(approved)` deriva la PDA desde la propia cuenta de aprobación
  (no recibe `authority`); `approve_issuer(authority)` sí la recibe. Se añadió el evento `AdminProposed`.
Contrato vigente: [`contrato-onchain.md`](./contrato-onchain.md).

## 1. Problema

- `register_issuer` es abierto y la PDA de credencial es `["credential", doc_hash]` (global).
- Cualquier wallet puede registrarse como emisor y anclar **primero** el hash de un documento que no es suyo
  (por ejemplo, un PDF público o interceptado en la transacción pendiente). El emisor legítimo recibe
  `AlreadyIssued` y ese documento queda atado a un emisor no verificado, sin posibilidad de reemisión.
- La confianza hoy es 100 % off-chain (`issuers.is_verified` en Supabase) y el programa no puede impedirlo.
- `set_issuer_status` lo controla el propio emisor: nadie puede suspender on-chain a un emisor malicioso.

## 2. Objetivo y restricciones

1. Sólo emisores **aprobados por un administrador** pueden ejecutar `issue_credential`.
2. **No cambiar** las semillas `["credential", doc_hash]`: el verificador consulta por hash sin conocer al emisor.
3. **No cambiar** el layout de `IssuerAccount` ni de `CredentialAccount` (offset 40, 111 y 223 bytes, codecs actuales).
4. Upgrade compatible: las credenciales ya emitidas siguen leyéndose igual.

## 3. Diseño

### 3.1 Cuentas nuevas (el layout existente no se toca)

| Cuenta | Seeds | Campos (orden Borsh) | Espacio |
|---|---|---|---|
| `ConfigAccount` | `["config"]` | `admin: Pubkey`, `pending_admin: Option<Pubkey>`, `bump: u8` | 8 + 32 + 33 + 1 = **74** |
| `IssuerApproval` | `["approval", authority]` | `authority: Pubkey`, `approved_at: i64`, `revoked_at: i64` (0 = vigente), `bump: u8` | 8 + 32 + 8 + 8 + 1 = **57** |

Discriminadores (`sha256("account:<Nombre>")[..8]`):
`ConfigAccount = [189, 255, 97, 70, 186, 189, 24, 102]`, `IssuerApproval = [213, 122, 197, 171, 200, 192, 85, 127]`.

La aprobación vive en su **propia PDA** en vez de un flag dentro de `IssuerAccount`. Así no hace falta `realloc` de
las cuentas existentes ni tocar `getProgramAccounts`/memcmp, y se conserva el historial (`revoked_at`) en lugar de
cerrar la cuenta.

### 3.2 Instrucciones nuevas

| Instrucción | Firma | Efecto |
|---|---|---|
| `initialize_config(admin)` | **upgrade authority del programa** | Crea `ConfigAccount`. Se valida contra la cuenta `ProgramData` (`upgrade_authority_address == signer`), de modo que nadie más pueda "reclamar" el admin si llega primero. |
| `approve_issuer(authority)` | `admin` (paga el rent) | Crea `IssuerApproval`. Exige que `IssuerAccount` de esa `authority` exista. |
| `set_issuer_approval(approved: bool)` | `admin` | `approved=false` → `revoked_at = now`; `true` → `revoked_at = 0`. Es la suspensión **controlada por el admin** (hoy no existe). |
| `propose_admin(new_admin)` / `accept_admin()` | admin / nuevo admin | Traspaso en dos pasos para no perder el control por un error de dirección. |

### 3.3 Cambios en instrucciones existentes

- `issue_credential`: se **añade al final** la cuenta `issuer_approval` (PDA `["approval", authority]`). Condiciones:
  existe, pertenece al programa y `revoked_at == 0`; si no → nuevo error **`IssuerNotApproved` (6005)**.
  Se valida a mano con `UncheckedAccount` (si fuera `Account<_>`, una aprobación inexistente devolvería el genérico
  `AccountNotInitialized` 3012, que el cliente ya interpreta como "emisor no registrado").
- `revoke_credential`: **sin cambios**. Un emisor con aprobación revocada puede seguir revocando lo que emitió.
- `register_issuer` / `set_issuer_status`: sin cambios de firma. `register_issuer` sigue abierto, pero sin
  aprobación la cuenta no sirve para emitir, así que deja de ser un vector.
- Errores: se **añaden** al final (no reordenar 6000–6004). `Unauthorized` (6004) se reutiliza para "no eres admin".
- Eventos nuevos: `IssuerApproved`, `IssuerApprovalChanged`, `AdminProposed`, `AdminChanged`.

### 3.4 Qué queda cubierto y qué no

| Amenaza | Resultado |
|---|---|
| Wallet cualquiera ancla un hash ajeno | **Cerrada**: sin `IssuerApproval` vigente no puede emitir. |
| Emisor aprobado que se vuelve malicioso | **Mitigada**: el admin lo suspende on-chain sin su cooperación. |
| Emisor aprobado ancla un hash ajeno antes que el legítimo | **Residual**: es una institución identificada y revocable; queda trazabilidad on-chain. |
| Compromiso de la clave admin | **Nuevo punto crítico**: usar multisig (p. ej. Squads) en producción. |
| Compromiso de la upgrade authority | Ya existía; puede reemplazar el programa entero. Mover a multisig o congelar tras la demo. |

### 3.5 Política para credenciales ya emitidas (decisión pendiente)

Cuando se revoca la aprobación de un emisor, ¿qué pasa con lo que emitió antes?

- **A (recomendada, falla cerrado):** deja de verse `VÁLIDO`; se muestra "emisor suspendido". Es el comportamiento que
  ya implementa el verificador desde el commit `3ab4a55` para `is_active = false`.
- **B (grandfathering):** siguen válidas las emitidas antes de `revoked_at` (`credential.issued_at < approval.revoked_at`).
  Los datos necesarios ya se guardan; sólo cambia la regla del cliente y del servidor.

## 4. Cambios de cliente y servidor

| Área | Archivo | Cambio |
|---|---|---|
| PDA | `web/src/lib/solana/pda.ts` | `deriveApprovalPda(authority)` y `deriveConfigPda()`. |
| Codecs | `web/src/lib/solana/codecs.ts` | Decodificador de `IssuerApproval` (+ discriminadores nuevos). |
| Emisión | `web/src/lib/solana/instructions/issue.ts` | Añadir `issuer_approval` (readonly) como 5.ª cuenta. |
| Errores | `web/src/lib/solana/rpc.ts`, `repository.ts` | 6005 → `IssuerNotApproved`; mensajes en `issueFlow.ts` y `panelLogic.ts`. |
| Lectura | `repository.ts`, `rpc.ts`, `mock.ts` | `getApproval(authority)`; el mock reproduce la regla. |
| Verificador/bóveda/servidor | `verify.ts`, `openVault.ts`, `verificationVerdict.ts` | Además de `is_active`, exigir aprobación vigente (según política 3.5). |
| Directorio | `issuers.is_verified` (Supabase) | Pasa a ser metadato (nombre, categoría). La verdad de "emisor autorizado" pasa a la cadena; se puede mantener `is_verified` como segunda comprobación mientras dure la transición. |
| Documentación | `contrato-onchain.md`, `README.md` | Nuevas cuentas, instrucciones, errores y modelo de confianza. |

## 5. Pruebas

Hoy la suite corre contra Devnet con una wallet con fondos (`Anchor.toml: cluster = "devnet"`). Para esto conviene
añadir un modo **localnet** (`solana-test-validator`), hermético y sin fondos reales. Casos mínimos:

1. `initialize_config` sólo con la upgrade authority; segunda llamada falla.
2. `approve_issuer` sólo admin; falla si el emisor no se registró; falla si ya existe.
3. `issue_credential` sin aprobación → `IssuerNotApproved`; con aprobación → OK.
4. `set_issuer_approval(false)` → `issue_credential` falla; `true` → vuelve a funcionar.
5. `revoke_credential` sigue funcionando con aprobación revocada.
6. `propose_admin` / `accept_admin`: sólo el propuesto acepta; el admin anterior pierde permisos.
7. Intento de squatting: wallet registrada pero no aprobada intenta anclar un hash → falla y el hash queda libre
   para el emisor aprobado.
8. Rust: espacios (74 y 57) y discriminadores en `state.rs`, como los tests actuales (**hecho**).

## 6. Orden de despliegue (importa)

1. Implementar y probar en localnet; `anchor build` con 0.31.1 (el binario actual se subió desde Solana Playground con
   0.29: unificar toolchain antes de publicar) y regenerar el IDL (hoy está en formato 0.29 escrito a mano).
2. `solana program deploy` como **upgrade** del mismo Program ID (sin `realloc`, sin migración de datos).
3. `initialize_config(admin)` con la upgrade authority.
4. `approve_issuer` para cada emisor legítimo ya registrado (p. ej. `J1yL8oK4…2x5hV`) **antes** de publicar el web.
5. Publicar el web con la 5.ª cuenta y poner `NEXT_PUBLIC_REQUIRE_ISSUER_APPROVAL=true`. El web nuevo funciona contra v1 con la
   bandera apagada (v1 ignora la cuenta extra), así que se puede publicar **antes** del upgrade y activar la bandera después del paso 4:
   no hay ventana en la que falle la emisión. Entre el paso 2 y el 4, con el cliente viejo, la emisión falla.

## 7. Alternativas descartadas

| Alternativa | Motivo |
|---|---|
| Semillas `["credential", issuer, doc_hash]` | Elimina el squatting entre emisores, pero el verificador sólo conoce el hash: necesitaría un índice adicional o iterar emisores. Rompe la búsqueda O(1). |
| Flag `is_approved` dentro de `IssuerAccount` | Cambia el layout (111 → 112 bytes): hay que hacer `realloc` de cada cuenta existente y actualizar codecs y memcmp. |
| Registro sólo por admin (sin flag) | Las cuentas abiertas ya creadas en Devnet seguirían emitiendo; no distingue legítimos de oportunistas. |
| Allowlist con Merkle root | Más complejo, no permite suspensión inmediata por emisor y no deja rastro por cuenta. |

## 8. Decisiones que necesito del equipo

1. **Clave admin**: ¿wallet individual (demo) o multisig? ¿Es distinta de la upgrade authority?
2. **Política 3.5**: ¿A (invalida lo ya emitido) o B (grandfathering)?
3. **Ventana de despliegue**: ¿se acepta que la emisión falle entre el upgrade y la publicación del web?
4. **Toolchain**: ¿se unifica en Anchor 0.31.1 local o se mantiene Playground 0.29?
