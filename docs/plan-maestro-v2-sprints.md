# Plan Maestro v2: NeX_GEn Gov-Credential Vault
**Objetivo:** Evolucionar el MVP de Dev3pack (`v1.0.0`) a una plataforma GovTech institucional lista para pilotos reales (`v2.0.0`) rumbo a la **Solana Latam Hackathon (22–25 de enero de 2027)**.  
**Equipo:** Fernando (Web3 / Rust / Backend), Marcelo (Frontend / Criptografía / QA) y 3.er Integrante (Producto / Marketing / Storytelling).  
**Cambio del 28 dic 2026:** por ahora el equipo es de **dos** (Fernando y Marcelo). El reparto de las tareas del 3.er integrante y las metas provisionales de tracción están en [`plan-marcelo-v2.md`](plan-marcelo-v2.md#equipo-provisional-de-dos-personas-desde-el-28-dic-2026) y mandan sobre este documento.  
**Base de partida (Evaluación Dev3pack):** Técnico **8.5/10** | Producto **6.6/10** (Demo & Pitch: 4.5/10).  
**Meta Solana Latam Hackathon:** Técnico **9.3+/10** | Producto **9.0+/10** | Tracción verificable (10–15 entrevistas + 1–2 LOIs en Santa Cruz).

---

## 1. Diagnóstico Arquitectónico y Correcciones al Plan Inicial

Antes de iniciar los sprints, se auditaron los riesgos estructurales del primer borrador de `v2`. Estas 5 decisiones son **innegociables** para evitar bloqueos en enero:

1. **Resolución de contradicción Multi-Operador (`A4`) vs. Firma en Wallet (`B2`):**
   - *Problema:* Proponer una sola wallet institucional sin compartir semilla mientras se exige firma en Phantom/Solflare impide que un segundo operador firme on-chain.
   - *Decisión (ADR-01):* Implementar una PDA **`OperatorAccount`** on-chain (`seeds = ["operator", issuer_pda, operator_pubkey]`). Cada operador firma con su propia wallet personal/institucional autorizada por la autoridad raíz de la universidad. Cero semillas compartidas y cero relayers centralizados.
2. **Aislamiento total de `v1` en Devnet (Sin romper producción):**
   - *Problema:* Extender `IssuerAccount` (111 bytes) y `CredentialAccount` (223 bytes) rompe la paridad Borsh y los filtros `dataSize: 223n` de la demo actual en Netlify (`3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko`).
   - *Decisión (ADR-02):* Congelar `v1` bajo el tag `v1.0.0-baseline`. Durante la hackathon (22–25 ene), desplegar `v2` bajo un **Program ID nuevo y limpio en Solana Devnet**.
3. **Eliminación de SSRF y Llave Caliente de Admin en `verify-domain` (`A3`):**
   - *Problema:* Hacer `fetch("https://<domain>/.well-known/gov-vault.json")` sin saneamiento abre vulnerabilidad SSRF; usar `RootConfig.admin` en el servidor Next.js expone el control total del contrato si se compromete el backend.
   - *Decisión (ADR-03):* Separar privilegios en `RootConfig`: `admin` (cold wallet/multisig para pausar o aprobar `FederatedRoot`) y `domain_verifier` (llave de servidor de alcance limitado únicamente a otorgar `DomainVerified`). El endpoint valida FQDN estricto, bloquea IPs privadas (RFC1918/localhost), deshabilita redirecciones fuera de HTTPS y usa `AbortSignal.timeout(5000)`.
4. **Ajuste al Calendario Real 2026–2027 y Receso Universitario:**
   - *Corrección:* En 2027, el **22 de enero es viernes** y el **25 es lunes** (límite 23:59 h). Además, las universidades de Santa Cruz entran en receso entre el 18–23 de diciembre y principios de enero.
   - *Decisión:* Concentrar la primera ola de entrevistas **esta semana (14–18 dic)** y la segunda ola del **5 al 16 de enero**.
5. **Protección de Capacidad (Regla del 25 %):**
   - *Decisión:* En el sprint de 4 días (22–25 ene), el **25 % del tiempo queda reservado exclusivamente** para pruebas automatizadas (Anchor + Vitest), auditoría de seguridad, estabilización en Devnet y producción de un video demo de 4:00–4:30 min de calidad 9+/10.

---

## 2. Arquitectura Técnica v2 (Plano de Referencia)

### 2.1. Programa Rust / Anchor (`v2` — Nuevo Program ID)

| Cuenta (PDA) | Seeds | Campos Principales | Regla de Seguridad / Propósito |
| :--- | :--- | :--- | :--- |
| **`RootConfig`** | `["config"]` | `admin: Pubkey`, `domain_verifier: Pubkey`, `paused: bool`, `bump: u8` | Singleton de gobernanza. Permite pausa de emergencia y separa privilegios de verificación DNS vs. federación. |
| **`IssuerAccount`** | `["issuer", authority]` | `authority: Pubkey`, `category: InstitutionCategory`, `name: String(64)`, `domain: String(64)`, `verification_tier: VerificationTier`, `is_active: bool`, `verified_at: i64`, `bump: u8` | `VerificationTier`: `SelfClaimed (0)`, `DomainVerified (1)`, `FederatedRoot (2)`. Impide suplantación de universidades. |
| **`OperatorAccount`** *(Should Have)* | `["operator", issuer_pda, operator]` | `issuer: Pubkey`, `operator: Pubkey`, `can_issue: bool`, `can_revoke: bool`, `is_active: bool`, `bump: u8` | Segregación de funciones estilo COBIT 2019 sin compartir frases semilla. |
| **`CredentialAccount`** | `["credential", doc_hash]` | `doc_hash: [u8; 32]` (offset 8), `issuer: Pubkey` (offset 40), `issued_by: Pubkey`, `credential_type`, `encrypted_uri: String(128)`, `status`, `issued_at: i64`, `expires_at: i64`, `revoked_at: i64`, `bump: u8` | Mantiene `issuer` en offset `40` para filtros `memcmp`. Rechaza `doc_hash == [0u8; 32]`. `expires_at == 0` indica vigencia permanente. |

### 2.2. Base de Datos Supabase (`002_v2_security_and_passkeys.sql`)
* **`operator_passkeys`:** `id`, `wallet_address`, `credential_id (UNIQUE)`, `public_key`, `counter`, `device_label`, `created_at`. RLS bloqueado a público; acceso exclusivo vía Service Role en API Routes autenticadas. **Cero datos biométricos.**
* **`auth_challenges`:** `nonce (PK)`, `wallet_address`, `purpose ('siws' | 'webauthn' | 'dns')`, `expires_at`, `used_at`. Previene ataques de repetición (*replay*).
* **`domain_verifications`:** `issuer_wallet`, `domain`, `verified_at`, `checked_url`, `status`.
* **`verification_logs` (extensión):** agregar `webauthn_assertion_hash` (hash SHA-256 de la evidencia FIDO2 para trazabilidad sin PII).

### 2.3. Contratos de API y Seguridad Cliente
* **`POST /api/auth/challenge`:** Genera `nonce` de 32 bytes con TTL de 60s.
* **`POST /api/issuers/verify-domain`:** Exige SIWS (firma Ed25519 del `nonce`), valida FQDN + anti-SSRF, lee `https://<domain>/.well-known/gov-vault.json` y dispara `verify_issuer(DomainVerified)` con `domain_verifier`.
* **`POST /api/webauthn/register/*` y `/authenticate/*`:** Flujo FIDO2 con `@simplewebauthn/server` + `@simplewebauthn/browser`. Al autenticar, emite un token efímero de un solo uso (TTL 60s) ligado al `doc_hash`.
* **`POST /api/credentials/upload`:** Valida `Content-Length` antes de leer el buffer, exige SIWS + token WebAuthn consumible una sola vez.
* **Criptografía Cliente (`/boveda`):** Importar la clave AES del fragmento `#k=` con `extractable = false` y uso exclusivo `["decrypt"]`.

### 2.4. Marco de Cumplimiento y Estándares (Documentación y Narrativa)
* **Seguridad y Privacidad:** Zero-PII, ISO/IEC 27001 (seguridad), ISO/IEC 27701 (privacidad), FIDO2 / WebAuthn, OWASP ASVS Nivel 2, Solana Sealevel Attacks.
* **Gobernanza y Estándares:** COBIT 2019 (segregación de funciones y auditoría), W3C Verifiable Credentials 2.0 (interoperabilidad).
* **Marco Bolivia:** Alineado a principios de interoperabilidad de **AGETIC** y firma/certificación digital (**Ley 164 / ATT-ADSIB**). *(ASFI y APS se posicionan únicamente como verticales de expansión Fase 3, fuera del piloto universitario).*

---

## 3. Backlog Priorizado (MoSCoW) para Antigravity

| ID | Tarea | Prioridad | Responsable | Sprint | Dependencia |
| :--- | :--- | :---: | :--- | :---: | :--- |
| **PRE-01** | Actualizar `README.md` v1 (links reales, captura `/verificar`, diagrama C4) y crear tag `v1.0.0-baseline`. | Must | Fernando | Sprint 0 | — |
| **PRE-02** | Verificar demo v1 en Netlify con 2 PDFs de prueba (válido y alterado en 1 carácter) para entrevistas. | Must | Marcelo | Sprint 0 | — |
| **PRE-03** | Ejecutar 10–15 entrevistas en Posgrado/Carreras (Santa Cruz) y cerrar 1–2 LOIs firmadas con sello. | Must | 3.er Int. + Equipo | Sprint 0 & 2 | PRE-02 |
| **PRE-04** | Publicar 3 avances semanales (*Building in Public* en X y LinkedIn) y guardar enlaces para `README`. | Must | 3.er Integrante | Sprint 0–2 | PRE-03 |
| **PRE-05** | Instalar Solana CLI + Anchor CLI en WSL Ubuntu y validar `anchor test` local sin Playground. | Must | Fernando | Sprint 1 | PRE-01 |
| **PRE-06** | Redactar especificación binaria `docs/contrato-onchain-v2.md` y wireframes de Passkey/Expiración. | Must | Fernando + Marcelo | Sprint 1 | PRE-05 |
| **PRE-07** | Inscripción individual en Luma (3 integrantes) + Deck (4 slides) + Guion de video (4:00 min). | Must | 3.er Integrante | Sprint 2 | PRE-03 |
| **A1** | Implementar `RootConfig` PDA (`admin`, `domain_verifier`, `paused`) en Rust/Anchor v2. | Must | Fernando | Sprint 3 (D1) | PRE-06 |
| **A2** | Extender `IssuerAccount` (`domain`, `verification_tier`, `verified_at`) + instrucción `verify_issuer`. | Must | Fernando | Sprint 3 (D1) | A1 |
| **A3** | Endpoint `POST /api/issuers/verify-domain` con SIWS y protección anti-SSRF. | Must | Fernando | Sprint 3 (D2) | A2 |
| **A5** | Insignias de confianza en `/verificar` (`Dominio .edu.bo verificado` / `Federado` / `No verificado`). | Must | Marcelo | Sprint 3 (D2) | A2 |
| **B1** | Registro de Passkeys FIDO2 en `/panel` + tabla `operator_passkeys` con RLS. | Must | Marcelo + Fernando | Sprint 3 (D1–2) | PRE-06 |
| **B2** | Compuerta biométrica obligatoria (WebAuthn + nonce 60s) antes de emitir o revocar. | Must | Marcelo + Fernando | Sprint 3 (D2) | B1 |
| **C1** | Autenticación SIWS + validación `Content-Length` en `POST /api/credentials/upload`. | Must | Fernando | Sprint 3 (D2) | B2 |
| **C3** | Llaves AES con `extractable = false` en `/boveda`. | Must | Marcelo | Sprint 3 (D2) | — |
| **C4** | Guard `doc_hash != [0u8; 32]` en Rust + suite `anchor test` completa para v2. | Must | Fernando | Sprint 3 (D1) | A1 |
| **D1** | Campo `expires_at` + instrucción `renew_credential` en Rust + estado `EXPIRADO` en `/verificar`. | Must | Fernando + Marcelo | Sprint 3 (D1–2) | A1 |
| **A4** | PDA `OperatorAccount` on-chain para multi-operador sin compartir semilla. | Should | Fernando | Sprint 3 (D3) | Must en verde |
| **B3** | Guardar `webauthn_assertion_hash` en logs de auditoría (sin PII). | Should | Fernando | Sprint 3 (D3) | B2 |
| **C2** | Rate limiting por IP/wallet y saneamiento de errores `500` en APIs. | Should | Fernando | Sprint 3 (D3) | C1 |
| **D3a** | Generación y descarga de código QR verificable en `/emitir`. | Should | Marcelo | Sprint 3 (D3) | D1 |
| **D2** | Exportación de credencial en formato JSON compatible con W3C VC 2.0 en `/boveda`. | Could | Marcelo | Sprint 3 (D3) | Should en verde |
| **D3b** | Endpoint Solana Actions / Blink `/api/actions/verify/[doc_hash_hex]`. | Could | Fernando | Sprint 3 (D3) | Should en verde |
| **B4** | Verificación `secp256r1` on-chain, integraciones ASFI/APS/AGETIC real o Solana Mobile. | Won't | — | Fuera de alcance | — |

---

## 4. Planificación por Sprints (14 Dic 2026 – 25 Ene 2027)

> **Regla de cumplimiento de la Hackathon:** Ningún archivo de código fuente de `v2` se escribe antes de las 00:00 del **viernes 22 de enero de 2027**. Todo lo previo es documentación, validación de usuarios, entorno local y preparación.

### Sprint 0: Cierre v1 y Ventana Universitaria (Lun 14 – Vie 18 Dic 2026)
* **Objetivo:** Aprovechar la última semana activa de universidades en Santa Cruz antes del receso y congelar `v1.0.0-baseline`.
* **Fernando:** Actualizar `README.md` v1 con links reales y diagrama C4; etiquetar `v1.0.0-baseline` en `main`; agendar 5 entrevistas.
* **Marcelo:** Validar demo v1 en Netlify en modo incógnito con 2 PDFs de prueba; armar hoja compartida de métricas; agendar 5 entrevistas.
* **3.er Integrante:** Inscribirse en Luma; ejecutar 6–8 entrevistas junto al equipo; publicar **Post #1 Building in Public**.
* **Entregable:** Tag `v1.0.0-baseline` + tabla con primeras 6–8 entrevistas + Post #1 publicado.

### Sprint 1: Entorno WSL y Plano Técnico v2 (Sáb 19 Dic 2026 – Dom 4 Ene 2027)
* **Objetivo:** Eliminar riesgos de entorno (sin depender de Solana Playground) y congelar contratos binarios en documentación.
* **Fernando:** Instalar Solana CLI + Anchor CLI en WSL Ubuntu; correr `anchor test` sobre `v1` localmente; redactar `docs/contrato-onchain-v2.md`.
* **Marcelo:** Diseñar wireframes de flujo Passkey, insignia `.edu.bo` y estado `EXPIRADO`; definir esquemas Zod/TS de `v2` en docs.
* **3.er Integrante:** Sintetizar hallazgos de entrevistas de diciembre; publicar **Post #2 Building in Public** (Zero-PII + Passkeys).
* **Entregable:** WSL 100 % operativo + `docs/contrato-onchain-v2.md` aprobado + Post #2 publicado.

### Sprint 2: Tracción, LOIs y Freeze Pre-Hackathon (Lun 5 – Jue 21 Ene 2027)
* **Objetivo:** Cerrar tracción verificable (LOIs) y dejar todo listo para arrancar código el viernes 22 a las 00:00.
* **Fernando:** Verificar `solana-test-validator`, fondear wallets Devnet, preparar SQL `002_v2_security_and_passkeys.sql` en borrador y confirmar que todos estén inscritos en Luma antes del 21 ene.
* **Marcelo:** Verificar que `yarn vitest run` base pase en <10s; preparar PDFs ficticios institucionales para la demo final.
* **3.er Integrante:** Ejecutar segunda ola de entrevistas (meta: 10–15 totales) y firmar **1–2 LOIs** con sello/correo institucional; publicar **Post #3**; cerrar Deck (4 slides) y guion de video (4:00 min).
* **Entregable:** 1–2 LOIs firmadas + guion aprobado + entorno 0-fricción.

### Sprint 3: Hackathon Solana Latam v2 (Vie 22 Ene 00:00 – Lun 25 Ene 23:59)
* **Día 1 (Vie 22 Ene):**
  - *Fernando:* Implementar `A1`, `A2`, `C4`, `D1` en Rust/Anchor, compilar en WSL, correr `anchor test` y desplegar en **nuevo Program ID** Devnet.
  - *Marcelo:* Actualizar `codecs.ts`, `pda.ts`, `rpc.ts` al nuevo layout v2 + pruebas unitarias + base de `B1` (Passkeys).
  - *3.er Integrante:* Redactar sección *Traction & Interviews* del `README` v2 y validar textos de interfaz.
* **Día 2 (Sáb 23 Ene):**
  - *Fernando:* Aplicar SQL v2 + endpoints `A3` (`verify-domain` anti-SSRF), `B1/B2` (WebAuthn server) y `C1` (SIWS + upload guard) + tests API.
  - *Marcelo:* Integrar compuerta biométrica `B2` en `/emitir` y `/panel`, insignias `A5` y estado `EXPIRADO` (`D1`) en `/verificar`, y `C3` (`extractable: false`) en `/boveda`.
  - *3.er Integrante:* Probar flujo completo como usuario universitario y reportar fricciones de copy/UX.
* **Día 3 (Dom 24 Ene — Tope de Features + 25 % QA):**
  - *Fernando:* Si Must Have está en verde al mediodía, implementar `A4` (`OperatorAccount`), `B3` y `C2`. Correr suite completa `anchor test` + Vitest.
  - *Marcelo:* Implementar `D3a` (QR descargable) y pruebas E2E en URL pública contra Devnet real.
  - *3.er Integrante:* Grabar todas las tomas de pantalla de la demo (verificación `.edu.bo` → Passkey → emisión → QR/verificar → alteración 1 byte → expirado/revocado).
* **Día 4 (Lun 25 Ene — Freeze y Entrega):**
  - *Fernando:* Auditoría final de secretos/logs, actualizar `README.md` con links de TXs en Solana Explorer, diagrama C4 y tag `v2.0.0`.
  - *Marcelo:* Merge final `feat/v2-solana-latam → main` y smoke test en incógnito tras el último deploy.
  - *3.er Integrante:* Edición final del video (4:00–4:30 min), carga de slides/LOIs anonimizadas y envío oficial **mínimo 2 horas antes de las 23:59**.

---

## 5. Criterios de Calidad (DoR, DoD y Gherkin)

### Definición de Listo (DoR — Antes del 21 Ene)
- [ ] Layout binario (`state.rs` ↔ `codecs.ts`) acordado y documentado.
- [ ] Criterios Gherkin definidos para cada historia `Must Have`.
- [ ] Entorno WSL + Devnet + Supabase listos sin bloqueos.

### Definición de Hecho (DoD — Para cerrar cada tarea en Sprint 3)
- [ ] Code review cruzado (cero `any`, cero `catch` vacíos, cero secretos en código).
- [ ] Comandos en verde: `anchor test`, `yarn vitest run`, `yarn tsc --noEmit`, `yarn lint`, `yarn build`.
- [ ] Test de regresión añadido por cada control de seguridad (SSRF, replay de nonce, `doc_hash` nulo, `extractable: false`).

### Escenarios Gherkin Clave

```gherkin
Escenario: Verificación de dominio institucional sin intervención manual (A3/A5)
  Dado una IssuerAccount en estado SelfClaimed y un archivo /.well-known/gov-vault.json válido en su dominio .edu.bo
  Cuando el emisor firma un nonce SIWS vigente y llama a POST /api/issuers/verify-domain
  Entonces el servidor valida que el dominio no resuelve a IPs privadas ni redirige fuera de HTTPS
  Y ejecuta verify_issuer(DomainVerified) on-chain con domain_verifier
  Y /verificar muestra la insignia "Dominio .edu.bo verificado"

Escenario: Compuerta biométrica Zero-PII al emitir o revocar (B1/B2/C1)
  Dado un operador con Passkey registrado en operator_passkeys (sin datos biométricos)
  Cuando intenta emitir un PDF en /emitir
  Entonces el navegador exige validación biométrica local (TouchID/FaceID/Windows Hello) sobre un reto de 60s
  Y solo tras validar la aserción en servidor se habilita POST /api/credentials/upload y la firma en Solana

Escenario: Verificación de credencial expirada (D1)
  Dado una CredentialAccount activa con expires_at menor al reloj actual de Solana
  Cuando un tercero arrastra el PDF original en /verificar sin conectar wallet
  Entonces la interfaz muestra el estado "EXPIRADO" con la fecha de vencimiento y el enlace a Solana Explorer
```

---

## 6. Playbook de Validación en Santa Cruz (Sprint 0 y Sprint 2)

### 6.1. Mensaje de WhatsApp Corregido (Preciso y Directo)
```text
Hola [Nombre / Ing. / Lic.], ¿cómo está? Soy [Tu Nombre], desarrollador en Santa Cruz. Con mi equipo recibimos mención para incubadora en la Dev3pack Global Hackathon con una herramienta para emitir y verificar certificados digitales universitarios al instante (sin trámites manuales ni exponer datos personales del estudiante).

No estamos vendiendo nada todavía: estamos entrevistando a 10 responsables de posgrado y carrera para entender cómo validan hoy sus certificados y constancias. ¿Tendría 10 minutos esta semana (Zoom o presencial) para mostrarle la demo en vivo con un PDF de prueba y escuchar su feedback?
```

### 6.2. Reglas de la Entrevista (10 min — Estilo *The Mom Test*)
* **En vivo, el entrevistado solo toca `/verificar`** (con un PDF válido y uno alterado en 1 carácter). Nunca lo lleves a `/emitir` para evitar fricción de wallets.
* **4 métricas obligatorias a registrar en la hoja compartida:**
  1. Certificados/constancias emitidos por semestre.
  2. Tiempo actual para responder una solicitud de verificación externa.
  3. Casos reportados de alteración, reimpresión o reposición.
  4. Número de personas que aprueban/firman hoy antes de entregar el certificado.
* **Preguntas sin jerga técnica:**
  - *"Si hoy les propusieran verificar certificados en línea, ¿qué preocupaciones de privacidad o requisitos de Sistemas tendrían que cumplirse?"*
  - *"Hoy, ¿quiénes aprueban un certificado antes de entregarlo? Si esa aprobación pudiera hacerse con huella o reconocimiento facial desde su celular o PC institucional, ¿encajaría en su rutina?"*

### 6.3. Plantilla de Carta de Intención (LOI — Lista para Firmar)
```text
CARTA DE INTENCIÓN DE PRUEBA PILOTO (SIN COSTO NI COMPROMISO COMERCIAL)

Santa Cruz de la Sierra, ___ de ____________ de 2026

Por medio de la presente, [Nombre de la Carrera / Unidad de Posgrado / Instituto] de
[Nombre de la Universidad] expresa su interés en participar en un piloto técnico gratuito
con el equipo de NeX_GEn Gov-Credential Vault durante el primer trimestre de 2027.

Alcance del piloto:
- Emisión de prueba de hasta 50 certificados académicos digitales con verificación pública instantánea.
- Arquitectura Zero-PII (sin publicación de datos personales de estudiantes en redes públicas).
- Sin costo económico ni obligación de contratación posterior para la institución.
- La unidad autoriza referenciar su participación en este piloto en presentaciones académicas y tecnológicas.

Firma y sello de la unidad: ___________________________________
Nombre y cargo: ______________________________________________
Correo institucional: ________________________________________
```

---

## 7. Guía de Operación en Antigravity y Git

1. **Estructura de ramas y trazabilidad:**
   - `main` → congelado en `v1.0.0-baseline` antes del 21 de enero.
   - `feat/v2-solana-latam` → creada el 22 de enero a las 00:00; todos los PRs de `Sprint 3` entran aquí y se fusionan a `main` el 25 de enero con tag `v2.0.0`.
2. **Skills recomendados (Máximo 3 para evitar dispersión):**
   - `anthropics/financial-services@pitch-deck` (estructura de slides).
   - `coreyhaines31/marketingskills@copywriting` (textos de portada y `README`).
   - `anthropics/skills@canvas-design` (diagramas C4 e infografías Zero-PII).
3. **Regla para agentes de código en Antigravity:**
   - Cargar siempre este documento (`docs/plan-maestro-v2-sprints.md`) como contexto antes de pedir una tarea.
   - Ejecutar una tarea del backlog a la vez (`A1`, `A2`, `B1`...) exigiendo pruebas automatizadas antes de pasar a la siguiente.