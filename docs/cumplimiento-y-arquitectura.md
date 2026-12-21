# Matriz Corta de Arquitectura, Seguridad y Cumplimiento (`D4`)

> Enfoque pragmático para pilotos universitarios y entidades emisoras en Bolivia: **arquitectura Zero-PII verificable en código hoy**, con hoja de ruta de interoperabilidad abierta sin bloquear adopción por trámites previos.

---

## 1. Controles Técnicos Mapeados a Estándares

| Dominio / Marco | Qué exige el estándar | Cómo lo implementa NeX_GEn Gov-Credential Vault | Evidencia verificable (`v1` / `v2`) |
|---|---|---|---|
| **Zero-PII & ISO/IEC 27701 (Privacidad)** | Minimización de datos personales y control sobre almacenamiento público | El PDF jamás toca blockchain ni servidores en texto plano; solo se ancla `SHA-256` (`doc_hash`). En `/boveda` la clave AES vive únicamente en el fragmento `#k=` y se importa con `extractable = false` (`v2`). | `web/src/lib/crypto/*`, `CredentialAccount` sin PII |
| **FIDO2 / WebAuthn & NIST SP 800-63** | Autenticación multifactor resistente a phishing sin exponer datos biométricos | Passkeys nativas del dispositivo (Windows Hello, TouchID, FaceID) antes de emitir o revocar (`v2`), verificadas en servidor mediante retos de un solo uso (TTL 60 s). Cero imágenes o vectores biométricos en BD. | `operator_passkeys`, `/api/webauthn/*` (`v2`) |
| **ISO/IEC 27001 / 27017 / 27018** | Seguridad de la información y controles en servicios cloud | Bucket privado `credentials` con cifrado AES-256-GCM en cliente, RLS habilitado en PostgreSQL, Service Role aislada en servidor y cabeceras HTTP estrictas (CSP, HSTS, `frame-ancestors: 'none'`). | `supabase/migrations/*`, `web/src/lib/security/headers.ts` |
| **OWASP ASVS N2 & Solana Sealevel Attacks** | Validación de entradas, SSRF, replay, signers y cuentas PDA | Validación Zod estricta, `Content-Length` previo a `arrayBuffer()`, `nonce` único en `auth_challenges`, protección anti-SSRF en `verify-domain`, PDAs canónicas y rechazo de `doc_hash == [0u8; 32]`. | `anchor/programs/*`, `web/src/app/api/**` |
| **COBIT 2019 (Gobierno de TI)** | Segregación de funciones y trazabilidad auditable | Separación entre `RootConfig.admin` (frío) y `domain_verifier` (servidor), cuentas `OperatorAccount` con permisos separados (`can_issue` / `can_revoke`), y auditoría con `webauthn_assertion_hash` sin PII. | `RootConfig`, `OperatorAccount`, `verification_logs` (`v2`) |
| **W3C Verifiable Credentials 2.0** | Formato interoperable estándar para credenciales digitales | Exportación opcional en `/boveda` (`v2`, D2) con estructura `issuer` (`did:sol:devnet:...` o dominio verificado), `credentialSubject` (hash y metadatos locales), `credentialStatus` y prueba Solana. | Botón *Exportar JSON (W3C VC)* (`v2`) |

---

## 2. Alineación Regulatoria Bolivia (Por Fases de Adopción)

| Fase | Público / Marco | Cómo encaja el protocolo |
|---|---|---|
| **Fase 1 (Piloto actual — Botton-Up)** | Universidades privadas, unidades de posgrado, institutos técnicos y colegios profesionales (Santa Cruz) | Adopción en días mediante verificación criptográfica por dominio DNS oficial (`https://<dominio>/.well-known/gov-vault.json`) sin esperar integraciones estatales previas. |
| **Fase 2 (Interoperabilidad Pública — AGETIC / Ley 164 ATT-ADSIB)** | Entidades del Estado (MinEdu, SEDUCA, SEGIP, ADSIB / AGETIC) | Arquitectura abierta basada en estándares W3C, hashes SHA-256 y gobernanza federada (`RootConfig.admin` preparado para firma institucional múltiple / autoridad raíz AGETIC), alineada a principios de interoperabilidad y ciudadanía digital sin almacenar PII en cadena pública. |
| **Fase 3 (Expansión Sectorial — Fuera del piloto universitario)** | Entidades reguladas por **ASFI** (constancias financieras/banca) y **APS** (pólizas y certificados de seguros) | Verticales de expansión futuras sobre el mismo motor `Zero-PII`, fuera del alcance de la demo académica actual para mantener claridad de producto. |
