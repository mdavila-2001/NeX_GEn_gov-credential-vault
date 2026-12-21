# Validación de la demo v1 en Netlify (M0.1)

> **Estado (21 dic 2026):** **Prueba A hecha** en el navegador de la sesión de Claude Code (Chromium sin interfaz, contexto limpio, equivalente a incógnito), contra la URL pública y Devnet reales. **Prueba B simulada hecha** el mismo día (sección 5.1: Android e iPhone SE emulados, zona horaria y red de Bolivia simuladas). **Sigue pendiente la prueba B real:** un teléfono de verdad y la red de Marcelo. Lo anotado abajo es lo que se vio y midió; nada está inventado.

**Límites de la prueba A:** el navegador corre en la nube, así que los tiempos no representan los de una persona en Bolivia; el "móvil" es un iPhone 13 emulado (pantalla y agente de usuario, no un teléfono real); no se abrió la página de Solana Explorer (la sesión no llega a ese sitio): la credencial se comprobó consultando el RPC de Devnet.

**Qué se valida:** que la demo v1 sirve para las entrevistas (plan M0.1): se abre `/verificar` sin cuenta ni wallet, el PDF válido da `VÁLIDO` y el PDF alterado en 1 carácter da `ALTERADO / NO REGISTRADO`.

## 1. Datos de la prueba

| Campo | Valor |
|---|---|
| Fecha y hora | 21 dic 2026, después de las 18:28 UTC (la emisión es de ese minuto) |
| URL | https://nex-gen-governance-credentials.netlify.app/verificar |
| Navegador y versión (escritorio) | Chromium 158.0.8127.36 (Playwright), 1280 × 900 |
| Navegador y versión (móvil) | Chromium 158 con el perfil de iPhone 13 (emulado) |
| Modo incógnito | Equivalente: contexto nuevo sin cookies ni caché en cada corrida |
| Commit desplegado (Netlify → Deploys) | No consultado (la sesión no tiene acceso al panel de Netlify). Marcelo: anotarlo desde Deploys |
| Quién probó | Prueba A: Claude Code, por pedido de Marcelo. Prueba B: Marcelo |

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
| 1 | Abrir `/verificar` sin conectar wallet | La página carga y no pide wallet ni cuenta | OK. Carga sin pedir nada; el botón "Conectar wallet" está a la vista en el encabezado | OK, igual |
| 2 | Arrastrar `titulo-valido-05.pdf` | `VÁLIDO`, nombre del emisor, fecha y enlace a Solana Explorer (Devnet) | OK: `VÁLIDO`, "Ministerio de Educación - Bolivia (Demo)", emisión 21 dic 2026, enlace a la cuenta `LJL7nv5J…BnQ` con `cluster=devnet` | OK, igual |
| 3 | Arrastrar `titulo-alterado-05.pdf` | `ALTERADO / NO REGISTRADO` | OK | OK |
| 4 | Pulsar "Ver en Solana Explorer" | Abre la cuenta del caso 2 en Devnet | No se abrió la página. El enlace apunta a la cuenta correcta; la cuenta se comprobó por RPC (ver sección 3.1) | Igual |
| 5 | Arrastrar un archivo que no sea PDF | Aviso "no es un PDF" y no se hace ninguna consulta | OK: "«nota.txt» no es un PDF. Selecciona un archivo .pdf." y ninguna petición a Solana ni a la API | No probado |

Marcar cada celda con `OK` o describir el fallo. Si algo falla, anotar la hora y repetir una vez antes de darlo por fallo.

### 3.1 Comprobación de la credencial en Devnet (por RPC)

Consulta a `api.devnet.solana.com` el 21 dic:

| Comprobación | Resultado |
|---|---|
| Dueño de la cuenta `LJL7nv5J…BnQ` | `3Z5F3GtxhGVSNFvPJyWisd1aqYoLDaUBTtjKKsMqh4ko` (Program ID v1) |
| Tamaño de la cuenta | 223 bytes (el tamaño v1) |
| La cuenta contiene la huella SHA-256 del PDF | Sí |
| Firma `4qbPNVit…ZBcFf` | Estado `finalized`, sin error, incluye la cuenta de la credencial |
| Hora del bloque | 2026-12-21 18:28:27 UTC |

## 4. Criterios del plan

- [x] `/api/issuers` responde `200` (sección 2.1). Tres consultas el 21 dic: 200 las tres; la primera tardó 3,7 s (arranque en frío) y las otras 0,5 y 0,3 s.
- [x] Funciona en escritorio y en móvil emulado. **Falta un teléfono real** (prueba B).
- [x] Sin errores en la consola del navegador ni peticiones fallidas, en las 12 corridas de la prueba A. Falta repetirlo en el navegador de Marcelo (prueba B).
- [x] No pide conectar wallet en `/verificar` (el botón "Conectar wallet" del encabezado es visible pero no hace falta pulsarlo).
- [x] Tiempo hasta el resultado anotado (sección 5).
- [~] Capturas guardadas para el README (sección 6): faltan la de Solana Explorer y las que se tomen en un teléfono real.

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
| Válido (escritorio) | 815 ms | 818 ms | 824 ms |
| Alterado (escritorio) | 823 ms | 825 ms | 822 ms |
| Válido (móvil emulado) | 809 ms | 822 ms | 825 ms |
| Alterado (móvil emulado) | 314 ms | 320 ms | 317 ms |

**Cómo se midió la prueba A:** desde que se entrega el archivo al campo de selección hasta que aparece el veredicto, con una página nueva en cada corrida (sin caché). No se usó el fragmento de la consola. Incluye el cálculo de la huella, la consulta al RPC de Devnet y, en el caso válido, la consulta al directorio de emisores. **Son medidas desde la nube, no desde Bolivia;** la prueba B las reemplaza o las contrasta. Con todo, el orden de magnitud es claro: **menos de un segundo** en todos los casos.

En un teléfono real la consola no está a mano: cronometrar con el reloj del teléfono o con una grabación de pantalla (prueba B).

El código se probó el 21 dic contra la demo local en modo mock y funciona (imprimió `TAMPERED 61 ms`). Ese tiempo no vale: en mock no se consulta Solana. Los tiempos reales dependen del RPC de Devnet.

### 5.1 Prueba B simulada (21 dic 2026)

Misma URL pública y mismo Devnet, desde el mismo navegador de la nube, pero con: **Pixel 7 (Android)** e **iPhone SE (pantalla chica)** emulados, idioma `es-BO`, zona horaria `America/La_Paz` y la red limitada con el emulador de Chromium. Tres corridas por celda, con página nueva cada vez. Tiempo del veredicto en milisegundos; entre paréntesis, la carga de la página.

| Red simulada | Válido (Pixel 7) | Alterado (Pixel 7) | Válido (iPhone SE) | Alterado (iPhone SE) |
|---|---|---|---|---|
| Sin límite | 814–815 (1,3–2,4 s) | 306–308 (1,2–1,3 s) | 807–815 (1,2–1,5 s) | 305–310 (1,2–1,3 s) |
| 4G: 9 Mb/s, 170 ms | 811–816 (2,2 s) | 305–306 (2,2 s) | 805–811 (2,2 s) | 304–305 (2,1–2,2 s) |
| 3G rápido: 1,6 Mb/s, 300 ms | 810–826 (4,3 s) | 808–815 (4,4–4,7 s) | 813–824 (4,3–4,5 s) | 808–811 (4,4–4,6 s) |
| Lento: 1 Mb/s, 1000 ms | 2.319–2.833 (9,8 s) | 1.316–1.322 (9,8 s) | 2.320–2.837 (9,8 s) | 1.315–1.338 (9,8 s) |

(En "sin límite" la primera corrida de cada celda salió más lenta que las otras dos, por ejemplo 3,8 s en el válido de Pixel 7: es el arranque en frío de la API y la caché del RPC.)

**Qué se comprobó:**
- Sin errores de consola ni peticiones fallidas en las 48 corridas.
- `VÁLIDO` y `ALTERADO / NO REGISTRADO` en todos los dispositivos y redes.
- **La hora ya sale bien con zona de Bolivia:** "21 de diciembre de 2026 a las 2:28 p. m." Antes salía 6:28 p. m. en UTC. Queda confirmado que la página convierte según el navegador; falta verlo en un teléfono real.
- En el iPhone SE el recuadro del veredicto empieza a unos 760 px y la pantalla mide 568 px: **hay que bajar para ver la respuesta**. En el Pixel 7 empieza a 648 px de 839, así que se ve al empezar, pero cortado.
- La insignia "Powered by Netlify" tapa texto en los dos teléfonos.

**Cómo leer los tiempos:**
- La verificación hace dos consultas seguidas: primero el RPC de Devnet y después el directorio de emisores (`/api/issuers/…`). Por eso el veredicto crece con la latencia: unos 0,8 s hasta 300 ms y unos 2,3 s con 1 s. El envío del registro de verificación sale después del veredicto y no lo retrasa.
- El emulador suma la latencia a cada petición, pero no a cada conexión nueva (DNS, TLS). En una red móvil real los tiempos pueden ser peores que los de esta tabla. **No sustituye a la prueba con un teléfono real.**
- El caso alterado hace una sola consulta (no pide el directorio de emisores): ≈0,3 s sin límite, ≈1,3 s con 1 s de latencia. A 3G rápido dio 0,81 s, igual que el válido; con el registro de peticiones, la respuesta del RPC llegó a los 0,5 s y el veredicto aparece a los 0,8 s. No se investigó por qué; no cambia la conclusión (menos de 1 s con latencias de hasta 300 ms).
- Una página que tarda 4 s en cargar con 3G rápido y casi 10 s con la red lenta es el costo real en una conexión mala: conviene abrir `/verificar` antes de la entrevista, no durante.

**Lo que esta prueba no cubre:** teléfono físico, navegador Safari (se emuló con Chromium), teclado y selector de archivos del sistema, Solana Explorer y la red real de Bolivia.

## 6. Capturas para el README

Guardadas en [`capturas/`](capturas/) con estos nombres (las tres primeras salen de la prueba A):

| Archivo | Qué muestra |
|---|---|
| `verificar-valido-escritorio.png` | Caso 2 en escritorio (hecha) |
| `verificar-alterado-escritorio.png` | Caso 3 en escritorio (hecha) |
| `verificar-valido-movil.png` | Caso 2 en móvil emulado (hecha) |
| `verificar-valido-android-simulado.png` | Caso 2 en Pixel 7 emulado, zona horaria de Bolivia (hecha) |
| `verificar-inicio-iphonese-simulado.png` | Inicio en iPhone SE emulado: el veredicto queda bajo el borde (hecha) |
| `explorer-credencial.png` | Caso 4 (pendiente, Marcelo) |

Las capturas hechas muestran solo el PDF ficticio, el emisor demo y datos públicos de Devnet; en la esquina aparece la insignia "Powered by Netlify" del propio sitio. Usar PDFs ficticios solamente. Antes de subir una captura, comprobar que no se vea ninguna wallet conectada, correo ni otra pestaña.

## 7. Resultado

| Campo | Valor |
|---|---|
| Resultado general | **Aprobada con observaciones** (prueba A). Falta la prueba B en un teléfono real |
| Observaciones | Ver abajo |
| Problemas encontrados (con hora y pasos) | Ninguno que impida verificar. La primera consulta a `/api/issuers` tardó 3,7 s (arranque en frío): en una entrevista, abrir la página unos minutos antes |
| ¿Se puede usar en las entrevistas del 5–16 ene? | Sí, con la lista previa de [`apoyo-entrevistas-m2-5.md`](apoyo-entrevistas-m2-5.md) y la prueba B pendiente |

**Observaciones de la prueba A:**
- En el móvil emulado el recuadro del veredicto empieza a unos 650 px del borde superior: el entrevistado tiene que bajar para ver la respuesta.
- La insignia flotante "Powered by Netlify" tapa parte del contenido en el teléfono (en la captura cubre el final del primer bloque). Viene de Netlify, no del código.
- La fecha de emisión se muestra en la hora del navegador: en la nube sale "6:28 p. m." (UTC). Con la zona de Bolivia simulada sale "2:28 p. m." (5.1); falta verlo en un teléfono real.
- Con la red lenta simulada (1 s de latencia) el veredicto válido tarda ≈2,3 s y la página casi 10 s en cargar (5.1).

**Hallazgos ya conocidos de la demo v1** (de la prueba local del 21 dic, detalle en [`apoyo-entrevistas-m2-5.md`](apoyo-entrevistas-m2-5.md)): en el móvil el veredicto queda bajo la primera pantalla; el botón "Conectar wallet" se ve en `/verificar`; hay jerga en varios textos. Ninguno impide verificar. Confirmar si se repiten en Netlify.
