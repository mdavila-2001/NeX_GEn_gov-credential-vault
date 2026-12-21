# Entorno cero fricción v2 (M2.4)

> **Estado:** borrador del 21 dic 2026 (actualizado tras la respuesta de Fernando sobre WSL). Es solo documentación: el `.env.example` de abajo se copia a `web/.env.example` el 22 ene, junto con el resto del código v2. Los nombres de las variables del servidor (`WEBAUTHN_*`, `DOMAIN_VERIFIER_*`) son una **propuesta** que Fernando debe confirmar, porque los endpoints son suyos.

**Objetivo:** que el 22 ene a las 00:00 nadie pierda tiempo con claves, fondos, dependencias o accesos. La salida es el punto "Entorno WSL/Devnet/Supabase sin bloqueos" del checklist DoR (gate del 21 ene).

## 1. Estado de los criterios de aceptación

| Criterio (plan §M2.4) | Estado | Dónde |
|---|---|---|
| `.env.example` v2 redactado, sin secretos | Borrador listo | Sección 2 |
| Wallets de prueba en Devnet con fondos, coordinadas con Fernando | Plan y cálculo listos; faltan las wallets y los fondos (18–21 ene) | Sección 3 |
| Dependencias candidatas revisadas (versión, licencia, `yarn npm audit`) | **Hecho el 21 dic** | Sección 4 |
| Supabase de desarrollo accesible desde local | Lista de pasos y prueba de humo; falta ejecutarla con las claves reales | Sección 5 |

## 2. `.env.example` v2 (borrador)

Cambios frente al v1 (`web/.env.example`): Program ID nuevo (ADR-02), variables de WebAuthn y la llave del verificador de dominio (ADR-03). Todo lo que no lleva `NEXT_PUBLIC_` queda solo en el servidor.

```dotenv
# Copiar a .env.local
# Cluster: devnet | localnet | mainnet
NEXT_PUBLIC_SOLANA_CLUSTER=devnet
NEXT_PUBLIC_SOLANA_RPC_URL=https://api.devnet.solana.com
# Program ID v2 en Devnet (lo publica Fernando el 22 ene). El v1 queda congelado:
# 3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko (no usar en v2)
NEXT_PUBLIC_PROGRAM_ID=<PROGRAM_ID_V2_DEVNET>
# false (por defecto): Devnet + Supabase reales. true: UI contra mocks, solo desarrollo local;
# el build de producción de Netlify falla a propósito si queda en true.
NEXT_PUBLIC_USE_MOCKS=false

# Supabase (solo servidor, nunca NEXT_PUBLIC_)
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# WebAuthn / Passkeys (solo servidor). El RP ID es el dominio sin esquema ni puerto.
# Local: localhost. Netlify: el dominio de producción (ver 2.2).
WEBAUTHN_RP_ID=localhost
WEBAUTHN_RP_NAME=GovCredential Vault
WEBAUTHN_ORIGIN=http://localhost:3000

# Verificación de dominio (solo servidor, ADR-03). Llave de alcance limitado: solo puede
# otorgar DomainVerified. La llave `admin` de RootConfig NUNCA va en el servidor.
DOMAIN_VERIFIER_SECRET_KEY=your-domain-verifier-secret-key

# Bonus Accesibilidad ElevenLabs (desactivado por defecto; API key solo en servidor)
NEXT_PUBLIC_ENABLE_VOICE=false
ELEVENLABS_API_KEY=your-elevenlabs-api-key
ELEVENLABS_VOICE_ID=EXAVITQu4vr4xnSDxMaL
```

### 2.1 Tabla de variables nuevas

| Variable | Dónde se lee | Secreta | Quién la define | Valor |
|---|---|---|---|---|
| `NEXT_PUBLIC_PROGRAM_ID` | Cliente (`lib/solana/config.ts`) | No | Fernando entrega el ID; Marcelo lo pone en `.env.local` y en Netlify | Program ID v2 |
| `WEBAUTHN_RP_ID` | Servidor (`/api/webauthn/*`) | No | Fernando | `localhost` en local; el dominio de producción en Netlify |
| `WEBAUTHN_RP_NAME` | Servidor | No | Fernando | Texto que ve la persona al registrar su dispositivo |
| `WEBAUTHN_ORIGIN` | Servidor | No | Fernando | Debe coincidir con el origen del navegador (esquema, host y puerto) |
| `DOMAIN_VERIFIER_SECRET_KEY` | Servidor (`/api/issuers/verify-domain`) | **Sí** | Fernando | Llave de `config.domain_verifier`. Formato por definir (ver 6) |

### 2.2 Cosas que rompen WebAuthn si no se deciden antes

1. **El RP ID ata cada Passkey a un dominio.** Una Passkey registrada en `localhost` no sirve en Netlify, y al revés. Para la demo, los dispositivos se registran **en la URL final**, después de decidir el dominio.
2. **Si cambia el dominio, las Passkeys dejan de servir.** Hay que fijar el dominio de la demo antes de registrar los dispositivos del video (hoy: `nex-gen-governance-credentials.netlify.app`). Si se quiere un dominio propio, se hace antes del 22 ene.
3. **Los deploy previews de Netlify tienen otro host**, así que no sirven para probar Passkeys. Se prueba en local y en producción.
4. **Netlify:** las variables nuevas no secretas no necesitan estar en `SECRETS_SCAN_OMIT_KEYS`, salvo `NEXT_PUBLIC_*`. La llave del verificador **no se agrega** a esa lista: el escaneo de secretos de Netlify debe seguir vigilándola.

## 3. Wallets de prueba en Devnet

### 3.1 Roles necesarios

Un emisor es una PDA `["issuer", authority]`, así que **cada emisor necesita su propia wallet**. La renta de cada credencial la paga quien firma la emisión.

| # | Rol | Para qué se usa | Quién la custodia | Fondos sugeridos |
|---|---|---|---|---|
| W1 | `admin` de `RootConfig` | `initialize_config`, pausa, `FederatedRoot`. Nunca en el servidor | Fernando | 0,5 SOL |
| W2 | `domain_verifier` | `verify_issuer(DomainVerified)` desde el servidor | Fernando (llave en Netlify) | 0,5 SOL (solo comisiones) |
| W3 | Emisor "Universidad Ejemplo" (verificado) | `register_issuer`, `register_operator` | Marcelo y Fernando | 1 SOL |
| W4 | Operador de la universidad | Emitir y revocar los 18 PDFs | Marcelo | 1 SOL |
| W5 | Emisor "Instituto Técnico Ejemplo" (queda sin verificar) | Caso EMISOR NO VERIFICADO | Marcelo | 0,2 SOL |
| W6 | Operador suspendible (opcional) | Probar `set_operator_status` y el veredicto de emisor suspendido | Marcelo | 0,2 SOL |

Para `/verificar` no hace falta wallet. Para `/boveda` basta una wallet cualquiera con Phantom o Solflare en Devnet.

### 3.2 Cuánto SOL hace falta

La renta mínima es `(tamaño + 128) × 6.960` lamports (3.480 por byte-año, dos años):

| Cuenta | Tamaño | Renta |
|---|---|---|
| `CredentialAccount` | 263 B | 2.721.360 lamports ≈ 0,0027 SOL |
| `IssuerAccount` | 188 B | 2.199.360 lamports ≈ 0,0022 SOL |
| `OperatorAccount` | 76 B | 1.419.840 lamports ≈ 0,0014 SOL |
| `RootConfig` | 74 B | 1.405.920 lamports ≈ 0,0014 SOL |

Emitir los 18 PDFs cuesta unos **0,05 SOL** de renta más comisiones mínimas (5.000 lamports por firma). Los montos de la tabla anterior dejan margen de sobra para repetir intentos. El despliegue del programa lo mide Fernando (`solana rent <bytes del .so>`), porque depende del tamaño del binario.

### 3.3 Cómo conseguir y comprobar los fondos

- Pedirlos **entre el 18 y el 21 ene**, no el 22. El faucet de Devnet limita la cantidad por solicitud y por hora, y a veces falla: https://faucet.solana.com. Conviene dejar una reserva sin gastar.
- Las llaves se guardan **fuera del repo**. El `.gitignore` ya excluye `.env*` e `id.json`, pero no cualquier otro nombre de archivo de llave. No usar nombres distintos sin revisar antes.
- Comprobación de saldo sin instalar nada (Node 22 o superior; reemplazar `<WALLET>`):

```bash
node -e "fetch('https://api.devnet.solana.com',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'getBalance',params:['<WALLET>']})}).then(r=>r.json()).then(j=>console.log(j.result.value/1e9,'SOL'))"
```

Esa comprobación no la pude ejecutar desde el entorno de esta sesión, porque no tiene permitido el host de Devnet. Hay que probarla en la máquina de Marcelo.

## 4. Dependencias candidatas (revisadas el 21 dic 2026)

Revisión en un proyecto temporal fuera del repo, con Yarn 4.18.1. **No se instalan en el repo hasta el 22 ene.**

| Paquete | Versión | Licencia | Dependencias directas | Quién la usa | `yarn npm audit` |
|---|---|---|---|---|---|
| `@simplewebauthn/browser` | 14.2.0 | MIT | Ninguna (760 KB instalado) | Marcelo (cliente) | Sin avisos |
| `@simplewebauthn/server` | 14.2.1 | MIT | 10 (`@peculiar/*`, `@levischuck/tiny-cbor`, `@hexagon/base64`, `reflect-metadata`) | Fernando (endpoints) | Sin avisos |

Resultado de `yarn npm audit --all --recursive`: **"No audit suggestions"**, sobre el árbol completo (90 paquetes) con el cliente y el servidor de WebAuthn.

Notas:
- `@simplewebauthn/server` exige **Node 22 o superior**. El README pide Node 24+; la versión que usa Netlify no está fijada en el repo (no hay `.nvmrc` ni `NODE_VERSION`). Conviene fijarla el 22 ene.
- La licencia de `reflect-metadata` es Apache-2.0 (permisiva). El resto del árbol revisado es MIT.
- **No instalar `@simplewebauthn/types`:** está marcado como obsoleto y los tipos ya vienen dentro de `browser` y `server`.

### 4.1 Prueba de Codama (cierra el riesgo de M2.3)

En M2.3 anoté que no había probado si el cliente que genera Codama funciona con `@solana/kit` 8.x. Lo probé el 21 dic con el **IDL v1** del repo:

| Paso | Resultado |
|---|---|
| Instalar `codama` 1.11.1, `@codama/nodes-from-anchor` 1.5.7 y `@codama/renderers-js` 2.9.1 junto a `@solana/kit` 8.7.0 (y de nuevo con 8.6.0, la versión que fija el `yarn.lock` del repo) | Sin errores; `yarn npm audit` limpio |
| Generar el cliente desde `anchor/idl/gov_credential_vault.json` | 22 archivos `.ts` (cuentas, instrucciones, eventos, errores y tipos) |
| `tsc` en modo estricto con `skipLibCheck: false` | **Sin errores** con kit 8.7.0 y con 8.6.0 (hacen falta `@types/node` y `lib: ESNext`, como en cualquier proyecto con kit 8) |

Lo que **no** prueba: el IDL v2 (se publica el 22 ene), los vectores de prueba byte a byte ni el comportamiento en ejecución. El cliente generado declara `@solana/kit ^8.5.0` como peer y agrega una dependencia, `@solana/program-client-core`. La decisión de M2.3 no cambia (codecs manuales primero), pero la prueba de 30 minutos del 22 ene ya sabe que la compatibilidad de tipos no será el obstáculo.

## 5. Supabase de desarrollo

1. **Acceso local:** `web/.env.local` con `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` (Fernando las comparte por un canal privado; nunca en el repo ni en el chat del equipo con capturas).
2. **Prueba de humo** (debe responder `200` y una lista, aunque esté vacía; reemplazar los valores):

```bash
curl -s -o /dev/null -w "%{http_code}\n" "$SUPABASE_URL/rest/v1/issuers?select=id&limit=1" \
  -H "apikey: $SUPABASE_SERVICE_ROLE_KEY" -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY"
```

3. **Migración v2:** `002_v2_security_and_passkeys.sql` (borrador en `docs/contrato-onchain-v2.md`, sección 3) la entrega Fernando el 4 ene. Se aplica a mano en el SQL Editor, igual que la 001.
4. **Pausa por inactividad:** los proyectos del plan gratuito de Supabase pueden pausarse tras unos días sin uso. Revisar el estado del proyecto en el panel el 18 ene y de nuevo el 21 ene.
5. **Respaldo si Supabase falla:** `NEXT_PUBLIC_USE_MOCKS=true` permite seguir con la interfaz en local, solo para desarrollo.

**Decisión pendiente (propuesta):** usar un proyecto de Supabase **separado para desarrollo** y otro para Netlify, para que las pruebas locales no ensucien `verification_logs` de la demo pública. Si el plan gratuito lo permite, es lo más seguro; si no, se comparte uno y se limpia la tabla antes del 25 ene.

## 6. Preguntas para Fernando

1. **Nombres de variables:** ¿te sirven `WEBAUTHN_RP_ID`, `WEBAUTHN_RP_NAME`, `WEBAUTHN_ORIGIN` y `DOMAIN_VERIFIER_SECRET_KEY`? Si ya usás otros, los cambio en el borrador.
2. **Formato de la llave del verificador:** ¿arreglo JSON de 64 bytes, base58 o base64?
3. **Dominio de la demo:** ¿nos quedamos con el `netlify.app` actual (la Passkey queda atada a ese RP ID) o hay un dominio propio?
4. **Wallets:** ¿te parecen bien los roles W1 a W6 y quién custodia cada una? ¿Quién pide los SOL de W1 y W2?
5. **Supabase:** ¿proyecto separado para desarrollo o el mismo?
6. ~~**WSL (PRE-05):**~~ **Respondida el 21 dic.** Fernando dejó andando Rust, Solana/Agave y Anchor 0.31.1 en WSL Ubuntu, con `anchor build` y las 7 pruebas pasando contra `solana-test-validator`. Falta solo anotar la versión exacta de Solana CLI y comprobar que `solana config get` apunte a Devnet.

## 7. Prueba de humo del 21 ene (gate DoR)

- [ ] `corepack yarn install --immutable` y `corepack yarn test` pasan en la máquina de Marcelo.
- [ ] `.env.local` v2 completo, sin valores de ejemplo.
- [ ] Las wallets W1 a W6 tienen saldo (comprobación de 3.3).
- [ ] La llave del verificador está en Netlify como variable secreta y no aparece en el repo.
- [ ] La consulta de Supabase de 5.2 devuelve `200`.
- [ ] El dominio de la demo está fijado y `WEBAUTHN_RP_ID` coincide con él.
- [x] WSL, `anchor build` y las 7 pruebas contra `solana-test-validator`: confirmado por Fernando el 21 dic.
- [ ] Versión de Solana CLI anotada y `solana config get` apuntando a Devnet.
- [ ] Despliegue previsto del 22 ene confirmado.
