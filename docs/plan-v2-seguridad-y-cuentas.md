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
| **A1** | **Configuración raíz on-chain (`RootConfig` PDA)** | Rust / Anchor | Crear cuenta singleton PDA `["config"]` con `admin: Pubkey` (cold wallet/multisig para pausa y `FederatedRoot`), `domain_verifier: Pubkey` (llave de servidor acotada a `DomainVerified`, C-6) y flag `paused: bool` para emergencias. | Alta |
| **A2** | **Aprobación / Nivel de confianza en `IssuerAccount`** | Rust / Anchor | Extender `IssuerAccount` con `domain: String` (`#[max_len(64)]`, ej. `uagrm.edu.bo`), `verification_tier: VerificationTier` (`SelfClaimed \| DomainVerified \| FederatedRoot`) y `verified_at: i64`. Añadir instrucción `verify_issuer(tier)` firmada por `RootConfig.admin`. | Alta |
| **A3** | **Verificación automática por dominio DNS (`/.well-known`)** | Next.js API + Supabase | Endpoint `POST /api/issuers/verify-domain`: recibe `wallet_address` + `domain` + firma SIWS (`nonce` vigente), valida FQDN estricto + protección anti-SSRF (sin RFC1918/localhost, solo HTTPS, timeout 5s, C-6), consulta `https://<domain>/.well-known/gov-vault.json` y dispara `verify_issuer(DomainVerified)` firmado por `RootConfig.domain_verifier`. | Alta |
| **A4** | **Cuentas multi-operador por institución (`OperatorAccount`)** | Rust / Anchor + API *(Should)* | PDA `["operator", issuer_pda, operator]` con permisos `can_issue` / `can_revoke` para que cada operador firme con su propia wallet sin compartir semilla (COBIT 2019). Se implementa en Día 3 solo si todo lo `Must` está en verde (C-7). | Media *(Should)* |
| **A5** | **Directorio público y insignia de confianza en `/verificar`** | Frontend (`/verificar`, `/panel`) | Mostrar claramente en el veredicto el **nivel de verificación** de la institución (`Dominio .edu.bo verificado` / `Validado por Federación` vs `No verificado`), impidiendo que una wallet random suplante a una universidad. | Alta |

---

### Bloque B — Seguridad Biométrica Zero-PII (`FIDO2 / WebAuthn Passkeys`)

> **Regla estricta Zero-PII:** No entrenar reconocimiento facial propio ni almacenar fotos/vectores biométricos en Supabase ni en Solana. Toda biometría se ejecuta localmente en el hardware del usuario (TouchID / FaceID / Windows Hello).

| ID | Tarea | Capa | Detalle técnico y criterio de aceptación (DoD) | Prioridad |
|---|---|---|---|---|
| **B1** | **Registro de Passkey por operador institucional** | Next.js API + Frontend (`/panel`) | Integrar WebAuthn (`@simplewebauthn/server` + `@simplewebauthn/browser`). En `/panel`, el operador vincula su dispositivo biométrico guardando únicamente `credential_id`, `public_key` y `counter` en una nueva tabla `public.operator_passkeys` (con RLS estricto). | Alta |
| **B2** | **Compuerta biométrica obligatoria al emitir/revocar** | Frontend (`/emitir`, `/panel`) + API | Antes de liberar la subida `.enc` (`POST /api/credentials/upload`) y solicitar firma en Phantom/Solflare para `issue_credential` o `revoke_credential`, exigir aserción biométrica WebAuthn (`navigator.credentials.get`) verificada en el servidor con reto de un solo uso (`nonce`, TTL 60s). | Alta |
| **B3** | **Registro de evidencia FIDO2 en auditoría *(sin PII)*** | Supabase / Logs | Guardar en tabla interna `issuance_audit_logs` (emisión/revocación/renovación, no en `verification_logs`) el hash SHA-256 de la aserción WebAuthn (`webauthn_assertion_hash`, C-4) y timestamp para trazabilidad estilo COBIT 2019, sin guardar identidad personal ni biometría. | Media |
| **B4** | ***(Opcional avanzado)* Verificación `secp256r1` on-chain** | Rust / Anchor (WSL) | Solo si se migra el workspace a Anchor CLI >= 0.30+ en WSL antes del 22 ene y se valida en Devnet: verificar la instrucción precompilada `secp256r1` de Solana antes de emitir. *Si añade riesgo a la demo, mantener B1+B2 off-chain/enclave.* | Baja / Opcional |

---

### Bloque C — Hardening de APIs, Criptografía y Contrato

Puntos detectados en la auditoría de `v1` para cerrar antes o durante `v2`:

| ID | Tarea | Capa | Detalle técnico y criterio de aceptación (DoD) | Prioridad |
|---|---|---|---|---|
| **C1** | **Autenticación SIWS + WebAuthn en APIs de escritura** | Next.js API | Proteger `POST /api/credentials/upload` exigiendo **ambas**: firma SIWS de wallet autorizada y token WebAuthn de un solo uso (C-3) + `Content-Length` check previo a `arrayBuffer()`. En `POST /api/issuers/verify-domain`, exigir SIWS vigente. | Alta |
| **C2** | **Rate limiting y saneamiento de errores `500`** | Next.js API | Limitar frecuencia por IP/wallet en `/api/verification-logs` y `/api/voice/read`, devolver mensajes genéricos en errores `500` (log detallado solo en servidor) y verificar `NEXT_PUBLIC_ENABLE_VOICE` + `AbortSignal.timeout`. | Media |
| **C3** | **Llaves AES no exportables al descifrar en `/boveda`** | Web Crypto (`crypto/index.ts`) | Importar la clave del fragmento `#k=` con `extractable = false` (`["decrypt"]` únicamente) en `/boveda` para reducir riesgo de exfiltración por XSS (prioridad `Must`, C-8). | Alta *(Must)* |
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
| **Sem 1 (14–21 Dic)** | • Actualizar `README.md` de `v1` con URLs reales (Netlify, YouTube, Dev3pack) + diagrama C4.<br>• Confirmar reglas del evento de enero (track `v2` + 3 miembros).<br>• Crear tag `v1.0.0-baseline`. | • Revisar flujo de entrevista en demo `v1` (carga rápida en Netlify usando PDFs ficticios con formato universitario y cero PII real, C-10). | • Ingresar oficialmente al equipo.<br>• Armar kit visual de 1 página + guion de entrevistas y agenda en universidades de Santa Cruz. | `v1.0.0-baseline` etiquetado + primeras 3–5 entrevistas agendadas. |
| **Sem 2 (22–28 Dic)** | • Instalar **Solana CLI + Anchor CLI en WSL Ubuntu** y probar `anchor build` + `anchor test` local sin depender solo de Playground.<br>• Redactar especificaciones en `docs/contrato-onchain-v2.md` *(solo diseño en docs)*. | • Participar en pruebas con usuarios reales tomando nota de fricciones UX (ej. botones, textos, Passkeys). | • Entrevistas #1–#8 con Posgrado / Carreras en Santa Cruz.<br>• Publicar **Post #1 Building in Public** (X + LinkedIn) con aprendizajes reales. | Tabla con métricas de entrevistas + Post #1 publicado. |
| **Sem 3 (29 Dic – 4 Ene)** | • Diseñar SQL v2 (`operator_passkeys`, `auth_challenges`, `domain_verifications`, `webauthn_assertion_hash`) y contrato `RootConfig` + `/.well-known/gov-vault.json`. | • Definir wireframes/mockups (`docs/wireframes/`) para flujo Passkey + verificación `.edu.bo` + estado `EXPIRADO`.<br>• Esquemas Zod/TS en `docs/`. | • Entrevistas #9–#15 + seguimiento para firmar **1–2 Cartas de Intención (LOI)** de piloto gratuito (50 certificados).<br>• **Post #2 Building in Public**. | 1–2 LOIs firmadas + spec v2 congelada. |
| **Sem 4 (5–18 Ene)** | • Validar compatibilidad local `solana-test-validator` en WSL para llegar con entorno 0-fricción al día 22. | • Documentar mapa de impacto y fixtures JSON en `docs/` *(cero código v2 antes del 22 ene 00:00, C-1)*. | • Armar estructura del **Deck** + guion completo del video de 4:00 min (historia real + métricas de entrevistas + demo + GTM).<br>• **Post #3 Building in Public**. | Entorno WSL probado + guion de video v2 aprobado. |
| **Freeze Pre-Sprint (19–21 Ene)** | • Check de cierre `v1`, preparar rama base `feat/v2-solana-latam` desde `main` (`v1.0.0-baseline`) el 22 ene a las 00:00 y llaves Devnet con SOL (C-5). | • Checklist final de pruebas Vitest base antes de abrir sprint v2. | • Registrar al 3.er integrante en Luma antes del 21 ene y alinear agenda de grabación. | Equipo 100% listo para arrancar código el 22 ene. |

---

### Fase 2 — Sprint Hackathon v2 (Vie 22 – Lun 25 Ene 2027): Ejecución Técnica y Demo 9+

| Día | Dev A (Fernando — Rust / Supabase / APIs) | Dev B (Marcelo — Next.js / WebAuthn / UX) | Dev C (Marketing / Demo / Pitch) | Hito del día |
|---|---|---|---|---|
| **Día 1 (Vie 22 Ene)** | • Implementar `RootConfig`, `VerificationTier`, `domain`, `expires_at` y `verify_issuer` + `renew_credential` en Rust/Anchor.<br>• Compilar y correr suite Anchor en WSL + desplegar en **nuevo Program ID** Devnet. | • Actualizar `codecs/pda/rpc` al layout v2 + integrar base de registro WebAuthn (**B1**). | • Actualizar capturas iniciales y redactar borrador final del `README.md` v2 con sección *Traction & Interviews*. | Contrato v2 vivo en Devnet + Passkeys funcionando en local. |
| **Día 2 (Sáb 23 Ene)** | • Implementar SQL v2 (`operator_passkeys`, `auth_challenges`, `domain_verifications`).<br>• Endpoints `verify-domain` (`/.well-known` + anti-SSRF **A3**), auth SIWS + WebAuthn (**B2/C1**). | • Compuerta biométrica en `/emitir` y `/panel` (**B2**), insignias `.edu.bo` en `/verificar` (**A5**) + estado `EXPIRADO` (**D1**) + `extractable: false` (**C3**). | • Probar flujo completo en navegador como si fuera usuario real de universidad y reportar fricciones de texto/UX. | Flujo completo E2E (Dominio + Passkey + Emisión + Expiración/Revocación) en verde. |
| **Día 3 (Dom 24 Ene)** | • Si `Must` está en verde: `OperatorAccount` (**A4**), `webauthn_assertion_hash` (**B3**), rate limiting (**C2**) y Blink (**D3b**).<br>• Suite `anchor test` + API Vitest. | • Pulir QR descargable (**D3a**), export `W3C VC` (**D2**, *Could* C-9) + verificación E2E pública contra Devnet real. | • Grabar tomas de demo limpia (verificación `.edu.bo` → Passkey → emisión → QR/verificar → alteración 1 byte → expirado/revocado). | Build productivo desplegado y tests 100% en verde. |
| **Día 4 (Lun 25 Ene — Freeze)** | • Auditoría final de secretos/logs, actualizar `README.md` con links Devnet TXs, diagrama C4 y tag `v2.0.0`. | • Merge final `feat/v2-solana-latam → main` (C-5), smoke test en incógnito sobre URL pública tras el último deploy. | • Edición final del video (4:00–4:30 min), carga de slides/LOIs anonimizadas y entrega oficial mínimo 2h antes de las 23:59. | Entrega final validada (`README` autoexplicativo + demo fluida + tracción). |

---

## 3. Regla de Oro para No Perder Foco en Enero

1. **No inflar la demo:** El día de la presentación muestran **1 historia continua** (*Universidad/Posgrado en Santa Cruz verificada por `.edu.bo` → operador aprueba con TouchID/Windows Hello → emite certificado con expiración y QR → empresa verifica en `/verificar` en 3 segundos → revocación en vivo*).
2. **Solo entra lo que se ve o se audita:** Si una feature compleja (como `secp256r1` custom en Anchor o `2-de-2` multisig) amenaza con consumir todo el Día 2, se prioriza mantener el flujo estable con **WebAuthn gate + `RootConfig` + DNS verification + `expires_at`**.
