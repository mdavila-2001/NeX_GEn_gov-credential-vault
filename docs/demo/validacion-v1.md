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
- **Pregunta abierta para Fernando:** ¿quién controla la wallet de ese emisor? Si es suya, hay que coordinar la emisión; si no, se registra un emisor nuevo y se marca como verificado en el directorio.
- Al emitir, anotar la firma de la transacción y marcar el uso en la tabla "Control de uso" de [`pdfs/README.md`](pdfs/README.md).

| Dato | Valor |
|---|---|
| Wallet emisora | |
| Firma de la transacción (Devnet) | |
| Fecha de emisión | |
| Verificada en Solana Explorer | Sí / No |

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
