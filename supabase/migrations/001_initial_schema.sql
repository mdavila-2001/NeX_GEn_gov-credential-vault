-- NeX_GEn Gov-Credential Vault (Bolivia GovTech)
-- Initial PostgreSQL schema (snake_case, Zero-PII) + Private Storage Bucket

create extension if not exists pgcrypto;

-- 1. Authorized Institutional Directory (MinEdu / SEDUCA, Universities, SEGIP)
create table if not exists public.issuers (
  wallet_address text primary key check (wallet_address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  legal_name text not null check (char_length(legal_name) between 1 and 64),
  institution_category text not null check (institution_category in ('MinEdu', 'University', 'Segip')),
  is_verified boolean not null default false,
  created_at timestamptz not null default now()
);

-- 2. Public Zero-PII Verification Audit Trail
create table if not exists public.verification_logs (
  id uuid primary key default gen_random_uuid(),
  doc_hash_hex text not null check (doc_hash_hex ~ '^[0-9a-f]{64}$'),
  credential_type text null check (
    credential_type is null or credential_type in (
      'AcademicDegree',
      'BaccalaureateDiploma',
      'SegipCertificate',
      'PropertyTitle'
    )
  ),
  verification_result text not null check (verification_result in ('VALID', 'TAMPERED', 'REVOKED')),
  verified_at timestamptz not null default now()
);

create index if not exists idx_verification_logs_doc_hash_hex
  on public.verification_logs (doc_hash_hex);

create index if not exists idx_verification_logs_verified_at
  on public.verification_logs (verified_at desc);

-- 3. Row Level Security (Service role bypasses RLS from Next.js server API routes)
alter table public.issuers enable row level security;
alter table public.verification_logs enable row level security;

drop policy if exists "issuers_public_read" on public.issuers;
create policy "issuers_public_read"
  on public.issuers
  for select
  to anon, authenticated
  using (true);

-- No direct client inserts/updates on verification_logs or issuers (server API routes only)
drop policy if exists "verification_logs_public_read" on public.verification_logs;
create policy "verification_logs_public_read"
  on public.verification_logs
  for select
  to anon, authenticated
  using (true);

-- 4. Private Storage Bucket for Client-Encrypted (.enc) Document Blobs
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'credentials',
  'credentials',
  false,
  10485760, -- 10 MiB max encrypted PDF blob
  array['application/octet-stream']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
