# Apoyo a la segunda ola de entrevistas y al guion (M2.5)

> **Estado:** borrador del 21 dic 2026. Es solo documentación: no se toca el código de la demo v1 (la etiqueta `v1.0.0-baseline` debe seguir apuntando a lo desplegado, M0.4).

**Qué cubre M2.5 (plan, Should):**
- La demo `/verificar` funciona en cada entrevista agendada (5–16 ene).
- Los textos de la interfaz se revisan con el guion del video del 3.er integrante.
- Las métricas de cada entrevista quedan en la hoja de M0.3.

## 1. Dependencias abiertas

M2.5 depende de M0.2 (kit de demo), y a su vez de M0.1 y M0.3. Al 21 dic siguen sin cerrar y conviene hacerlo **antes del 5 ene**:

| Pieza | Estado | Qué falta |
|---|---|---|
| M0.1 Validar la demo v1 en Netlify | `[ ]` | `docs/demo/validacion-v1.md` con fecha, URL, navegador, resultado y tiempo |
| M0.2 Kit de demo | `[ ]` | Emitir en v1 `titulo-valido-05` (el set de M2.2 ya lo prevé) y escribir `docs/demo/guion-entrevista.md` |
| M0.3 Hoja de métricas y 5 entrevistas | `[ ]` | Crear la hoja (sin datos de contacto personales) y agendar |

## 2. Prueba hecha el 21 dic (local, sin tocar Netlify)

Se levantó la demo v1 en local en **modo mock** (`NEXT_PUBLIC_USE_MOCKS=true`), con el build de producción y con el servidor de desarrollo, y se arrastró `titulo-alterado-05.pdf` en `/verificar`, en escritorio (1280 px) y en un iPhone 13 emulado.

| Comprobación | Resultado |
|---|---|
| Veredicto con el PDF alterado | `ALTERADO / NO REGISTRADO`, en escritorio y móvil |
| Errores en la consola (build de producción) | Ninguno, en escritorio y móvil |
| Errores en la consola (servidor de desarrollo, móvil) | Una advertencia de hidratación. No aparece en producción |
| Pide conectar wallet para verificar | No. Pero el botón **"Conectar wallet" está a la vista** en el encabezado |
| Tiempo hasta el resultado | 37 a 50 ms. **No sirve como medida:** en mock no se consulta Solana |

**Lo que esta prueba no demuestra:**
- No validó el caso `VÁLIDO`, porque en mock hay que emitir antes y el set de PDFs debe emitirse en Devnet.
- No probó Netlify ni Devnet: desde la sesión no hay acceso a esos hosts. Eso es M0.1 y lo hace Marcelo.
- El tiempo real depende del RPC de Devnet. Hay que medirlo en la URL pública y anotarlo en `validacion-v1.md`.

## 3. Hallazgos en la demo v1 que afectan a las entrevistas

1. **En el teléfono, el veredicto queda debajo de la primera pantalla.** Antes del resultado van la navegación de cinco botones, el título "Verificador Criptográfico Público", los avisos y el bloque de explicación. El recuadro del veredicto empieza a unos 700 px del borde superior. Quien verifica desde el celular tiene que bajar para ver la respuesta. En v2 esto lo resuelve la estructura de los wireframes (S2, C3): veredicto en la primera pantalla.
2. **El botón "Conectar wallet" se ve en `/verificar`.** El texto dice "No necesitas wallet", pero el botón está arriba a la derecha. Una persona curiosa puede tocarlo y salirse del guion. El guion debe decir que no lo toquen.
3. **Hay mucha jerga** (ver sección 5). La entrevista es "sin jerga técnica" (plan maestro §6.2); el guion tiene que traducir en voz alta.
4. **La guía de dictámenes lista tres estados.** En v1 no existe `EXPIRADO`. Si el guion habla de vigencia, es v2.
5. **Resultado `EMISOR NO VERIFICADO` en v1** depende de la tabla `issuers` de Supabase. Si el emisor del PDF de prueba no está marcado como verificado, **o si Supabase no responde**, el entrevistado verá ese veredicto en vez de `VÁLIDO`: el código trata un fallo del directorio como emisor no confiable. El 21 dic `/api/issuers` en Netlify respondía 500, con el proyecto probablemente pausado (ver [`validacion-v1.md`](validacion-v1.md), sección 2.1). Hay que comprobarlo con el PDF real antes de cada ronda.

**Decisión pendiente para Marcelo:** ¿se retocan los textos de v1 antes de las entrevistas? **Recomendación: no.** Cambiar `web/src` mueve `main` respecto de la etiqueta `v1.0.0-baseline`, rompe el criterio de M0.4 ("apunta a lo desplegado") y compite con la regla de no escribir código v2 antes del 22 ene. Con un guion que traduzca el vocabulario se cubre lo mismo. Si el equipo prefiere cambiar, que sea una rama aparte con solo textos y se despliegue a propósito.

## 4. Antes de cada entrevista (10 minutos)

- [ ] Abrir la URL pública de Netlify en **modo incógnito**, en el mismo equipo que se usará en la reunión.
- [ ] Arrastrar el **PDF válido**: debe salir `VÁLIDO` con el nombre del emisor y el enlace a Solana Explorer.
- [ ] Arrastrar el **PDF alterado**: debe salir `ALTERADO / NO REGISTRADO`.
- [ ] Repetirlo en el celular, con el PDF ya descargado (en una entrevista presencial, sin depender del correo).
- [ ] Si Solana tarda o falla, el mensaje es "No pudimos consultar Solana. Revisa tu conexión…". Plan B: **capturas del resultado correcto** y un video corto de respaldo, guardados en el equipo.
- [ ] Comprobar que `https://nex-gen-governance-credentials.netlify.app/api/issuers` responde `200` (si responde 500, Supabase está pausado o mal configurado; sin eso el PDF válido sale como emisor no verificado).
- [ ] Cerrar `/emitir`, `/panel` y cualquier pestaña con una wallet conectada. El entrevistado solo ve `/verificar`.
- [ ] Anotar la hora y si hubo algún fallo, aunque se resuelva.

**PDFs para la ronda:** `titulo-valido-05` (emitido en v1) y `titulo-alterado-05`. Marcar su uso en la tabla "Control de uso" de [`pdfs/README.md`](pdfs/README.md). Los demás archivos se reservan para el video y la demo v2, y el mismo PDF se puede emitir de nuevo en v2 porque el Program ID es otro.

## 5. Revisión de textos de la interfaz

Textos de `/verificar` en v1 y cómo decirlos, para el guion del 3.er integrante y para v2. La columna "En v2" sale de los wireframes y del Gherkin ya aprobados.

| Dónde | Texto en v1 | Problema para una persona no técnica | En v2 / cómo decirlo en voz alta |
|---|---|---|---|
| Etiqueta superior | "VERIFICACIÓN PÚBLICA · SIN WALLET" | "Wallet" es jerga | "Verificar no requiere cuenta ni wallet" (encabezado de v2) |
| Encabezado | "Verificador Criptográfico Público" | Suena a laboratorio | "Verificar documento" |
| Franja | "Cálculo local Web Crypto (SHA-256)", "Consulta directa PDA en Solana" | Tres términos técnicos seguidos | Se omite en la pantalla principal. Decir: "El archivo no sale de su computador" |
| Veredicto | "DICTAMEN: AUTÉNTICO Y VIGENTE" / "VÁLIDO" | "Dictamen" es formal; el veredicto ya lo dice la etiqueta | Etiqueta **Válido** con el título "Documento auténtico y vigente" |
| Veredicto | "ALTERADO / NO REGISTRADO" | Mezcla dos casos con una barra | **Alterado o no registrado**: "Ningún registro coincide. El archivo cambió o nunca se registró" |
| Veredicto | "EMISOR NO VERIFICADO", con texto largo y "(o no se pudo confirmar)" | Demasiado largo | **Emisor no verificado**: "La huella está registrada, pero el emisor aún no comprobó su dominio" |
| Detalle | "Huella SHA-256 (32 bytes)" | SHA y bytes | "Huella del documento" |
| Detalle | "Cuenta PDA en Solana" | PDA es jerga de Solana | "Registro público" con el enlace "Ver en Solana Explorer" |
| Guía | "INTERPRETACIÓN OFICIAL" / "Guía de dictámenes" | "Oficial" promete algo que no es | "Qué significa cada resultado" |
| Guía | "cambia al menos 1 bit" | Un bit no se entiende | "cambió aunque sea un carácter" |
| Guía | "invalidó el documento en cadena" | "En cadena" | "la institución anuló esta credencial" |
| Privacidad | "su huella digital (SHA-256) se calcula en el navegador…" | La palabra "huella digital" se confunde con la huella dactilar | "Tu archivo no sale de este dispositivo. Solo se compara su código único con el registro público" |

### 5.1 Vocabulario para el guion del video

| Decir | Evitar |
|---|---|
| "Código único del documento" (la primera vez) y luego "huella del documento" | SHA-256, hash, bit, byte |
| "Registro público" | PDA, cuenta, cadena, on-chain |
| "La institución anuló el documento" | "Revocado en cadena" |
| "Se comprueba en su computador" | "Cálculo local Web Crypto" |
| "Confirmar con tu dispositivo" (huella, rostro o PIN) | WebAuthn, FIDO2, Passkey (usar "dispositivo registrado") |
| "Dominio verificado" con el dominio debajo | ".edu.bo verificado" |

Los seis veredictos de v2, con los nombres que debe usar el video: **Válido**, **Expirado**, **Revocado**, **Emisor suspendido**, **Emisor no verificado** y **Alterado o no registrado**.

## 6. Métricas por entrevista (hoja de M0.3)

Las cuatro métricas obligatorias del plan maestro (certificados por semestre, tiempo de respuesta a verificaciones externas, casos de alteración o reposición, personas que aprueban) ya están en las columnas de M0.3. Para M2.5 se agregan columnas sobre la demo, sin datos de contacto:

| Columna | Qué se anota |
|---|---|
| Dispositivo | Escritorio o móvil |
| ¿Funcionó la demo? | Sí o no, y qué falló |
| ¿Entendió el resultado sin ayuda? | Sí, con ayuda o no |
| Palabra que no entendió | Texto literal de la pantalla (alimenta la sección 5) |
| Tiempo hasta el resultado | Segundos aproximados |
| Siguiente paso | ¿Carta de intención? |

**DoD de M2.5:** las filas de todas las entrevistas de la segunda ola cargadas en la hoja y las palabras que no se entendieron revisadas contra la sección 5 antes de grabar el video.

## 7. Preguntas

1. ¿Cuántas entrevistas están agendadas para el 5–16 ene, y cuántas serán presenciales (celular) y cuántas por Zoom (escritorio)?
2. ¿El 3.er integrante ya tiene un borrador del guion del video para contrastar los textos de la sección 5?
3. ¿Se acepta la recomendación de no tocar el código de v1 antes de las entrevistas?
