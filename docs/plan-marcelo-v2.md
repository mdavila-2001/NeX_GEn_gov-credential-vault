# Plan de Marcelo — v2 (Solana Latam Hackathon)

> Fuentes: [`plan-maestro-v2-sprints.md`](plan-maestro-v2-sprints.md) y el plan técnico de Fernando, [`plan-v2-seguridad-y-cuentas.md`](plan-v2-seguridad-y-cuentas.md). Este documento extrae **todo lo que le toca a Marcelo** (Frontend / Criptografía / QA) y lo divide en **hitos → subtareas**, cada una con criterios de aceptación (CA) y Definition of Done (DoD).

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

## Equipo provisional de dos personas (desde el 28 dic 2026)

El 3.er integrante (Producto / Marketing / Storytelling) no va a participar. Hasta que se sume alguien para marketing, el equipo es **Fernando y Marcelo**, y esta sección **manda sobre lo que el plan maestro y el plan de Fernando asignan al 3.er integrante**. El reparto y las metas reducidas están **por confirmar con Fernando**.

| Tarea que era del 3.er integrante | Responsable ahora | Cambio | Fecha límite |
|---|---|---|---|
| Inscripción en Luma (PRE-07) | Fernando y Marcelo, cada uno la suya | Dos inscripciones en vez de tres | Antes del 21 ene |
| Entrevistas y cartas de intención (PRE-03) | Marcelo | Meta: **5 a 6 entrevistas y al menos 1 carta** (antes 10–15 y 1–2). Se cuentan las que ya se hayan hecho | 5–16 ene |
| *Building in Public* (PRE-04) | Marcelo | **Una** publicación (antes tres). Es lo primero que se quita si falta tiempo | Antes del 21 ene |
| Deck de 4 slides y guion del video de 4 min (PRE-07) | Marcelo; Fernando revisa la parte técnica | Cerrados **antes del 22** (no son código) | 21 ene |
| Sección *Traction & Interviews* del README y textos de interfaz | Marcelo | Borrador antes del 22, se publica el día 1 | 22 ene |
| Probar el flujo como usuario universitario | Fernando | Prueba cruzada: quien no hizo la interfaz la recorre | 23 ene |
| Grabar las tomas de la demo | Marcelo | Todas el domingo | 24 ene |
| Editar el video y enviar | Marcelo | El lunes solo edición y envío, mínimo 2 h antes de las 23:59 | 25 ene |

**Riesgos de ser dos:**
- Marcelo suma el video y el envío a sus tareas de los días 3 y 4. Si no alcanza, se recorta primero M3.9 (Could) y después M3.7 (Should).
- Hay que confirmar en las reglas del evento que un equipo de dos puede participar y si se puede sumar alguien después.

**Cuando entre la persona de marketing:** toma las filas de publicaciones, deck, guion y video, y se revisa si las metas de entrevistas vuelven a 10–15.

## Alineación con el plan técnico de Fernando

El plan de Fernando (`plan-v2-seguridad-y-cuentas.md`) usa los mismos IDs (A1–D4) que el plan maestro. Esta sección recoge qué le asigna a Marcelo, qué necesita Marcelo de él y dónde difieren los dos planes.

### Lo que Fernando asigna a Marcelo → subtarea

| Fernando | Tarea (Marcelo) | Subtarea |
|---|---|---|
| Sem 1 | Revisar el flujo de entrevista en la demo v1 (carga rápida en Netlify) | M0.1 |
| Sem 2 | Pruebas con usuarios reales y notas de fricción UX | M1.5 |
| Sem 3 | Wireframes/mockups en Figma o Canva: Passkey, verificación `.edu.bo`, `EXPIRADO` | M1.1 |
| Sem 4 | "Estructura de componentes y mocks de v2" | M2.3 (ver conflicto C-1) |
| Freeze | Checklist de pruebas Vitest base | M2.1 |
| Día 1 | B1 registro WebAuthn + B2 compuerta en `/emitir` y `/panel` | M3.2, M3.3 |
| Día 2 | A5 insignias, D1 `EXPIRADO`, D2 export W3C VC, C3 `extractable: false`, flujo DNS `.edu.bo` | M3.4, M3.5, M3.9, M3.6 |
| Día 3 | QR embebible/descargable y verificación E2E contra Devnet real | M3.7, M3.8 |
| Día 4 | Merge final y verificación en vivo en la URL pública | M3.10 |

### Lo que Marcelo necesita de Fernando (dependencias)

| Entrega de Fernando | Cuándo | Bloquea |
|---|---|---|
| `docs/contrato-onchain-v2.md` (cuentas, offsets, discriminadores, instrucciones) | antes del 4 ene | M1.2, M1.3, M2.3 |
| Tag `v1.0.0-baseline` y README v1 con links reales (PRE-01 / D4) | esta semana | M0.4 |
| Reglas del evento confirmadas (¿se permite evolucionar v1 → v2?, track, equipo de 2 y si se puede sumar un 3.º) | antes del 5 ene | todo el Hito 3 |
| SQL v2 (`operator_passkeys`, `domain_verifications`, `expires_at`) y spec de `/.well-known/gov-vault.json` | 4 ene | M1.2, M3.2 |
| Program ID v2 desplegado en Devnet + IDL | 22 ene (Día 1) | M3.1 |
| Endpoints `/api/webauthn/*`, `/api/auth/challenge`, `verify-domain` | 22–23 ene | M3.2, M3.3, M3.4 |
| Wallets Devnet con SOL y entorno WSL probado | 18–21 ene | M2.4, M3.8 |

### Diferencias entre los dos planes (decisiones pendientes)

| # | Tema | Plan maestro | Plan de Fernando | Propuesta |
|---|---|---|---|---|
| C-1 | Mocks/estructura de v2 antes del 22 ene | Cero código v2 antes del 22 ene 00:00 | Sem 4: Marcelo prepara "estructura de componentes y mocks de v2" (aunque su propia regla de oro dice que el código v2 va del 22 al 25) | Antes del 22 ene solo documentos: wireframes y fixtures en `docs/`. El código se escribe desde el 22. Confirmar con las bases del evento. |
| C-2 | Días de la semana | 22 ene = viernes … 25 ene = lunes | Día 1 = **jueves** 22 … Día 4 = **domingo** 25 | El calendario correcto de 2027 es viernes 22 – lunes 25 (verificado). Corregir en el plan de Fernando. |
| C-3 | Autenticación de `upload` (C1) | SIWS **y** token WebAuthn de un solo uso | "Firma de wallet autorizada **o** sesión WebAuthn válida" | Exigir ambas (es lo que dice el criterio del plan maestro y lo que M3.3 prueba). Confirmar con Fernando. |
| C-4 | Nombre del hash de auditoría (B3) | `webauthn_assertion_hash` | `webauthn_challenge_hash` | Unificar el nombre en el contrato v2 y en el SQL. |
| C-5 | Rama final | `feat/v2-solana-latam → main` | `dev → main` con ramas `feat/v2-*` desde `dev` | Decidir una sola. Hoy existen `origin/dev` y `origin/main`. |
| C-6 | Privilegios de `verify_issuer` (A1/A2/A3) | `RootConfig` con `admin` (frío) y `domain_verifier` (llave de servidor acotada) + anti-SSRF | Solo `admin`; el endpoint "dispara aprobación federada" | Adoptar `domain_verifier` y anti-SSRF (ADR-03). El cliente solo muestra el resultado, pero cambia el contrato v2. |
| C-7 | Multi-operador (A4) | `OperatorAccount` on-chain (`can_issue`, `can_revoke`), Should | Roles `issuer`/`revoker`/`auditor`, "Next.js API + Supabase / Anchor", Media | Mantener Should, solo si todo lo Must está en verde (Día 3). |
| C-8 | Prioridad de C3 | Must | Media | Se mantiene como Must: es un cambio pequeño. |
| C-9 | Día de D2 (export W3C VC) | Could, Día 3 | Día 2 | Mantener Could en el Día 3; no debe competir con el flujo de Must del Día 2. |
| C-10 | PDFs de la demo | Sin PII | "PDFs universitarios reales" (Sem 1) | Formato y aspecto de documentos universitarios, con datos ficticios. Nunca PII real. |

### Estado actual del v1 que afecta a v2 (verificado en el código)
- **C1 ya está a medias:** `POST /api/credentials/upload` valida `Content-Length` antes de leer el cuerpo (`MAX_UPLOAD_REQUEST_BYTES`) y exige una firma Ed25519 de la wallet sobre el `doc_hash` con ventana de 5 min. Falta el reto de servidor (`nonce`, un solo uso) y el token WebAuthn.
- **B4 (`secp256r1`):** el plan de Fernando lo condiciona a Anchor ≥ 0.30; el programa v1 ya usa Anchor 0.31.1. Sigue siendo *Won't* en el plan maestro.
- **No hay dependencias de WebAuthn** en `web/package.json`; se instalan el 22 ene.

---

## Hito 0 — Cierre v1 y demo para entrevistas (Sprint 0)

**Objetivo:** dejar la demo v1 lista para las entrevistas en Santa Cruz.
**Fecha límite:** 18 dic 2026 según el plan maestro. **Atrasado: cerrar esta semana.**
**Salida del hito:** demo validada + kit de entrevista + hoja de métricas.

### M0.1 · Validar la demo v1 en Netlify (PRE-02) — Must
- **Estado:** `[~]` resultados en [`demo/validacion-v1.md`](demo/validacion-v1.md). Prueba A hecha el 21 dic en la URL pública, en navegador de la sesión (escritorio y móvil emulado): `/api/issuers` responde 200, el PDF válido da `VÁLIDO` y el alterado `ALTERADO / NO REGISTRADO`, sin errores de consola y en menos de 1 s; la credencial se comprobó por RPC en Devnet. Resultados en `validacion-v1.md`. Prueba B **simulada** el mismo día (Pixel 7 e iPhone SE emulados, zona horaria de Bolivia, red de 4G a 1 s de latencia): sin errores; veredicto en 0,8 s hasta 300 ms de latencia y ≈2,3 s con 1 s, página hasta ≈10 s de carga en la red más lenta. **Sigue faltando la prueba con un teléfono real y la red de Marcelo**, y la captura de Solana Explorer.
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
  - [ ] Carga rápida (el plan de Fernando pide asegurarlo en Netlify): anotar el tiempo hasta el resultado.
- **DoD:** DoD general + capturas guardadas para el README.
- **Depende de:** URL de Netlify desplegada con `NEXT_PUBLIC_USE_MOCKS=false`.

### M0.2 · Kit de demo para entrevistas — Must
- **Estado:** `[~]` borrador del guion de 10 minutos en [`demo/guion-entrevista.md`](demo/guion-entrevista.md) (demo de 2 minutos, cuatro métricas y las dos preguntas del plan maestro). El set de PDFs está en [`demo/pdfs/`](demo/pdfs/README.md). El PDF válido `titulo-valido-05` ya está emitido en v1 por Fernando desde la wallet del emisor demo (21 dic; datos en `validacion-v1.md`). Falta que Marcelo lo revise y que Fernando le dé una mirada.
- **Entregable:** 2 PDFs de prueba (válido y alterado en 1 carácter) y un guion de 2 min en `docs/demo/guion-entrevista.md`.
- **CA:**
  - [ ] El PDF válido está emitido on-chain en Devnet y verifica VÁLIDO.
  - [ ] Los PDFs imitan documentos universitarios, pero con datos ficticios (decisión C-10); ningún dato personal real.
  - [ ] El guion sigue el Mom Test: el entrevistado **solo toca `/verificar`**, nunca `/emitir`.
  - [ ] El guion incluye las 2 preguntas sin jerga del plan maestro (§6.2).
- **DoD:** DoD general.
- **Depende de:** M0.1.

### M0.3 · Hoja de métricas y agenda — Must
- **Estado:** `[~]` diseño listo en [`demo/hoja-metricas.md`](demo/hoja-metricas.md) (pestañas, columnas, listas desplegables, fórmulas de resumen y reglas de privacidad) con los encabezados en CSV. La hoja **ya existe** (creada el 21 dic en el Drive de Marcelo, sin compartir; el enlace no se anota en el repositorio). Falta revisar a mano sus listas desplegables, compartirla con el equipo y agendar las 5 entrevistas.
- **Entregable:** hoja compartida con el equipo (enlace en las notas privadas, no en el repositorio) + 5 entrevistas agendadas.
- **CA:**
  - [x] Columnas para las 4 métricas obligatorias: certificados por semestre, tiempo de respuesta a verificaciones externas, casos de alteración/reimpresión/reposición y número de personas que aprueban. Creadas en las columnas H a K de `Entrevistas`.
  - [x] Columnas de fecha, unidad/carrera, cargo y siguiente paso (¿LOI?), sin datos de contacto personales en la hoja pública. Hecho; la hoja usa códigos `E01…` y ningún dato de contacto.
  - [ ] 5 entrevistas con fecha (primera ola, o segunda ola del 5–16 ene si ya entró el receso).
- **DoD:** DoD general.

### M0.4 · Tag `v1.0.0-baseline` (apoyo a PRE-01) — Must
- **Entregable:** tag en `main`. Lo crea Fernando; Marcelo verifica.
- **CA:**
  - [x] El tag `v1.0.0-baseline` existe en `origin` (verificado el 21 dic).
  - [ ] Apunta al commit que está desplegado en Netlify.
- **DoD:** el tag aparece con `git ls-remote --tags origin`.

---

## Hito 1 — Plano técnico del cliente v2 (Sprint 1)

**Objetivo:** congelar en documentos lo que el cliente necesita para v2.
**Fechas:** 19 dic 2026 – 4 ene 2027.
**Salida del hito:** wireframes aprobados + esquemas de cliente v2 + Gherkin de las historias Must.

### M1.1 · Wireframes Passkey, insignias y EXPIRADO (PRE-06) — Must
- **Estado:** `[~]` borrador listo en [`docs/wireframes/m1-1-wireframes-cliente-v2.html`](wireframes/m1-1-wireframes-cliente-v2.html) (ábrelo en el navegador). Segunda versión, con estructura base (barra lateral, encabezado y contenido) y estilo más sobrio. Falta la aprobación del equipo y, si se quiere, pasarlos a Figma o Canva.
- **Entregable:** wireframes (Figma, Excalidraw o imágenes en `docs/wireframes/`) para:
  1. **Registro de Passkey** en `/panel`: sin passkey → registrar → registrado (con etiqueta de dispositivo).
  2. **Compuerta biométrica** antes de emitir (`/emitir`) y revocar (`/panel`): reto de 60 s → aserción OK → se habilita la firma en la wallet.
  3. **Insignias A5** en `/verificar`: `Dominio verificado` (con el dominio debajo), `Federado` y `No verificado`.
  4. **Estado `EXPIRADO`** en `/verificar`: con la fecha de vencimiento y el enlace a Explorer.
- **CA:**
  - [ ] Cada pantalla cubre estados de carga, éxito y error (passkey cancelada, reto expirado, navegador sin WebAuthn, sin passkey registrada).
  - [ ] Hay versión móvil de `/verificar`, que es lo que usan los entrevistados.
  - [ ] Los textos están en español, sin jerga técnica ("huella o reconocimiento facial", no "aserción FIDO2").
  - [ ] Se distingue a simple vista `EXPIRADO` (vencida) de `REVOCADO` (anulada por el emisor).
  - [ ] Los aprobó el equipo (Fernando).
- **DoD:** DoD general + enlace a los wireframes en este archivo.

### M1.2 · Esquemas Zod/TS del cliente v2 (en docs) — Must
- **Estado:** `[~]` borrador listo en [`esquemas-cliente-v2.md`](esquemas-cliente-v2.md). Los bloques TS compilan con el `tsconfig` actual. Falta cerrar el mapeo 1:1 cuando Fernando publique `contrato-onchain-v2.md`.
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
- **Estado:** `[~]` revisado el 21 dic contra el borrador del PR #20: discriminadores, tamaños y offsets coinciden. Comentario con 4 preguntas dejado en el PR; falta la respuesta de Fernando y el aprobado final.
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
- **Estado:** `[~]` borrador listo en [`gherkin-cliente-v2.md`](gherkin-cliente-v2.md): 40 escenarios (A5 × 10, B1 × 7, B2 × 10, C3 × 5, D1 × 8). Falta la revisión de Fernando y del equipo.
- **Entregable:** `docs/gherkin-cliente-v2.md` con escenarios para **A5, B1 (cliente), B2 (cliente), C3 y D1 (cliente)**.
- **CA:**
  - [ ] Al menos un escenario feliz y uno de error por historia.
  - [ ] Reutiliza los 3 escenarios clave del plan maestro (§5) sin contradecirlos.
  - [ ] Cada escenario se puede convertir directamente en un test de Vitest o E2E.
- **DoD:** DoD general. Cuenta para el DoR.

### M1.5 · Registro de fricciones UX (del plan de Fernando, Sem 2) — Should
- **Entregable:** `docs/demo/fricciones-ux.md`: tabla con fecha, quién probó, pantalla, fricción observada y propuesta.
- **CA:**
  - [ ] Se anotan las fricciones de las pruebas con usuarios reales (botones, textos, Passkeys).
  - [ ] Cada fricción se marca como "resuelta en v1", "se resuelve en v2 (M3.x)" o "descartada".
  - [ ] Sin datos personales de quienes probaron (solo rol: p. ej. "coordinador de posgrado").
- **DoD:** DoD general. Las fricciones alimentan los wireframes de M1.1.

---

## Hito 2 — Freeze pre-hackathon y DoR (Sprint 2)

**Objetivo:** llegar al 22 ene sin bloqueos de entorno ni decisiones abiertas.
**Fechas:** 5 – 21 ene 2027.
**Salida del hito:** checklist DoR en verde.

### M2.1 · Suite base rápida y en verde — Must
- **Estado:** `[x]` medido el **21 dic 2026** sobre `main` en el commit `c144c58` (Node 22.23.5, Yarn 4.18.1, instalación con `--immutable`):

  | Comando | Resultado |
  |---|---|
  | `yarn vitest run` | **149 tests en 17 archivos, todos en verde.** Tres corridas: 1,62 s, 1,73 s y 1,78 s de Vitest (2,3 a 2,6 s de reloj, con el arranque de Yarn). Límite: 10 s |
  | `yarn lint` | Sin errores ni avisos |
  | `yarn typecheck` | Sin errores |
  | `yarn build` | Compila en unos 8 s; 12 rutas generadas |

  Sobre la medida anterior (≈2,7 s): las corridas de hoy son algo más rápidas; la diferencia no cambia nada.
- **Margen:** la suite usa menos de un quinto del límite. Cada archivo de test arranca su propio proceso (unos 130 ms por archivo); con los tests nuevos de v2 (unos 10 archivos más) se estima menos de 4 s. Si algún día se acerca a 10 s, Vitest sugiere `isolate: false`, que ahorraría unos 0,6 s; no se toca ahora porque no hace falta y puede esconder fugas de estado entre archivos.
- **Avisos sin impacto:** `yarn install` avisa de peers opcionales no declarados (`supports-color`, `fastestsmallesttextencoderdecoder`) y de que `@next/eslint-plugin-next` no declara `eslint`; el lint pasa igual. La telemetría de Next.js no puede conectarse desde el entorno de pruebas de la sesión y no afecta al build.
- **Checklist de pruebas base (para el freeze del 21 ene):** estos 149 tests deben seguir en verde mientras se hace v2. Los que **cambian** a propósito con el contrato v2 están en la sección 5.3 de [`esquemas-cliente-v2.md`](esquemas-cliente-v2.md) (p. ej. `rpc.test.ts` comprueba `223n`).

  | Área | Archivo | Tests |
  |---|---|---|
  | API | `app/api/__tests__/routes.test.ts` | 16 |
  | API | `app/api/voice/__tests__/voice.route.test.ts` | 9 |
  | Emisión | `components/issuance/issueFlow.test.ts` | 8 |
  | Panel | `components/panel/panelLogic.test.ts` | 6 |
  | Bóveda | `components/vault/openVault.test.ts` | 12 |
  | Verificador | `components/verifier/verify.test.ts` | 12 |
  | API (límite de uso) | `lib/api/rateLimit.test.ts` | 2 |
  | API (veredicto) | `lib/api/verificationVerdict.test.ts` | 5 |
  | Criptografía | `lib/crypto/crypto.test.ts` | 33 |
  | Criptografía (hash) | `lib/crypto/hash.test.ts` | 4 |
  | Seguridad | `lib/security/headers.test.ts` | 6 |
  | Solana | `lib/solana/config.test.ts` | 9 |
  | Solana | `lib/solana/foundation.test.ts` | 7 |
  | Solana | `lib/solana/instructions/issue.test.ts` | 3 |
  | Solana | `lib/solana/instructions/revoke.test.ts` | 3 |
  | Solana | `lib/solana/rpc.test.ts` | 11 |
  | Configuración | `lib/zodConfig.test.ts` | 3 |

  Vitest corre con `NEXT_PUBLIC_USE_MOCKS=true` (ver `web/vitest.config.mts`): los tests unitarios nunca tocan Devnet ni Supabase.
- **CA:**
  - [x] `yarn vitest run` sobre `main` termina en **< 10 s** (≈1,7 s).
  - [x] `yarn lint`, `yarn typecheck` y `yarn build` en verde sobre `main`.
- **DoD:** resultado anotado arriba con fecha y commit. Hay que repetir la medida el 21 ene, antes del freeze, y anotarla de nuevo.

### M2.2 · PDFs ficticios institucionales para la demo final — Must
- **Estado:** `[~]` set generado en [`docs/demo/pdfs/`](demo/pdfs/README.md): 18 PDF de una universidad ficticia (5 válidos con su copia alterada, 3 para revocar, 3 para expirar y 2 de un instituto sin dominio verificado). Generación reproducible con `generar.py` y huellas en `HUELLAS.json`. Falta emitirlos en Devnet (22 ene en adelante) y el visto bueno del equipo.
- **Nota (dominio):** el plan habla de "Dominio .edu.bo verificado", pero ningún `.edu.bo` es nuestro: la demo usará un dominio propio para publicar `/.well-known/gov-vault.json`. Los PDF no incluyen el dominio. Fernando confirmó el 21 dic que `verify-domain` no exige el sufijo `.edu.bo` (valida cualquier FQDN con anti-SSRF). La insignia dice "Dominio verificado" con el dominio debajo.
- **Entregable:** set de PDFs de una universidad ficticia: uno válido, uno alterado, uno para revocar y uno para el caso `EXPIRADO` (vencimiento corto).
- **CA:**
  - [x] Ningún PDF tiene nombres, CI ni datos reales.
  - [x] Cubren las tomas del video (§4, Día 3): `.edu.bo` → Passkey → emisión → QR/verificar → alteración de 1 byte → expirado/revocado.
- **DoD:** DoD general.

### M2.3 · Mapa de impacto v2 en el cliente — Must
- **Estado:** `[~]` borrador listo en la sección 5 de [`esquemas-cliente-v2.md`](esquemas-cliente-v2.md): decisión (codecs manuales primero, Codama después), 21 puntos de cambio, tests que cambian, vectores de prueba y riesgos. H-6, H-9, H-10, H-11, H-12 y H-13 quedaron cerrados por Fernando el 21 dic. Falta solo el volcado de cuentas reales (5.4), que llega el 22 ene al correr `anchor test`.
- **Nota (C-1):** Fernando pide para la Sem 4 "estructura de componentes y mocks de v2". Hasta el 22 ene se hace **en documentos** (lista de componentes, estados y fixtures JSON en `docs/`); el código se escribe desde el 22 ene.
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
- **Estado:** `[~]` documento en [`entorno-v2-m2-4.md`](entorno-v2-m2-4.md) con las respuestas de Fernando del 21 dic: `.env.example` v2 con nombres y formatos confirmados, dominio fijo de la demo (`nex-gen-governance-credentials.netlify.app`), roles y custodia de las wallets de Devnet, dependencias revisadas (`@simplewebauthn/browser` 14.2.0 y `server` 14.2.1, MIT, `yarn npm audit` limpio) y WSL con Anchor 0.31.1 al día. Faltan: crear el proyecto de Supabase de desarrollo en la cuenta gratuita de Marcelo (con `001` y `seed.sql`), generar y fondear W3, W4, W5 y W6 (18–21 ene), pasarle a Fernando la dirección pública de W3 por WhatsApp (no se escribe en el repo antes del 22 ene) y la prueba de humo del 21 ene.
- **CA:**
  - [x] `.env.example` v2 redactado: nuevas variables (Program ID v2, RP ID/origin de WebAuthn), sin valores secretos. Nombres y formatos confirmados por Fernando (21 dic).
  - [ ] Wallets de prueba en Devnet con fondos, coordinadas con Fernando.
  - [x] Dependencias candidatas revisadas: versión, licencia y `yarn npm audit` (`@simplewebauthn/browser`). Se instalan el 22 ene, no antes.
  - [ ] Supabase de desarrollo accesible desde local.
- **DoD:** DoD general.

### M2.5 · Apoyo a la 2.ª ola de entrevistas y al guion — Should
- **Estado:** `[~]` borrador en [`demo/apoyo-entrevistas-m2-5.md`](demo/apoyo-entrevistas-m2-5.md): prueba local de `/verificar` (escritorio y móvil), hallazgos de la demo v1, lista previa a cada entrevista, revisión de textos con vocabulario para el guion y columnas de métricas. Depende de M0.1 a M0.3, que siguen abiertas. Faltan la fecha y el formato de cada entrevista y el borrador del guion del video.
- **CA:**
  - [ ] La demo `/verificar` funciona en cada entrevista agendada (5–16 ene).
  - [ ] Textos de interfaz revisados con el guion del video.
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
  - [ ] Ningún dato biométrico sale del dispositivo ni se guarda: el servidor solo almacena `credential_id`, `public_key` y `counter` en `operator_passkeys`.
  - [ ] No se entrena ni se usa reconocimiento facial propio (regla Zero-PII del plan de Fernando).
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
  - [ ] La aserción se verifica en el servidor con un reto de un solo uso (TTL 60 s) y el upload exige además la firma de la wallet (decisión C-3).
- **DoD:** DoD general + test de regresión para "token reutilizado → rechazado".

**M3.4 · Insignias de confianza (A5) — Must**
- **CA:**
  - [ ] `/verificar` muestra `Dominio verificado`, `Federado` o `No verificado` según `verification_tier`.
  - [ ] Un emisor `SelfClaimed` nunca muestra la insignia verde: una wallet cualquiera no puede hacerse pasar por una universidad.
  - [ ] Incluye el flujo de verificación de dominio en `/panel` (llama a `verify-domain`) y muestra el estado del trámite.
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
  - [ ] El QR se puede pegar dentro del PDF o compartir (p. ej. LinkedIn), como pide el plan de Fernando.
  - [ ] Si Fernando entrega el Blink `/api/actions/verify/[doc_hash_hex]` (D3b, Could), el QR puede apuntar a él; si no, apunta a `/verificar`.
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
  - [ ] Botón "Exportar JSON (W3C VC)" que descarga un JSON válido según el modelo de datos VC 2.0, sin PII.
  - [ ] Incluye `issuer` (DID `did:sol:devnet:…` o el dominio verificado), `credentialSubject` (hash y metadatos locales), `credentialStatus` y la prueba Solana.
  - [ ] Referencia el `doc_hash` y la PDA on-chain.
- **DoD:** DoD general.

### Día 4 — lunes 25 ene (freeze y entrega)

**M3.10 · Merge final y smoke test — Must**
- **CA:**
  - [ ] PR de la rama v2 a `main` mergeado (`feat/v2-solana-latam` según el plan maestro; Fernando propone `dev → main`: decisión C-5) con todo el DoD en verde.
  - [ ] Smoke test en incógnito sobre el último deploy de Netlify.
  - [ ] Todo listo **mínimo 2 h antes de las 23:59** para el envío.
- **DoD:** tag `v2.0.0` creado (con Fernando).

---

## Tabla resumen

| ID | Subtarea | Backlog | Hito | Prioridad | Fecha límite | Depende de | Estado |
|---|---|---|---|:-:|---|---|:-:|
| M0.1 | Validar demo v1 en Netlify | PRE-02 | 0 | Must | 18 dic (atrasado) | Deploy Netlify | [~] |
| M0.2 | Kit de demo (PDFs + guion) | PRE-02/03 | 0 | Must | 18 dic (atrasado) | M0.1 | [~] |
| M0.3 | Hoja de métricas + 5 entrevistas | PRE-03 | 0 | Must | 18 dic (atrasado) | — | [~] |
| M0.4 | Verificar tag `v1.0.0-baseline` | PRE-01 | 0 | Must | 18 dic (atrasado) | Fernando | [~] |
| M1.1 | Wireframes Passkey / insignias / EXPIRADO | PRE-06 | 1 | Must | 4 ene | — | [~] |
| M1.2 | Esquemas Zod/TS v2 en docs | PRE-06 | 1 | Must | 4 ene | Contrato v2 | [~] |
| M1.3 | Revisión cliente del contrato v2 | PRE-06 | 1 | Must | 4 ene | Contrato v2 | [~] |
| M1.4 | Gherkin historias Must cliente | DoR | 1 | Must | 4 ene | M1.1 | [~] |
| M1.5 | Registro de fricciones UX | Fernando Sem 2 | 1 | Should | 4 ene | Pruebas con usuarios | [ ] |
| M2.1 | Vitest < 10 s y suite en verde | Sprint 2 | 2 | Must | 21 ene | — | [x] |
| M2.2 | PDFs ficticios institucionales | Sprint 2 | 2 | Must | 21 ene | — | [~] |
| M2.3 | Mapa de impacto v2 en el cliente | DoR | 2 | Must | 21 ene | M1.2 | [~] |
| M2.4 | Entorno cero fricción | DoR | 2 | Must | 21 ene | Fernando | [~] |
| M2.5 | Apoyo 2.ª ola + guion | PRE-03/07 | 2 | Should | 16 ene | M0.2 | [~] |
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
