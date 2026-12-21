# Capa 1 (cliente) — estado y desarrollo local

## Estado
Las cinco tareas de la Capa 1 (cripto, verificador, emisión, panel con revocación y bóveda) están integradas en `main`
junto con el programa Anchor desplegado en Devnet, las API Routes y el esquema de Supabase.

| Tarea | Ubicación en el código |
|---|---|
| Cripto (AES-GCM, `.enc`, llave en fragmento) | `web/src/lib/crypto/**` |
| Verificador público | `web/src/app/verificar/**`, `web/src/components/verifier/**` |
| Emisión institucional | `web/src/app/emitir/**`, `web/src/components/issuance/**`, `web/src/lib/solana/instructions/issue.ts` |
| Panel + revocación | `web/src/app/panel/**`, `web/src/components/panel/**`, `web/src/lib/solana/instructions/revoke.ts` |
| Bóveda ciudadana | `web/src/app/boveda/**`, `web/src/components/vault/**` |

Contrato entre capas: `docs/contrato-onchain.md`.

## Pendientes conocidos
- Unificar la plataforma de despliegue: el repo tiene `netlify.toml`, pero el README y los mensajes de límite de subida (4 MiB) hablan de Vercel.
- Completar en el README la URL de producción y el enlace al video de la demo.
- Sustituir `codecs.ts` e `instructions/*` manuales por un cliente generado con Codama a partir de `anchor/idl/gov_credential_vault.json`.
- Modelo de confianza v2: `ConfigAccount` con admin on-chain (hoy `register_issuer` es abierto y la validez depende del directorio off-chain `issuers.is_verified`).

## Desarrollo local
```bash
cd web
cp .env.example .env.local   # Devnet + Supabase reales; USE_MOCKS=true sólo para trabajo offline
yarn install
yarn dev          # http://localhost:3000
yarn test         # vitest
yarn lint && yarn typecheck && yarn build
```
