# Supabase Schema & Storage (`gov-credential-vault`)

1. Abre tu proyecto en Supabase → **SQL Editor**.
2. Ejecuta primero `migrations/001_initial_schema.sql` (crea tablas `issuers`, `verification_logs` en `snake_case`, políticas RLS y el bucket privado `credentials`).
3. Ejecuta luego `seed.sql` para cargar las instituciones demo de Bolivia (MinEdu, SEGIP y Universidad).
4. Configura en `web/.env.local` (y en Netlify: Site configuration → Environment variables):
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` *(solo en servidor, nunca `NEXT_PUBLIC_`)*
