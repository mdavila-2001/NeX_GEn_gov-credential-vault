# Gherkin del cliente v2 (M1.4)

> Escenarios de aceptación de las historias **Must** de Marcelo: **A5** (insignias), **B1** (registro de Passkey), **B2** (compuerta biométrica), **C3** (llave AES no extraíble) y **D1** (expiración). Son documentación: el código y los tests se escriben desde el 22 de enero de 2027 (ver [`plan-marcelo-v2.md`](plan-marcelo-v2.md)).
>
> Las pantallas están en [`wireframes/m1-1-wireframes-cliente-v2.html`](wireframes/m1-1-wireframes-cliente-v2.html); los nombres de las cuentas y los payloads, en el plan de Fernando y en `docs/contrato-onchain-v2.md` (cuando exista).

## Convenciones

- Cada escenario lleva una etiqueta de tipo de prueba para convertirlo directo en test:
  - `@unit`: Vitest sobre lógica pura, con repositorio y API simulados (como `verify.test.ts` y `openVault.test.ts`).
  - `@api`: Vitest sobre la ruta con Supabase simulado (como `routes.test.ts`).
  - `@e2e`: Playwright contra la URL pública y Devnet real (M3.8).
- `@seguridad` marca un control que exige test de regresión (DoD).
- `@decision-C-n` marca un escenario que depende de una diferencia por resolver con Fernando (ver la sección "Alineación" del plan).
- `@propuesta` marca un escenario basado en una propuesta de los wireframes que el equipo aún no aprobó.
- Los textos entre comillas son los de los wireframes.

## Resumen y destino de los tests

| Historia | Escenarios | Tipo principal | Dónde vive el test (propuesta) |
|---|---|---|---|
| A5 · insignias | A5.1 – A5.10 | `@unit` + `@e2e` | `web/src/components/verifier/verify.test.ts`, `web/src/components/vault/openVault.test.ts` |
| B1 · registro de Passkey | B1.1 – B1.7 | `@unit` + `@api` | `web/src/lib/webauthn/*.test.ts` (nuevo), `web/src/app/api/__tests__/routes.test.ts` |
| B2 · compuerta biométrica | B2.1 – B2.10 | `@unit` + `@api` + `@e2e` | `web/src/components/issuance/issueFlow.test.ts`, `web/src/components/panel/panelLogic.test.ts`, `routes.test.ts` |
| C3 · llave no extraíble | C3.1 – C3.5 | `@unit` | `web/src/lib/crypto/crypto.test.ts`, `web/src/components/vault/openVault.test.ts` |
| D1 · expiración | D1.1 – D1.8 | `@unit` + `@e2e` | `web/src/components/verifier/verify.test.ts`, `openVault.test.ts` |

---

## A5 · Insignias de confianza del emisor

```gherkin
# language: es
Característica: Insignia de confianza del emisor en /verificar
  Para que un tercero sepa qué tan comprobado está quien emitió el documento
  Como verificador público sin wallet
  Quiero ver el nivel de verificación del emisor junto al veredicto

  Antecedentes:
    Dado que abro /verificar sin conectar wallet

  @unit @e2e
  Escenario: A5.1 Emisor con dominio verificado
    Dado una credencial activa cuyo emisor tiene verification_tier "DomainVerified" y dominio "universidad-ejemplo.edu.bo"
    Cuando arrastro el PDF original
    Entonces veo el veredicto "VÁLIDO"
    Y veo la insignia "Dominio .edu.bo verificado" con icono de visto
    Y veo el dominio "universidad-ejemplo.edu.bo" como texto

  @unit
  Escenario: A5.2 Emisor validado por la federación
    Dado una credencial activa cuyo emisor tiene verification_tier "FederatedRoot"
    Cuando arrastro el PDF original
    Entonces veo el veredicto "VÁLIDO"
    Y veo la insignia "Validado por federación" con el color de marca
    Y la insignia no usa el verde de "dominio verificado"

  @unit @seguridad
  Escenario: A5.3 Un emisor que se inscribió solo nunca muestra insignia verde
    Dado una credencial activa cuyo emisor tiene verification_tier "SelfClaimed"
    Cuando arrastro el PDF original
    Entonces veo el veredicto "EMISOR NO VERIFICADO"
    Y veo el texto "No aceptes este documento como válido"
    Y no veo "VÁLIDO" ni ninguna insignia verde

  @unit @seguridad
  Escenario: A5.4 El nombre no basta para suplantar a una universidad
    Dado un emisor "SelfClaimed" que se registró con el nombre "Universidad Ejemplo"
    Y otro emisor "DomainVerified" con el mismo nombre
    Cuando verifico un documento de cada uno
    Entonces solo el segundo muestra "Dominio .edu.bo verificado"
    Y el primero muestra el veredicto "EMISOR NO VERIFICADO"

  @unit
  Escenario: A5.5 No se puede confirmar al emisor
    Dado una credencial activa y un fallo al leer el nivel del emisor
    Cuando arrastro el PDF original
    Entonces veo el veredicto "EMISOR NO VERIFICADO"
    Pero no veo ningún error técnico en pantalla

  @unit @seguridad
  Escenario: A5.9 El emisor no verificado gana sobre revocado y vencido
    Dado una credencial de un emisor "SelfClaimed" que además está revocada y vencida
    Cuando la verifico
    Entonces veo "EMISOR NO VERIFICADO"
    Y no veo "REVOCADO" ni "EXPIRADO"

  @unit @decision-H-10
  Escenario: A5.10 Emisor verificado pero suspendido
    Dado una credencial vigente de un emisor con dominio verificado cuyo is_active es falso
    Cuando la verifico
    Entonces veo "EMISOR SUSPENDIDO"
    Y no veo "EMISOR NO VERIFICADO" ni "VÁLIDO"
    Y veo la insignia del dominio verificado junto al nombre del emisor

  @unit
  Escenario: A5.6 Un documento alterado no muestra insignia
    Dado un PDF modificado en 1 carácter
    Cuando lo arrastro
    Entonces veo "ALTERADO / NO REGISTRADO"
    Y no veo ninguna insignia de emisor
```

**Verificación de dominio desde el panel** (cliente de A3; el servidor es de Fernando):

```gherkin
  @unit @e2e
  Escenario: A5.7 El operador inicia la verificación de su dominio
    Dado un emisor "SelfClaimed" con dominio "universidad-ejemplo.edu.bo" y su wallet conectada
    Y el archivo /.well-known/gov-vault.json publicado en ese dominio declara su wallet
    Cuando en /panel pulso "Verificar mi dominio" y firmo el reto con la wallet
    Entonces veo "Verificando dominio…" mientras el servidor responde
    Y luego veo la insignia "Dominio .edu.bo verificado"

  @unit
  Escenario: A5.8 El dominio no se pudo comprobar
    Dado un emisor "SelfClaimed" y un dominio sin el archivo /.well-known/gov-vault.json
    Cuando pulso "Verificar mi dominio"
    Entonces veo "No pudimos comprobar tu dominio. Revisa que el archivo esté publicado en tu sitio."
    Y el emisor sigue como "SelfClaimed"
    Pero no veo el motivo técnico detallado del servidor
```

> A5.8 no muestra el motivo exacto del rechazo (dominio privado, redirección, tiempo agotado) a propósito: evita dar pistas a quien pruebe el endpoint. El control anti-SSRF se prueba en el servidor (Fernando).

---

## B1 · Registro de Passkey (cliente)

```gherkin
# language: es
Característica: Registro de la Passkey del operador en /panel
  Para poder emitir y revocar con huella, rostro o PIN
  Como operador institucional con su wallet conectada
  Quiero vincular mi dispositivo sin que mis datos biométricos salgan de él

  @unit
  Escenario: B1.1 Registro exitoso
    Dado un operador sin Passkey registrada
    Cuando en /panel pulso "Registrar mi dispositivo" y confirmo con mi huella, rostro o PIN
    Entonces veo "Dispositivo registrado" con la etiqueta del dispositivo y la fecha
    Y la pantalla pasa a ofrecer "Registrar otro dispositivo"

  @unit @api @seguridad
  Escenario: B1.2 El servidor solo recibe la llave pública
    Dado un registro de Passkey completado
    Cuando el cliente envía el resultado al servidor
    Entonces el servidor guarda solo credential_id, public_key, counter y la etiqueta del dispositivo
    Y no recibe ni guarda fotos, vectores ni datos biométricos

  @unit
  Escenario: B1.3 El operador cancela el cuadro del sistema
    Dado un operador que pulsa "Registrar mi dispositivo"
    Cuando cancela la confirmación del dispositivo
    Entonces veo "No se completó el registro"
    Y veo el botón "Intentar de nuevo"
    Pero el servidor no guarda nada

  @unit
  Escenario: B1.4 El navegador no soporta Passkeys
    Dado un navegador sin soporte de WebAuthn
    Cuando abro /panel
    Entonces veo "Este navegador no permite huella o rostro"
    Y el botón "Registrar mi dispositivo" está deshabilitado
    Y no se le pide nada al servidor

  @api @seguridad
  Escenario: B1.5 El reto de registro sirve una sola vez
    Dado un reto de registro ya usado
    Cuando el cliente lo presenta de nuevo
    Entonces el servidor responde con error y no guarda la Passkey

  @unit @propuesta
  Escenario: B1.6 Un operador registra más de un dispositivo
    Dado un operador con una Passkey registrada
    Cuando registra una segunda con la etiqueta "Celular de Registros"
    Entonces veo las dos en la lista de dispositivos
    Y cualquiera de las dos sirve para confirmar una emisión

  @unit @api @seguridad @decision-H-9
  Escenario: B1.7 Los nombres de los dispositivos piden firma
    Dado un operador con dos Passkeys registradas
    Cuando abro Seguridad del operador
    Entonces veo "2 dispositivos registrados" sin firmar nada
    Pero no veo las etiquetas de los dispositivos
    Y al pulsar "Ver mis dispositivos" y firmar con mi wallet veo "Laptop de Posgrado" y "Celular de Registros"
```

---

## B2 · Compuerta biométrica al emitir o revocar (cliente)

```gherkin
# language: es
Característica: Compuerta biométrica antes de emitir o revocar
  Para dejar constancia de que una persona autorizó la acción en su dispositivo
  Como operador institucional
  Quiero confirmar con huella, rostro o PIN antes de que se suba o firme algo

  Antecedentes:
    Dado un operador con Passkey registrada y su wallet conectada

  @unit @e2e
  Escenario: B2.1 Emitir con confirmación biométrica
    Dado un PDF cargado en /emitir
    Cuando pulso "Emitir" y confirmo con mi huella, rostro o PIN antes de 60 segundos
    Entonces veo "Identidad confirmada"
    Y recién entonces se sube el archivo cifrado
    Y se pide la firma en la wallet
    Y veo el enlace y el QR de la bóveda

  @unit @e2e
  Escenario: B2.2 Revocar con confirmación biométrica
    Dado una credencial activa en /panel
    Cuando pulso "Revocar" y confirmo con mi huella, rostro o PIN
    Entonces se pide la firma de revocación en la wallet
    Y la credencial pasa a "Revocada"

  @unit @seguridad
  Escenario: B2.3 Nada sale antes de confirmar
    Dado un operador que aún no confirmó su identidad
    Cuando intento emitir
    Entonces no se envía ninguna petición de subida
    Y no se abre la firma de la wallet

  @unit @api @seguridad
  Escenario: B2.4 El reto vencido no sirve
    Dado un reto de confirmación emitido hace más de 60 segundos
    Cuando intento usarlo
    Entonces veo "Pasó 1 minuto"
    Y veo el botón "Pedir un nuevo reto"
    Pero no se sube ni se firma nada

  @api @seguridad
  Escenario: B2.5 El token de confirmación se usa una sola vez
    Dado un upload que ya consumió su token de confirmación
    Cuando alguien reenvía la misma petición con ese token
    Entonces el servidor la rechaza

  @api @seguridad
  Escenario: B2.6 El token está atado a un documento
    Dado un token emitido para el documento "9f2c…a41e"
    Cuando se usa para subir un documento con otro hash
    Entonces el servidor lo rechaza

  @unit
  Escenario: B2.7 El operador cancela la confirmación
    Dado un operador que pulsa "Emitir"
    Cuando cancela el cuadro de huella, rostro o PIN
    Entonces veo "Cancelaste la confirmación"
    Y veo que "No se subió ni firmó nada"

  @unit
  Escenario: B2.8 Operador sin Passkey
    Dado un operador sin Passkey registrada
    Y la consulta pública de la wallet responde solo si tiene Passkey y cuántas
    Cuando pulso "Emitir" o "Revocar"
    Entonces veo "Primero registra tu dispositivo"
    Y el botón "Ir al panel" me lleva al registro
    Pero no se abre ningún reto

  @api @seguridad @decision-C-3
  Escenario: B2.9 El upload exige la firma de la wallet además de la confirmación
    Dado una petición de subida con un token de confirmación válido pero sin la firma de la wallet
    Cuando llega al servidor
    Entonces el servidor la rechaza

  @unit @api @decision-H-11
  Escenario: B2.10 Revocar pide una sola firma de la wallet
    Dado un operador con Passkey que confirmó la revocación con su dispositivo
    Cuando firma la transacción de revocación en su wallet
    Entonces no se le pide firmar ningún otro mensaje
    Y el registro de auditoría se envía con la firma de la transacción y el token de un solo uso
```

---

## C3 · Llave AES no extraíble en la bóveda

```gherkin
# language: es
Característica: La llave de descifrado no se puede sacar del navegador
  Para reducir el daño si una página es atacada con código malicioso (XSS)
  Como ciudadano que abre su bóveda
  Quiero que la llave del fragmento #k= solo pueda descifrar

  @unit @seguridad
  Escenario: C3.1 La bóveda importa la llave sin permitir exportarla
    Dado un enlace /boveda#c=<hash>&k=<llave>
    Cuando la bóveda importa la llave
    Entonces la llave queda con extractable = false
    Y sus usos son solo ["decrypt"]

  @unit @seguridad
  Escenario: C3.2 Exportar o cifrar con la llave de la bóveda falla
    Dado la llave importada por la bóveda
    Cuando se intenta exportarla con crypto.subtle.exportKey
    Entonces la operación falla
    Y cifrar con esa llave también falla

  @unit
  Escenario: C3.3 La bóveda sigue descifrando el PDF
    Dado un archivo .enc válido y su llave
    Cuando la bóveda lo descifra con la llave no extraíble
    Entonces el PDF resultante es idéntico al original
    Y su hash coincide con el registrado on-chain

  @unit
  Escenario: C3.4 La emisión sigue pudiendo exportar la llave que genera
    Dado un operador que emite una credencial
    Cuando la app genera la llave AES
    Entonces puede exportarla en base64url para armar el enlace #k=
    Y la llave de emisión es distinta de la que importa la bóveda

  @unit
  Escenario: C3.5 Las llaves inválidas siguen rechazadas
    Dado un enlace con una llave de largo o formato incorrecto
    Cuando la bóveda intenta importarla
    Entonces veo el mismo error de "llave inválida" que en v1
```

> Nota de implementación: en v1 `importKeyB64u` importa con `extractable = true` y usos `["encrypt", "decrypt"]`, y `VaultViewer` la inyecta en `openVault` como `importKey`. El cambio debe poder probarse inyectando la función de importación de la bóveda, como ya hace `openVault.test.ts`.

---

## D1 · Expiración (cliente)

```gherkin
# language: es
Característica: Estado EXPIRADO en la verificación y en la bóveda
  Para distinguir un documento vencido de uno anulado
  Como verificador público o ciudadano
  Quiero ver cuándo venció la credencial

  @unit @e2e
  Escenario: D1.1 Documento vencido (escenario clave del plan maestro)
    Dado una CredentialAccount activa con expires_at menor al reloj actual de Solana
    Cuando un tercero arrastra el PDF original en /verificar sin conectar wallet
    Entonces la interfaz muestra el estado "EXPIRADO"
    Y muestra la fecha de vencimiento
    Y muestra el enlace a Solana Explorer

  @unit
  Escenario: D1.2 Documento vigente con fecha de vencimiento
    Dado una credencial activa con expires_at en el futuro
    Cuando la verifico
    Entonces veo "VÁLIDO"
    Y veo "Vigente hasta" con esa fecha

  @unit
  Escenario: D1.3 Documento sin vencimiento
    Dado una credencial activa con expires_at igual a 0
    Cuando la verifico
    Entonces veo "VÁLIDO"
    Y veo "Sin vencimiento"
    Y nunca aparece "EXPIRADO"

  @unit @decision-H-10
  Escenario: D1.4 Revocado gana sobre vencido
    Dado una credencial revocada cuyo expires_at ya pasó
    Cuando la verifico
    Entonces veo "REVOCADO"
    Y no veo "EXPIRADO"

  @unit @decision-H-10
  Escenario: D1.8 Orden completo de los veredictos
    Dado una credencial revocada, vencida, de un emisor suspendido
    Cuando la verifico
    Entonces veo "REVOCADO"
    Pero si no estuviera revocada veo "EXPIRADO"
    Y si tampoco estuviera vencida veo "EMISOR SUSPENDIDO"
    Y el único que gana sobre todos es "EMISOR NO VERIFICADO"

  @unit
  Escenario: D1.5 En el límite exacto
    Dado una credencial con expires_at igual a la hora actual de Solana
    Cuando la verifico
    Entonces veo "VÁLIDO"
    Pero un segundo después veo "EXPIRADO"

  @unit @seguridad
  Escenario: D1.6 El reloj es el de Solana, no el del navegador
    Dado un navegador con la fecha adelantada un año
    Y una credencial cuyo expires_at es mañana según el reloj de Solana
    Cuando la verifico
    Entonces veo "VÁLIDO"

  @unit @e2e
  Escenario: D1.7 La bóveda también muestra el estado
    Dado una credencial vencida
    Cuando el ciudadano abre su enlace /boveda#c=…&k=…
    Entonces veo "EXPIRADO" con la fecha de vencimiento
    Y puede descargar su PDF
```

> **Decisiones que cambian estos escenarios:**
> - **B2.9:** depende de la decisión C-3 (el upload exige las dos autenticaciones).
> - **D1.4 y D1.8:** confirmados por Fernando (H-10). Orden final: EMISOR NO VERIFICADO > REVOCADO > EXPIRADO > EMISOR SUSPENDIDO > VÁLIDO (A5.9, A5.10).
> - **D1.5:** vencida cuando `expires_at` es menor que el reloj; en el instante exacto sigue vigente. Confirmado por el contrato v2 (sección 1.4).
> - **D1.6:** el reloj de Solana se obtiene del cluster: sysvar `Clock` (`unix_timestamp`, offset 32) o `getBlockTime`, nunca `Date.now()`. Confirmado por el contrato v2.
> - **B1.6:** varias Passkeys por operador es propuesta de los wireframes.

---

## Checklist de cierre de M1.4

- [x] Al menos un escenario feliz y uno de error por historia (A5, B1, B2, C3, D1).
- [x] Reutiliza los 3 escenarios clave del plan maestro (§5) sin contradecirlos: dominio verificado (A5.1, A5.7), compuerta biométrica (B2.1 y B2.4) y credencial expirada (D1.1).
- [x] Cada escenario tiene etiqueta de tipo de prueba y destino propuesto del test.
- [ ] Revisados por Fernando (en especial `@api` y `@decision-*`).
- [ ] Revisados por el equipo junto con los wireframes (M1.1).
