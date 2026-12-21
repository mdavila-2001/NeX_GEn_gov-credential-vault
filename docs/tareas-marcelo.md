# Capa 1 (cliente) — reparto de tareas de Marcelo

> Planificación v2 (hitos, criterios de aceptación y DoD): [`plan-marcelo-v2.md`](plan-marcelo-v2.md). Plan maestro: [`plan-maestro-v2-sprints.md`](plan-maestro-v2-sprints.md). Plan técnico de Fernando: [`plan-v2-seguridad-y-cuentas.md`](plan-v2-seguridad-y-cuentas.md).

Base común: rama `ccr-e2399fa3-qm44e1` (fundación + contrato en `docs/contrato-onchain.md`).
Cada tarea se trabaja en su propia rama y **sólo toca sus archivos**, para que los merges no choquen.

| Tarea | Rama | Archivos propios |
|---|---|---|
| A. Cripto (AES-GCM, `.enc`, llave en fragmento) | `feat/marcelo-crypto` | `web/src/lib/crypto/**` |
| B. Verificador público | `feat/marcelo-verificador` | `web/src/app/verificar/**`, `web/src/components/verifier/**` |
| C. Emisión institucional | `feat/marcelo-emision` | `web/src/app/emitir/**`, `web/src/components/issuance/**`, `web/src/lib/solana/instructions/issue.ts` |
| D. Panel + revocación | `feat/marcelo-panel` | `web/src/app/panel/**`, `web/src/components/panel/**`, `web/src/lib/solana/instructions/revoke.ts` |
| E. Bóveda ciudadana | `feat/marcelo-boveda` | `web/src/app/boveda/**`, `web/src/components/vault/**` |

Archivos de contrato (no se editan sin coordinar): `web/src/types/credential.ts`, `web/src/lib/solana/{repository,codecs,pda,config}.ts`, `web/src/lib/api/client.ts`, `web/src/app/layout.tsx`.

Orden de merge sugerido a `dev`: fundación → A → B, D → C, E.

## Puntos de integración con Fernando
- `NEXT_PUBLIC_PROGRAM_ID` real tras `anchor keys sync` → `NEXT_PUBLIC_USE_MOCKS=false`.
- IDL (`target/idl/gov_credential_vault.json`) → generar cliente con Codama y retirar `codecs.ts` + `instructions/*` manuales.
- API Routes de `docs/contrato-onchain.md §2`.
- Confirmar supuesto: `CredentialAccount.issuer` = wallet authority.

## Desarrollo local
```bash
cd web
cp .env.example .env.local   # modo mock por defecto
yarn install
yarn dev          # http://localhost:3000
yarn test         # vitest
yarn lint && yarn typecheck && yarn build
```
