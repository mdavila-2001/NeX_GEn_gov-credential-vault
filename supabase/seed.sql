-- Demo seed institutions for Bolivia GovTech Hackathon (MinEdu & SEGIP)
-- Replace or add additional Devnet authority wallets as needed.

insert into public.issuers (wallet_address, legal_name, institution_category, is_verified)
values
  (
    'J1yL8oK4gejBQquTzmLDr1htsoW7dFnqn6eFhDB2x5hV',
    'Ministerio de Educación - Bolivia (Demo)',
    'MinEdu',
    true
  ),
  (
    'SegipDemo1111111111111111111111111111111111',
    'SEGIP - Servicio General de Identificación Personal (Demo)',
    'Segip',
    true
  ),
  (
    'UagrmDemo1111111111111111111111111111111111',
    'Universidad Autónoma Gabriel René Moreno (Demo)',
    'University',
    true
  )
on conflict (wallet_address) do update set
  legal_name = excluded.legal_name,
  institution_category = excluded.institution_category,
  is_verified = excluded.is_verified;
