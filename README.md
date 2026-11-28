# NeX_GEn_gov-credential-vault

Bóveda de credenciales gubernamentales con arquitectura híbrida **Zero-Trust / Cero-PII**: el documento se cifra en el navegador (AES-GCM) y se guarda en Supabase Storage; su huella SHA-256 y el sello de la institución emisora viven en Solana (programa Anchor `gov_credential_vault`).

| Carpeta | Contenido | Responsable |
|---|---|---|
| `web/` | Next.js 16 + Web Crypto + `@solana/kit` (Capa 1) y API Routes (Capa 3) | Marcelo / Fernando |
| `anchor/` | Programa Anchor (Capa 2) | Fernando |
| `docs/contrato-onchain.md` | Contrato entre capas: cuentas, instrucciones, endpoints, formatos | Ambos |
| `docs/tareas-marcelo.md` | Reparto de tareas de la Capa 1 | Marcelo |

Arranque rápido del frontend: ver `docs/tareas-marcelo.md#desarrollo-local`.
