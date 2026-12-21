# Plan de Marcelo — v2 (Solana Latam Hackathon)

> Fuente: [`plan-maestro-v2-sprints.md`](plan-maestro-v2-sprints.md). Este documento extrae **todo lo que le toca a Marcelo** (Frontend / Criptografía / QA) y lo divide en **hitos → subtareas**, cada una con criterios de aceptación (CA) y Definition of Done (DoD).

- **Periodo:** 14 dic 2026 – 25 ene 2027.
- **Regla de la hackathon:** **ningún archivo de código fuente v2 antes del viernes 22 ene 2027, 00:00.** Los hitos 0–2 son solo documentación, validación y preparación. El hito 3 se planifica ahora y se ejecuta durante la hackathon.
- **Prioridad:** Must / Should / Could (MoSCoW, como en el plan maestro).
- **Estado:** `[ ]` pendiente · `[~]` en curso · `[x]` hecho. Se marca aquí mismo.

## DoD general (aplica a todas las subtareas)

**Documentos (hitos 0–2)**
- [ ] El archivo está en `docs/` (o el enlace al recurso externo está anotado aquí) y se enlaza desde la subtarea.
- [ ] Si toca el contrato con la Capa 2/3, lo revisó Fernando (comentario o aprobación en el PR).
- [ ] No contiene PII real ni secretos (llaves, `.env.local`, service role).
- [ ] El estado de la subtarea se actualizó en este archivo y en la tabla resumen.

**Código (solo hito 3)**
- [ ] `yarn lint`, `yarn typecheck`, `yarn vitest run` y `yarn build` en verde (en `web/`).
- [ ] Un test de regresión por cada control de seguridad que se agregue.
- [ ] Cero `any`, cero `catch` vacíos y cero secretos en el código.
- [ ] Code review cruzado con Fernando antes del merge a `feat/v2-solana-latam`.
- [ ] Commits y PR sin atribuciones automáticas.

---

## Hito 0 — Cierre v1 y demo para entrevistas (Sprint 0)

**Objetivo:** dejar la demo v1 lista para las entrevistas en Santa Cruz.
**Fecha límite:** 18 dic 2026 según el plan maestro. **Atrasado: cerrar esta semana.**
**Salida del hito:** demo validada + kit de entrevista + hoja de métricas.

### M0.1 · Validar la demo v1 en Netlify (PRE-02) — Must
- **Entregable:** registro corto de la prueba en `docs/demo/validacion-v1.md` (fecha, URL, navegador, resultado, capturas).
- **CA:**
  ```gherkin
  Dado la URL pública de Netlify abierta en modo incógnito
  Cuando arrastro el PDF de prueba válido en /verificar
  Entonces veo "VÁLIDO", el emisor, la fecha y el enlace a Solana Explorer (Devnet)
  Cuando arrastro el mismo PDF alterado en 1 carácter
  Entonces veo "ALTERADO / NO REGISTRADO"
  ```
  - [ ] Funciona en escritorio y en móvil.
  - [ ] Sin errores en la consola del navegador.
  - [ ] No pide conectar wallet en `/verificar`.
- **DoD:** DoD general + capturas guardadas para el README.
- **Depende de:** URL de Netlify desplegada con `NEXT_PUBLIC_USE_MOCKS=false`.

### M0.2 · Kit de demo para entrevistas — Must
- **Entregable:** 2 PDFs de prueba (válido y alterado en 1 carácter) y un guion de 2 min en `docs/demo/guion-entrevista.md`.
- **CA:**
  - [ ] El PDF válido está emitido on-chain en Devnet y verifica VÁLIDO.
  - [ ] Los PDFs no contienen datos personales reales.
  - [ ] El guion sigue el Mom Test: el entrevistado **solo toca `/verificar`**, nunca `/emitir`.
  - [ ] El guion incluye las 2 preguntas sin jerga del plan maestro (§6.2).
- **DoD:** DoD general.
- **Depende de:** M0.1.

### M0.3 · Hoja de métricas y agenda — Must
- **Entregable:** hoja compartida (enlace anotado aquí) + 5 entrevistas agendadas.
- **CA:**
  - [ ] Columnas para las 4 métricas obligatorias: certificados por semestre, tiempo de respuesta a verificaciones externas, casos de alteración/reimpresión/reposición y número de personas que aprueban.
  - [ ] Columnas de fecha, unidad/carrera, cargo y siguiente paso (¿LOI?), sin datos de contacto personales en la hoja pública.
  - [ ] 5 entrevistas con fecha (primera ola, o segunda ola del 5–16 ene si ya entró el receso).
- **DoD:** DoD general.

### M0.4 · Tag `v1.0.0-baseline` (apoyo a PRE-01) — Must
- **Entregable:** tag en `main`. Lo crea Fernando; Marcelo verifica.
- **CA:**
  - [ ] El tag `v1.0.0-baseline` existe en `origin` (al 21 dic **todavía no existe**).
  - [ ] Apunta al commit que está desplegado en Netlify.
- **DoD:** el tag aparece con `git ls-remote --tags origin`.

---

## Hito 1 — Plano técnico del cliente v2 (Sprint 1)

**Objetivo:** congelar en documentos lo que el cliente necesita para v2.
**Fechas:** 19 dic 2026 – 4 ene 2027.
**Salida del hito:** wireframes aprobados + esquemas de cliente v2 + Gherkin de las historias Must.

### M1.1 · Wireframes Passkey, insignias y EXPIRADO (PRE-06) — Must
- **Entregable:** wireframes (Figma, Excalidraw o imágenes en `docs/wireframes/`) para:
  1. **Registro de Passkey** en `/panel`: sin passkey → registrar → registrado (con etiqueta de dispositivo).
  2. **Compuerta biométrica** antes de emitir (`/emitir`) y revocar (`/panel`): reto de 60 s → aserción OK → se habilita la firma en la wallet.
  3. **Insignias A5** en `/verificar`: `Dominio .edu.bo verificado`, `Federado` y `No verificado`.
  4. **Estado `EXPIRADO`** en `/verificar`: con la fecha de vencimiento y el enlace a Explorer.
- **CA:**
  - [ ] Cada pantalla cubre estados de carga, éxito y error (passkey cancelada, reto expirado, navegador sin WebAuthn, sin passkey registrada).
  - [ ] Hay versión móvil de `/verificar`, que es lo que usan los entrevistados.
  - [ ] Los textos están en español, sin jerga técnica ("huella o reconocimiento facial", no "aserción FIDO2").
  - [ ] Se distingue a simple vista `EXPIRADO` (vencida) de `REVOCADO` (anulada por el emisor).
  - [ ] Los aprobó el equipo (Fernando y el 3.er integrante).
- **DoD:** DoD general + enlace a los wireframes en este archivo.

### M1.2 · Esquemas Zod/TS del cliente v2 (en docs) — Must
- **Entregable:** `docs/esquemas-cliente-v2.md` con tipos TS y esquemas Zod **como documentación** (sin tocar `web/src` hasta el 22 ene).
- **Contenido mínimo:**
  - Enums: `VerificationTier` (`SelfClaimed=0`, `DomainVerified=1`, `FederatedRoot=2`) y `CredentialStatus` / `VerificationResult` con `EXPIRADO`.
  - Cuentas: `RootConfig`, `IssuerAccountV2` (`domain`, `verification_tier`, `verified_at`), `OperatorAccount` y `CredentialAccountV2` (`issued_by`, `expires_at`, `revoked_at`; `expires_at == 0` = permanente).
  - Payloads de API: `POST /api/auth/challenge`, `/api/webauthn/register/*`, `/api/webauthn/authenticate/*`, `POST /api/issuers/verify-domain` y `POST /api/credentials/upload` con el token WebAuthn de un solo uso.
- **CA:**
  - [ ] Cada campo coincide 1:1 con `docs/contrato-onchain-v2.md` (tipo, tamaño, offset y orden Borsh).
  - [ ] `CredentialAccountV2.issuer` sigue en el offset 40.
  - [ ] Cada payload indica su TTL (nonce 60 s, token 60 s) y sus códigos de error (`400/401/403/409/410/413`).
- **DoD:** DoD general + revisado por Fernando.
- **Depende de:** borrador de `docs/contrato-onchain-v2.md` (Fernando, PRE-06).

### M1.3 · Revisión cliente de `contrato-onchain-v2.md` — Must
- **Entregable:** comentarios en el PR del contrato v2 de Fernando.
- **CA (checklist de revisión):**
  - [ ] Seeds de las 4 PDAs: `config`, `issuer`, `operator` y `credential`.
  - [ ] Tamaño (`dataSize`) nuevo de `CredentialAccount` e `IssuerAccount` (hoy 223 y 111 bytes).
  - [ ] Discriminadores de cuentas e instrucciones nuevas (`verify_issuer`, `renew_credential` y las de operador).
  - [ ] Orden de cuentas de cada instrucción que firma el cliente (`issue`, `revoke`, `renew`).
  - [ ] El Program ID v2 es nuevo y distinto de `3Z5F3Gtx…` (ADR-02).
  - [ ] Guard `doc_hash != [0u8; 32]` documentado (C4) con su código de error.
- **DoD:** comentarios resueltos y PR aprobado.

### M1.4 · Gherkin de las historias Must del cliente — Must
- **Entregable:** sección "Gherkin" en `docs/esquemas-cliente-v2.md` (o archivo aparte) con escenarios para **A5, B1 (cliente), B2 (cliente), C3 y D1 (cliente)**.
- **CA:**
  - [ ] Al menos un escenario feliz y uno de error por historia.
  - [ ] Reutiliza los 3 escenarios clave del plan maestro (§5) sin contradecirlos.
  - [ ] Cada escenario se puede convertir directamente en un test de Vitest o E2E.
- **DoD:** DoD general. Cuenta para el DoR.

---

## Hito 2 — Freeze pre-hackathon y DoR (Sprint 2)

**Objetivo:** llegar al 22 ene sin bloqueos de entorno ni decisiones abiertas.
**Fechas:** 5 – 21 ene 2027.
**Salida del hito:** checklist DoR en verde.

### M2.1 · Suite base rápida y en verde — Must
- **CA:**
  - [ ] `yarn vitest run` sobre `main` termina en **< 10 s**. Medido el 21 dic: ≈2,7 s, 149 tests.
  - [ ] `yarn lint`, `yarn typecheck` y `yarn build` en verde sobre `main`.
- **DoD:** resultado anotado aquí con fecha y commit.

### M2.2 · PDFs ficticios institucionales para la demo final — Must
- **Entregable:** set de PDFs de una universidad ficticia: uno válido, uno alterado, uno para revocar y uno para el caso `EXPIRADO` (vencimiento corto).
- **CA:**
  - [ ] Ningún PDF tiene nombres, CI ni datos reales.
  - [ ] Cubren las tomas del video (§4, Día 3): `.edu.bo` → Passkey → emisión → QR/verificar → alteración de 1 byte → expirado/revocado.
- **DoD:** DoD general.

### M2.3 · Mapa de impacto v2 en el cliente — Must
- **Entregable:** sección en `docs/esquemas-cliente-v2.md` con lo que se toca el Día 1:
  - `web/src/lib/solana/codecs.ts`: layouts v2 y discriminadores.
  - `web/src/lib/solana/pda.ts`: PDAs `config` y `operator`.
  - `web/src/lib/solana/rpc.ts`: `CREDENTIAL_ACCOUNT_SIZE = 223n` → nuevo tamaño, y filtros `memcmp`.
  - `web/src/lib/solana/config.ts`: `DEPLOYED_PROGRAM_ID` → Program ID v2.
  - `web/src/types/credential.ts`, `web/src/lib/solana/mock.ts` y `instructions/*`.
- **CA:**
  - [ ] Decisión tomada y anotada: **Codama** (cliente generado del IDL v2) o codecs manuales.
  - [ ] Lista de tests existentes que cambiarán (p. ej. `rpc.test.ts` comprueba `223n`).
- **DoD:** DoD general.

### M2.4 · Entorno cero fricción — Must
- **CA:**
  - [ ] `.env.example` v2 redactado: nuevas variables (Program ID v2, RP ID/origin de WebAuthn), sin valores secretos.
  - [ ] Wallets de prueba en Devnet con fondos, coordinadas con Fernando.
  - [ ] Dependencias candidatas revisadas: versión, licencia y `yarn npm audit` (`@simplewebauthn/browser`). Se instalan el 22 ene, no antes.
  - [ ] Supabase de desarrollo accesible desde local.
- **DoD:** DoD general.

### M2.5 · Apoyo a la 2.ª ola de entrevistas y al guion — Should
- **CA:**
  - [ ] La demo `/verificar` funciona en cada entrevista agendada (5–16 ene).
  - [ ] Textos de interfaz revisados con el guion del video del 3.er integrante.
- **DoD:** métricas cargadas en la hoja de M0.3.

### ✅ Checklist DoR (gate del 21 ene)
- [ ] Layout binario `state.rs ↔ codecs.ts` acordado y documentado (M1.2, M1.3).
- [ ] Gherkin de cada historia Must del cliente (M1.4).
- [ ] Entorno WSL/Devnet/Supabase sin bloqueos (M2.4).
- [ ] Wireframes aprobados (M1.1).
- [ ] PDFs de demo listos (M2.2).

---

## Hito 3 — Hackathon (Sprint 3, 22–25 ene) · se ejecuta desde el 22 ene

**Objetivo:** cliente v2 completo, probado y desplegado.
**Regla del 25 %:** el Día 3 por la tarde y el Día 4 se reservan a QA, estabilización y demo. Rama de trabajo: `feat/v2-solana-latam`.

### Día 1 — viernes 22 ene

**M3.1 · Capa Solana del cliente al layout v2 — Must**
- **CA:**
  - [ ] `codecs.ts`, `pda.ts` y `rpc.ts` decodifican las cuentas v2 del nuevo Program ID.
  - [ ] Tests unitarios con fixtures Borsh v2.
  - [ ] `listByIssuer` filtra con el nuevo `dataSize` y `memcmp` offset 40.
- **DoD:** DoD general.
- **Depende de:** A1/A2/C4/D1 desplegados por Fernando.

**M3.2 · Base de registro de Passkey (B1, cliente) — Must**
- **CA:**
  - [ ] `/panel` registra una passkey con `@simplewebauthn/browser` contra `/api/webauthn/register/*`.
  - [ ] Muestra la etiqueta del dispositivo.
  - [ ] Ningún dato biométrico sale del dispositivo.
- **DoD:** DoD general + test del flujo con el servidor simulado.

### Día 2 — sábado 23 ene

**M3.3 · Compuerta biométrica (B2, cliente) — Must**
- **CA:**
  ```gherkin
  Dado un operador con passkey registrada
  Cuando intenta emitir en /emitir o revocar en /panel
  Entonces el navegador exige validación biométrica sobre un reto de 60 s
  Y solo tras validar la aserción en el servidor se habilitan el upload y la firma en Solana
  ```
  - [ ] Si el reto expira o se cancela, no se sube nada ni se pide firma.
- **DoD:** DoD general + test de regresión para "token reutilizado → rechazado".

**M3.4 · Insignias de confianza (A5) — Must**
- **CA:**
  - [ ] `/verificar` muestra `Dominio .edu.bo verificado`, `Federado` o `No verificado` según `verification_tier`.
  - [ ] Un emisor `SelfClaimed` nunca muestra la insignia verde.
- **DoD:** DoD general.

**M3.5 · Estado `EXPIRADO` (D1, cliente) — Must**
- **CA:**
  - [ ] Si `expires_at != 0` y es menor que el reloj de Solana, se muestra `EXPIRADO` con la fecha de vencimiento y el enlace a Explorer.
  - [ ] Con `expires_at == 0`, la credencial es permanente.
  - [ ] La bóveda también refleja el estado.
- **DoD:** DoD general + tests de borde (`expires_at == 0`, igual a ahora, pasado y futuro).

**M3.6 · Llave AES no extraíble en `/boveda` (C3) — Must**
- **Situación actual:** `importKeyB64u` (`web/src/lib/crypto/index.ts`) importa con `extractable = true` y usos `["encrypt","decrypt"]`.
- **CA:**
  - [ ] La bóveda importa la llave con `extractable = false` y solo `["decrypt"]`.
  - [ ] La emisión sigue pudiendo exportar la llave que genera, para el enlace `#k=`.
  - [ ] Test de regresión: `crypto.subtle.exportKey` sobre la llave de la bóveda falla, y `encrypt` falla.
- **DoD:** DoD general.

### Día 3 — domingo 24 ene (tope de features + QA)

**M3.7 · QR descargable (D3a) — Should**
- **Situación actual:** el QR ya se muestra en `IssueSuccess.tsx`, pero no se puede descargar.
- **CA:**
  - [ ] Botón "Descargar QR" que baja un PNG.
  - [ ] Al escanearlo, abre `/boveda#c=…&k=…` y verifica.
  - [ ] La llave solo viaja en el fragmento.
- **DoD:** DoD general.
- **Depende de:** M3.5.

**M3.8 · E2E en la URL pública contra Devnet real — Must (QA)**
- **CA:**
  - [ ] Flujo completo en incógnito: verificar `.edu.bo` → Passkey → emitir → QR/verificar → alterar 1 byte → revocar → expirado.
  - [ ] Sin errores en la consola.
  - [ ] La llave `k` no aparece en ninguna petición de red.
- **DoD:** informe con capturas y links de TX en Explorer.

**M3.9 · Exportar W3C VC 2.0 en `/boveda` (D2) — Could**
- Solo si todo lo Should está en verde.
- **CA:**
  - [ ] Descarga un JSON válido según el modelo de datos VC 2.0, sin PII.
  - [ ] Referencia el `doc_hash` y la PDA on-chain.
- **DoD:** DoD general.

### Día 4 — lunes 25 ene (freeze y entrega)

**M3.10 · Merge final y smoke test — Must**
- **CA:**
  - [ ] PR `feat/v2-solana-latam → main` mergeado con todo el DoD en verde.
  - [ ] Smoke test en incógnito sobre el último deploy de Netlify.
  - [ ] Todo listo **mínimo 2 h antes de las 23:59** para el envío.
- **DoD:** tag `v2.0.0` creado (con Fernando).

---

## Tabla resumen

| ID | Subtarea | Backlog | Hito | Prioridad | Fecha límite | Depende de | Estado |
|---|---|---|---|:-:|---|---|:-:|
| M0.1 | Validar demo v1 en Netlify | PRE-02 | 0 | Must | 18 dic (atrasado) | Deploy Netlify | [ ] |
| M0.2 | Kit de demo (PDFs + guion) | PRE-02/03 | 0 | Must | 18 dic (atrasado) | M0.1 | [ ] |
| M0.3 | Hoja de métricas + 5 entrevistas | PRE-03 | 0 | Must | 18 dic (atrasado) | — | [ ] |
| M0.4 | Verificar tag `v1.0.0-baseline` | PRE-01 | 0 | Must | 18 dic (atrasado) | Fernando | [ ] |
| M1.1 | Wireframes Passkey / insignias / EXPIRADO | PRE-06 | 1 | Must | 4 ene | — | [ ] |
| M1.2 | Esquemas Zod/TS v2 en docs | PRE-06 | 1 | Must | 4 ene | Contrato v2 | [ ] |
| M1.3 | Revisión cliente del contrato v2 | PRE-06 | 1 | Must | 4 ene | Contrato v2 | [ ] |
| M1.4 | Gherkin historias Must cliente | DoR | 1 | Must | 4 ene | M1.1 | [ ] |
| M2.1 | Vitest < 10 s y suite en verde | Sprint 2 | 2 | Must | 21 ene | — | [ ] |
| M2.2 | PDFs ficticios institucionales | Sprint 2 | 2 | Must | 21 ene | — | [ ] |
| M2.3 | Mapa de impacto v2 en el cliente | DoR | 2 | Must | 21 ene | M1.2 | [ ] |
| M2.4 | Entorno cero fricción | DoR | 2 | Must | 21 ene | Fernando | [ ] |
| M2.5 | Apoyo 2.ª ola + guion | PRE-03/07 | 2 | Should | 16 ene | M0.2 | [ ] |
| M3.1 | `codecs/pda/rpc` v2 | Sprint 3 D1 | 3 | Must | 22 ene | A1/A2 | [ ] |
| M3.2 | Registro Passkey (cliente) | B1 | 3 | Must | 22 ene | M1.1 | [ ] |
| M3.3 | Compuerta biométrica | B2 | 3 | Must | 23 ene | M3.2 | [ ] |
| M3.4 | Insignias de confianza | A5 | 3 | Must | 23 ene | A2 | [ ] |
| M3.5 | Estado EXPIRADO | D1 | 3 | Must | 23 ene | M3.1 | [ ] |
| M3.6 | Llave AES no extraíble | C3 | 3 | Must | 23 ene | — | [ ] |
| M3.7 | QR descargable | D3a | 3 | Should | 24 ene | M3.5 | [ ] |
| M3.8 | E2E pública contra Devnet | Sprint 3 D3 | 3 | Must | 24 ene | M3.1–M3.6 | [ ] |
| M3.9 | Export W3C VC 2.0 | D2 | 3 | Could | 24 ene | Should en verde | [ ] |
| M3.10 | Merge final + smoke test | Sprint 3 D4 | 3 | Must | 25 ene | Todo | [ ] |
