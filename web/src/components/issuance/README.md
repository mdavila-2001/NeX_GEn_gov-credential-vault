# Emisión institucional (`/emitir`)

Flujo: `hashFile` → `getCredential` (aviso "ya registrado") → `generateKey` + `encryptFile` →
`uploadEncrypted` → `issueCredential` → enlace `/boveda#c=…&k=…` + QR.

`generateKey`, `encryptFile`, `exportKeyB64u` y `buildVaultFragment` de `@/lib/crypto` los implementa la
sesión A; hasta mergear esa rama el envío del formulario muestra "módulo de cifrado no disponible". El flujo
completo se puede probar en el navegador tras el merge de A. Los tests (`issueFlow.test.ts`) mockean esas funciones.
