# Validación de la demo v1 en Netlify (M0.1)

> **Estado:** plantilla del 21 dic 2026, **sin resultados todavía**. Marcelo la llena al probar la URL pública. No se anota ningún resultado que no se haya visto en pantalla.

**Qué se valida:** que la demo v1 sirve para las entrevistas (plan M0.1): se abre `/verificar` sin cuenta ni wallet, el PDF válido da `VÁLIDO` y el PDF alterado en 1 carácter da `ALTERADO / NO REGISTRADO`.

## 1. Datos de la prueba

| Campo | Valor |
|---|---|
| Fecha y hora | |
| URL | https://nex-gen-governance-credentials.netlify.app/verificar |
| Navegador y versión (escritorio) | |
| Navegador y versión (móvil) | |
| Modo incógnito | Sí / No |
| Commit desplegado (Netlify → Deploys) | |
| Quién probó | Marcelo |

**Sobre el commit desplegado:** Netlify redespliega con cada cambio en `main`, aunque sea solo documentación, así que el commit desplegado será **más nuevo** que la etiqueta `v1.0.0-baseline` (`c2f5e09`, 21 dic). Lo que importa es que el código sea el mismo. Al 21 dic no hay ninguna diferencia entre la etiqueta y `main` en `web/`, `netlify.toml`, `anchor/` ni `supabase/` (`git diff --stat v1.0.0-baseline origin/main -- web netlify.toml anchor supabase` sale vacío). Repetirlo el día de la prueba.

## 2. Preparar los PDFs (depende de M0.2)

El PDF válido tiene que estar **emitido en Devnet con el Program ID v1** (`3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko`). Sin eso, `/verificar` lo mostrará como alterado o no registrado.

- **PDFs:** [`pdfs/titulo-valido-05.pdf`](pdfs/titulo-valido-05.pdf) para emitir y [`pdfs/titulo-alterado-05.pdf`](pdfs/titulo-alterado-05.pdf) para el caso alterado (no se emite). Difieren en un carácter (nota 78 → 79).
- **Emisión:** desde `/emitir`, con una wallet cuyo emisor esté registrado en v1 y figure como verificado en el directorio (tabla `issuers` de Supabase). La demo v1 tiene un emisor registrado (README del repo, "TX Registro Emisor Demo MinEdu", cuenta `632Tdefr7SPzHj4JbS9KQfL8hKbk3qbf5tYRa9vbLRHv`).
- **Quién emite (respuesta de Fernando, 21 dic):** la wallet del emisor demo MinEdu es de Fernando. La emisión de `titulo-valido-05` en v1 la hace él con su propia llave y le pasa la firma de la transacción a Marcelo. **Nadie comparte llaves privadas**; solo se comparte la firma, que es pública.
- **Estado (21 dic):** Fernando informó que el Supabase de producción volvió a responder (MinEdu Demo sigue con `is_verified = true`) y que emitió `titulo-valido-05` en v1. Los datos están abajo. Falta que Marcelo confirme que `/api/issuers` responde `200` y haga la prueba de la sección 3.
- Al emitir, anotar la firma de la transacción y marcar el uso en la tabla "Control de uso" de [`pdfs/README.md`](pdfs/README.md).

| Dato | Valor |
|---|---|
| Wallet emisora (MinEdu Demo, de Fernando) | `J1yL8oK4gejBQquTzmLDr1htsoW7dFnqn6eFhDB2x5hV` |
| PDA del emisor | `632Tdefr7SPzHj4JbS9KQfL8hKbk3qbf5tYRa9vbLRHv` |
| Huella SHA-256 del PDF | `e5baf3dff0597d3f63408ba2a336c342c09f558aefb3eff6f16227e9ecad067b` |
| PDA de la credencial | `LJL7nv5JfYwJHiQiGsSS3iuCSPsBkW3s3Xujxrj8BnQ` |
| Firma de la transacción (Devnet) | `4qbPNVitfGNfuo1h6Rhoef596HwLUup3Ck9MSWg12r6ze9wi38Ch5FaC4iJmFwDikRD6XScnR3LVMdsNaWDZBcFf` |
| Fecha de emisión | 21 dic 2026 (según Fernando) |
| Verificada en Solana Explorer | Pendiente (Marcelo). Comprobado sin red el 21 dic: la huella del PDF del repo coincide con la informada y ambas PDA salen de `["credential", huella]` y `["issuer", wallet]` con el Program ID v1 |

### 2.1 Antes de emitir y de probar: Supabase tiene que responder

El 21 dic Fernando comprobó que `https://nex-gen-governance-credentials.netlify.app/api/issuers` responde **500** con `{"error":"Error consultando emisores"}`. La causa más probable es que el proyecto de Supabase de producción esté **pausado por inactividad** (los proyectos del plan gratuito se pausan tras un tiempo sin uso).

**Por qué importa:** `/verificar` consulta el directorio de emisores. Si esa consulta falla, la demo no muestra un error: trata al emisor como no confiable y muestra `EMISOR NO VERIFICADO` (el código usa `getIssuerProfile(...).catch(() => null)`). Es decir, **con Supabase caído ni un PDF válido da `VÁLIDO`**. El PDF alterado sí sigue dando `ALTERADO / NO REGISTRADO`, porque ese camino no consulta el directorio. Una prueba con solo el PDF alterado puede salir bien y ocultar el problema.

**De quién es el proyecto:** el Supabase de producción está en la cuenta de **Fernando**, no en la de Marcelo. Si vuelve a caer, quien lo restaura es él (panel de Supabase → proyecto → "Restore project"). Marcelo solo tiene su proyecto de desarrollo (M2.4). Esto es lo que pasó el 21 dic: Fernando lo restauró y lo confirmó.

**Cómo comprobar que el directorio responde** (cualquier persona, desde cualquier terminal):

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://nex-gen-governance-credentials.netlify.app/api/issuers
```

Debe imprimir `200`. Si imprime `500`, el proyecto está pausado o las variables `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` de Netlify no coinciden con el proyecto: avisar a Fernando.

**Cómo evitar que se repita:** Fernando dejará un trabajo programado en GitHub Actions, sin secretos en el archivo, que consulta `GET /api/issuers` cada 3 días y falla si no responde `200`. Así la base gratuita no se pausa antes del 25 ene y el equipo se entera si cae. Mientras ese trabajo no exista en `main`, conviene repetir el `curl` antes de cada entrevista (está en la lista previa de [`apoyo-entrevistas-m2-5.md`](apoyo-entrevistas-m2-5.md)).

| Fecha | Quién | Qué se hizo |
|---|---|---|
| 21 dic | Fernando | Detectó el 500 en `/api/issuers` |
| 21 dic | Fernando | Proyecto de producción arriba; MinEdu Demo con `is_verified = true` |
| 21 dic | Fernando | Acordó dejar el trabajo programado de GitHub Actions (cada 3 días) |
| | | `/api/issuers` responde 200 (comprobado por Marcelo) |

## 3. Casos de la prueba

Hacer cada caso en **escritorio** y en **móvil**, en incógnito.

| # | Caso | Resultado esperado | Escritorio | Móvil |
|---|---|---|---|---|
| 1 | Abrir `/verificar` sin conectar wallet | La página carga y no pide wallet ni cuenta | | |
| 2 | Arrastrar `titulo-valido-05.pdf` | `VÁLIDO`, nombre del emisor, fecha y enlace a Solana Explorer (Devnet) | | |
| 3 | Arrastrar `titulo-alterado-05.pdf` | `ALTERADO / NO REGISTRADO` | | |
| 4 | Pulsar "Ver en Solana Explorer" | Abre la cuenta del caso 2 en Devnet | | |
| 5 | Arrastrar un archivo que no sea PDF | Aviso "no es un PDF" y no se hace ninguna consulta | | |

Marcar cada celda con `OK` o describir el fallo. Si algo falla, anotar la hora y repetir una vez antes de darlo por fallo.

## 4. Criterios del plan

- [ ] `/api/issuers` responde `200` (sección 2.1).
- [ ] Funciona en escritorio y en móvil.
- [ ] Sin errores en la consola del navegador (DevTools → Console, con el filtro en "Errors").
- [ ] No pide conectar wallet en `/verificar` (el botón "Conectar wallet" del encabezado es visible pero no hace falta pulsarlo).
- [ ] Tiempo hasta el resultado anotado (sección 5).
- [ ] Capturas guardadas para el README (sección 6).

## 5. Tiempo hasta el resultado

Mide el tiempo entre soltar el archivo y que aparezca el veredicto, sin contar la carga de la página.

1. Abrir `/verificar`, abrir DevTools → Console y pegar este código **antes** de arrastrar el PDF:

```js
const t0=performance.now();new MutationObserver((_,o)=>{const el=document.querySelector('[data-status]');if(el){console.log(el.dataset.status,Math.round(performance.now()-t0),'ms');o.disconnect()}}).observe(document.body,{childList:true,subtree:true});
```

2. Arrastrar el PDF. La consola imprime el veredicto y los milisegundos (por ejemplo `VALID 840 ms`). El código mide desde que se pega, así que hay que arrastrar el archivo enseguida.
3. Repetir tres veces por caso y anotar los tres valores. La primera consulta suele ser más lenta.

| Caso | Corrida 1 | Corrida 2 | Corrida 3 |
|---|---|---|---|
| Válido (escritorio) | | | |
| Alterado (escritorio) | | | |
| Válido (móvil) | | | |

En móvil la consola no está a mano: cronometrar con el reloj del teléfono o con una grabación de pantalla.

El código se probó el 21 dic contra la demo local en modo mock y funciona (imprimió `TAMPERED 61 ms`). Ese tiempo no vale: en mock no se consulta Solana. Los tiempos reales dependen del RPC de Devnet.

## 6. Capturas para el README

Guardar en `docs/demo/capturas/` (carpeta nueva) con estos nombres:

| Archivo | Qué muestra |
|---|---|
| `verificar-valido-escritorio.png` | Caso 2 en escritorio |
| `verificar-alterado-escritorio.png` | Caso 3 en escritorio |
| `verificar-valido-movil.png` | Caso 2 en móvil |
| `explorer-credencial.png` | Caso 4 |

Usar PDFs ficticios solamente. Antes de subir una captura, comprobar que no se vea ninguna wallet conectada, correo ni otra pestaña.

## 7. Resultado

| Campo | Valor |
|---|---|
| Resultado general | Aprobada / Aprobada con observaciones / No aprobada |
| Observaciones | |
| Problemas encontrados (con hora y pasos) | |
| ¿Se puede usar en las entrevistas del 5–16 ene? | Sí / No |

**Hallazgos ya conocidos de la demo v1** (de la prueba local del 21 dic, detalle en [`apoyo-entrevistas-m2-5.md`](apoyo-entrevistas-m2-5.md)): en el móvil el veredicto queda bajo la primera pantalla; el botón "Conectar wallet" se ve en `/verificar`; hay jerga en varios textos. Ninguno impide verificar. Confirmar si se repiten en Netlify.
