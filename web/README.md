# GovCredential Vault — Web (Next.js)

Frontend y API Routes del monorepo `gov-credential-vault`. La arquitectura, el contrato on-chain y el flujo de
demo están documentados en el [README raíz](../README.md) y en [`docs/`](../docs/).

## Desarrollo local

```bash
yarn install
cp .env.example .env.local   # completar SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY
yarn dev                     # http://localhost:3000
```

`NEXT_PUBLIC_USE_MOCKS=true` ejecuta la UI sin Devnet ni Supabase (localStorage/IndexedDB). Es opt-in y está
prohibido en el despliegue de producción de Netlify.

## Verificación

```bash
yarn vitest run   # tests unitarios (sin red: mocks inyectados)
yarn tsc --noEmit
yarn lint
yarn build
```
