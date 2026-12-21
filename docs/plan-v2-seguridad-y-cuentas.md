# Plan Técnico v2: Cuentas Institucionales, Seguridad y Planificación (Pre-Enero + Hackathon 22–25 Ene)

**Proyecto:** NeX_GEn Gov-Credential Vault  
**Base actual (`v1`):** Programa Anchor en Solana Devnet (`3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko`), Supabase (RLS + bucket privado `credentials`), Next.js 16 + Web Crypto (`AES-256-GCM` + `SHA-256`).  
**Objetivo de v2:** Pasar de **8.5 → 9.3+** en profundidad técnica (eliminando permisos abiertos en registro de emisores, añadiendo biometría local sin PII con Passkeys y ciclo de vida real) y de **6.6 → 9.0+** en Producto/Adopción con pilotos universitarios reales en Santa Cruz.

---

## 1. Listado de Cambios Técnicos y Posibles Tareas

### Bloque A — Cuentas Específicas para Instituciones Verificadas y Gobernanza

En `v1`, `register_issuer` es permissionless (cualquier wallet puede registrarse con cualquier nombre) y la confianza depende de `public.issuers.is_verified` en Supabase. En `v2` se blinda tanto on-chain como off-chain sin depender de burocracia estatal para arrancar:

| ID | Tarea | Capa | Detalle técnico y criterio de aceptación (DoD) | Prioridad |
|---|---|---|---|---|
| **A1** | **Configuración raíz on-chain (`RootConfig` PDA)** | Rust / Anchor | Crear cuenta singleton PDA `["config"]` con `admin: Pubkey` (multisig/autoridad federada) y flag `paused: bool` para emergencias. | Alta |
| **A2** | **Aprobación / Nivel de confianza en `IssuerAccount`** | Rust / Anchor | Extender `IssuerAccount` con `domain: String` (`#[max_len(64)]`, ej. `uagrm.edu.bo`), `verification_tier: VerificationTier` (`SelfClaimed \| DomainVerified \| FederatedRoot`) y `verified_at: i64`. Añadir instrucción `verify_issuer(tier)` firmada por `RootConfig.admin`. | Alta |
| **A3** | **Verificación automática por dominio DNS (`/.well-known`)** | Next.js API + Supabase | Endpoint `POST /api/issuers/verify-domain`: recibe `wallet_address` + `domain` + firma `ed25519` de un reto (`nonce`), consulta `https://<domain>/.well-known/gov-vault.json` y valida que el dominio institucional declare esa pubkey. Marca `domain_verified = true` en Supabase y dispara aprobación federada sin esperar meses de trámites. | Alta |
| **A4** | **Cuentas multi-operador por institución (`InstitutionOperator`)** | Next.js API + Supabase / Anchor | Permitir que una universidad tenga **1 wallet/identidad institucional** (Decanato/Posgrado) y múltiples operadores autorizados (ej. *Coordinación Académica*, *Registros*) con roles (`issuer`, `revoker`, `auditor`) sin compartir una sola frase semilla entre varias personas. | Media |
| **A5** | **Directorio público y insignia de confianza en `/verificar`** | Frontend (`/verificar`, `/panel`) | Mostrar claramente en el veredicto el **nivel de verificación** de la institución (`Dominio .edu.bo verificado` / `Validado por Federación` vs `No verificado`), impidiendo que una wallet random suplante a una universidad. | Alta |

---

### Bloque B — Seguridad Biométrica Zero-PII (`FIDO2 / WebAuthn Passkeys`)

> **Regla estricta Zero-PII:** No entrenar reconocimiento facial propio ni almacenar fotos/vectores biométricos en Supabase ni en Solana. Toda biometría se ejecuta localmente en el hardware del usuario (TouchID / FaceID / Windows Hello).

| ID | Tarea | Capa | Detalle técnico y criterio de aceptación (DoD) | Prioridad |
|---|---|---|---|---|
| **B1** | **Registro de Passkey por operador institucional** | Next.js API + Frontend (`/panel`) | Integrar WebAuthn (`@simplewebauthn/server` + `@simplewebauthn/browser`). En `/panel`, el operador vincula su dispositivo biométrico guardando únicamente `credential_id`, `public_key` y `counter` en una nueva tabla `public.operator_passkeys` (con RLS estricto). | Alta |
| **B2** | **Compuerta biométrica obligatoria al emitir/revocar** | Frontend (`/emitir`, `/panel`) + API | Antes de liberar la subida `.enc` (`POST /api/credentials/upload`) y solicitar firma en Phantom/Solflare para `issue_credential` o `revoke_credential`, exigir aserción biométrica WebAuthn (`navigator.credentials.get`) verificada en el servidor con reto de un solo uso (`nonce`, TTL 60s). | Alta |
| **B3** | **Registro de evidencia FIDO2 en auditoría *(sin PII)*** | Supabase / Logs | Guardar en auditoría el hash de la aserción WebAuthn (`webauthn_challenge_hash`) y timestamp para trazabilidad estilo COBIT 2019 (quién autorizó físicamente la emisión/revocación), sin guardar identidad personal ni biometría. | Media |
| **B4** | ***(Opcional avanzado)* Verificación `secp256r1` on-chain** | Rust / Anchor (WSL) | Solo si se migra el workspace a Anchor CLI >= 0.30+ en WSL antes del 22 ene y se valida en Devnet: verificar la instrucción precompilada `secp256r1` de Solana antes de emitir. *Si añade riesgo a la demo, mantener B1+B2 off-chain/enclave.* | Baja / Opcional |

---

### Bloque C — Hardening de APIs, Criptografía y Contrato

Puntos detectados en la auditoría de `v1` para cerrar antes o durante `v2`:

| ID | Tarea | Capa | Detalle técnico y criterio de aceptación (DoD) | Prioridad |
|---|---|---|---|---|
| **C1** | **Autenticación SIWS (*Sign-In With Solana*) en APIs de escritura** | Next.js API | Proteger `POST /api/credentials/upload` y `POST /api/issuers/*` exigiendo firma de wallet autorizada (o sesión WebAuthn válida) + `Content-Length` check previo a `arrayBuffer()` para evitar abuso de Storage y pre-ocupación de hashes. | Alta |
| **C2** | **Rate limiting y saneamiento de errores `500`** | Next.js API | Limitar frecuencia por IP/wallet en `/api/verification-logs` y `/api/voice/read`, devolver mensajes genéricos en errores `500` (log detallado solo en servidor) y verificar `NEXT_PUBLIC_ENABLE_VOICE` + `AbortSignal.timeout`. | Media |
| **C3** | **Llaves AES no exportables al descifrar en `/boveda`** | Web Crypto (`crypto/index.ts`) | Importar la clave del fragmento `#k=` con `extractable = false` (`["decrypt"]` únicamente) en `/boveda` para reducir riesgo de exfiltración por XSS. | Media |
| **C4** | **Guard `doc_hash != [0u8; 32]` + limpieza de logs** | Rust / Anchor | Rechazar hashes nulos de 32 ceros en `issue_credential` y mantener cobertura completa en `anchor/tests/gov_credential_vault.ts` (pruebas de `RootConfig`, `verify_issuer`, expiración y permisos). | Alta |

---

### Bloque D — Ciclo de Vida Real, Estándares e Integración en Demo (`W3C VC`, Expiración y Blinks)

| ID | Tarea | Capa | Detalle técnico y criterio de aceptación (DoD) | Prioridad |
|---|---|---|---|---|
| **D1** | **Expiración (`expires_at`) y renovación de credenciales** | Rust + Frontend | Añadir `expires_at: i64` (`0` = sin vencimiento) en `CredentialAccount` e instrucción `renew_credential(new_expires_at)` (ideal para certificados de vigencia anual o habilitaciones). Mostrar estado **`EXPIRADO`** en `/verificar`. | Alta |
| **D2** | **Exportación compatible con W3C Verifiable Credentials 2.0** | Frontend (`/boveda`) | Añadir botón *"Exportar JSON (W3C VC)"* que genere el documento estándar con `issuer` (DID `did:sol:devnet:...` o dominio verificado), `credentialSubject` (hash/metadatos locales), `credentialStatus` y prueba Solana. | Media |
| **D3** | **QR embebible + Solana Action / Blink verificable** | Next.js API + UI (`/emitir`) | Endpoint `/api/actions/verify/[doc_hash_hex]` compatible con Solana Actions/Blinks + QR listo para descargar y pegar dentro del PDF o compartir en LinkedIn. | Media |
| **D4** | **Documentación C4 + Matriz Corta de Cumplimiento** | `README.md` + `docs/` | Actualizar `README.md` con links reales de producción/video, diagrama **C4 (Contexto y Contenedores)**, captura de los estados de `/verificar` arriba del todo y una matriz concisa en `docs/` (Zero-PII / ISO 27001-27701 / FIDO2 / Ley 164 - AGETIC) sin saturar la portada. | Alta *(Pre-hackathon)* |

---

## 2. Planificación Dividida (Antes vs. Durante la Hackathon)

> **Regla clave:** Todo el código fuente nuevo de `v2` se desarrolla **dentro de la ventana del 22 al 25 de enero** (previa confirmación en las bases de que se permite evolucionar `v1 → v2`). Todo lo previo (entrevistas, LOIs, README de `v1`, entorno WSL y diseño de arquitectura) se ejecuta **del 14 de diciembre al 21 de enero**.

### Fase 1 — Pre-Hackathon (14 Dic – 21 Ene): Tracción, Entorno y Documentación Base

| Semana | Dev A (Fernando — Web3/Backend) | Dev B (Marcelo — Frontend/Crypto) | Dev C (3.er Integrante — Marketing/Producto) | Entregable verificable |
|---|---|---|---|---|
| **Sem 1 (14–21 Dic)** | • Actualizar `README.md` de `v1` con URLs reales (Netlify, YouTube, Dev3pack) + diagrama C4.<br>• Confirmar reglas del evento de enero (track `v2` + 3 miembros).<br>• Crear tag `v1.0.0-baseline`. | • Revisar flujo de entrevista en demo `v1` (asegurar carga rápida en Netlify con PDFs universitarios reales). | • Ingresar oficialmente al equipo.<br>• Armar kit visual de 1 página + guion de entrevistas y agenda en universidades de Santa Cruz. | `v1.0.0-baseline` etiquetado + primeras 3–5 entrevistas agendadas. |
| **Sem 2 (22–28 Dic)** | • Instalar **Solana CLI + Anchor CLI en WSL Ubuntu** y probar `anchor build` + `anchor test` local sin depender solo de Playground.<br>• Prototipar especificaciones en `docs/contrato-onchain-v2.md` *(solo diseño en docs)*. | • Participar en pruebas con usuarios reales tomando nota de fricciones UX (ej. botones, textos, Passkeys). | • Entrevistas #1–#8 con Posgrado / Carreras en Santa Cruz.<br>• Publicar **Post #1 Building in Public** (X + LinkedIn) con aprendizajes reales. | Tabla con métricas de entrevistas + Post #1 publicado. |
| **Sem 3 (29 Dic – 4 Ene)** | • Diseñar SQL v2 (`operator_passkeys`, `domain_verifications`, `expires_at`) y contrato `RootConfig` + `/.well-known/gov-vault.json`. | • Definir wireframes/mockups en Figma/Canva para flujo Passkey + verificación `.edu.bo` + estado `EXPIRADO`. | • Entrevistas #9–#15 + seguimiento para firmar **1–2 Cartas de Intención (LOI)** de piloto gratuito (50 certificados).<br>• **Post #2 Building in Public**. | 1–2 LOIs firmadas + spec v2 congelada. |
| **Sem 4 (5–18 Ene)** | • Validar compatibilidad local `solana-test-validator` en WSL para llegar con entorno 0-fricción al día 22. | • Preparar estructura de componentes y mocks de v2 listos para implementar el día 22. | • Armar estructura del **Deck** + guion completo del video de 4:00 min (historia real + métricas de entrevistas + demo + GTM).<br>• **Post #3 Building in Public**. | Entorno WSL probado + guion de video v2 aprobado. |
| **Freeze Pre-Sprint (19–21 Ene)** | • Check de cierre `v1`, checklist de ramas `feat/v2-*` desde `dev` y llaves Devnet con SOL. | • Checklist final de pruebas Vitest base antes de abrir sprint v2. | • Registrar al 3.er integrante en Luma antes del 21 ene y alinear agenda de grabación. | Equipo 100% listo para arrancar código el 22 ene. |

---

### Fase 2 — Sprint Hackathon v2 (22 – 25 Ene): Ejecución Técnica y Demo 9+

| Día | Dev A (Fernando — Rust / Supabase / APIs) | Dev B (Marcelo — Next.js / WebAuthn / UX) | Dev C (Marketing / Demo / Pitch) | Hito del día |
|---|---|---|---|---|
| **Día 1 (Jue 22 Ene)** | • Implementar `RootConfig`, `VerificationTier`, `domain`, `expires_at` y `verify_issuer` + `renew_credential` en Rust/Anchor.<br>• Compilar y correr suite Anchor en WSL + desplegar en Devnet. | • Integrar tabla/hooks de registro WebAuthn (**B1**) y compuerta biométrica en `/emitir` y `/panel` (**B2**). | • Actualizar capturas iniciales y redactar borrador final del `README.md` v2 con sección *Traction & Interviews*. | Contrato v2 vivo en Devnet + Passkeys funcionando en local. |
| **Día 2 (Vie 23 Ene)** | • Implementar SQL v2 (`operator_passkeys`, roles multi-operador **A4**).<br>• Endpoints `verify-domain` (`/.well-known` **A3**), auth por firma/nonce (**C1**) y rate limiting (**C2**). | • Integrar flujo DNS `.edu.bo` e insignias de confianza en `/verificar` (**A5**) + estado `EXPIRADO` (**D1**) + export `W3C VC` (**D2**) y `extractable: false` (**C3**). | • Probar flujo completo en navegador como si fuera usuario real de universidad y reportar fricciones de texto/UX. | Flujo completo E2E (Dominio + Passkey + Emisión + Expiración/Revocación) en verde. |
| **Día 3 (Sáb 24 Ene)** | • Implementar Action/Blink `/api/actions/verify/[doc_hash_hex]` (**D3**) + suite completa `anchor test` (>=12 tests en Devnet) y tests API Vitest. | • Pulir QR embebible/descargable para certificados + verificación E2E en Netlify/Vercel contra Devnet real. | • Grabar tomas de demo limpia (verificación `.edu.bo` → Passkey → emisión → QR/verificar → alteración 1 byte → revocación). | Build productivo desplegado y tests 100% en verde. |
| **Día 4 (Dom 25 Ene — Freeze)** | • Auditoría final de secretos/logs, actualizar `README.md` con links Devnet TXs, diagrama C4 y tag `v2.0.0`. | • Merge final `dev → main`, verificación en vivo en URL pública tras el último push. | • Edición final del video (4:00–4:30 min), carga de slides/LOIs anonimizadas en la postulación y verificación de entrega 2h antes del cierre. | Entrega final validada (`README` autoexplicativo + demo fluida + tracción). |

---

## 3. Regla de Oro para No Perder Foco en Enero

1. **No inflar la demo:** El día de la presentación muestran **1 historia continua** (*Universidad/Posgrado en Santa Cruz verificada por `.edu.bo` → operador aprueba con TouchID/Windows Hello → emite certificado con expiración y QR → empresa verifica en `/verificar` en 3 segundos → revocación en vivo*).
2. **Solo entra lo que se ve o se audita:** Si una feature compleja (como `secp256r1` custom en Anchor o `2-de-2` multisig) amenaza con consumir todo el Día 2, se prioriza mantener el flujo estable con **WebAuthn gate + `RootConfig` + DNS verification + `expires_at`**.
