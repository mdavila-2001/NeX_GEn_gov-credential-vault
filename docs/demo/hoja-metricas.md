# Hoja de métricas y agenda de entrevistas (M0.3)

> **Estado (21 dic 2026):** la hoja **ya está creada** en el Drive de Marcelo, con el nombre "NeX GEn · Entrevistas", las cuatro pestañas, los encabezados y las fórmulas de `Resumen` (calculan sin errores y dan 0 o "sin datos" mientras no haya filas). Está **sin compartir**. El enlace no se anota en el repositorio, para que no quede junto a una hoja que luego se comparta; vive en las notas privadas de Marcelo. Las secciones 1 a 5 describen lo que lleva, por si hay que rehacerla o revisarla.
>
> **Pendiente de comprobar a mano en Google Sheets:** que las listas desplegables de la sección 4 y la validación numérica de `Entrevistas!H:K` hayan quedado aplicadas (la hoja se creó importando un libro de Excel; el conector usado no permite leer las validaciones), y el formato de fecha en `Agenda!C` y `Entrevistas!C`. Si falta alguna, aplicarla con la tabla de la sección 4. Las fórmulas de `Resumen` leen hasta la fila 1000 de cada pestaña.

> **28 dic:** con el equipo de dos, la meta total pasa a 5–6 entrevistas y al menos 1 carta ([plan](../plan-marcelo-v2.md#equipo-provisional-de-dos-personas-desde-el-28-dic-2026)). La hoja ya creada todavía dice 10: cambiar a mano la etiqueta y la fórmula de esa fila en `Resumen` (sección 5).

**Qué pide el plan (M0.3):** una hoja compartida con las cuatro métricas obligatorias, fecha, unidad o carrera, cargo y siguiente paso, **sin datos de contacto personales**, y cinco entrevistas con fecha. El plan maestro (§6) apunta a 10–15 entrevistas en total y 1–2 cartas de intención firmadas.

## 1. Cómo crearla

1. (Hecho el 21 dic.) Crear una hoja nueva con el nombre **"NeX GEn · Entrevistas"** y cuatro pestañas: `Agenda`, `Entrevistas`, `Resumen` y `Palabras`.
2. En `Entrevistas` y en `Agenda`, importar la fila de encabezados desde [`hoja-metricas-entrevistas.csv`](hoja-metricas-entrevistas.csv) y [`hoja-metricas-agenda.csv`](hoja-metricas-agenda.csv) (Archivo → Importar → Subir → "Reemplazar hoja de cálculo actual"). Los archivos solo traen los títulos de columna.
3. Aplicar las listas desplegables de la sección 4 (Datos → Validación de datos).
4. Pegar las fórmulas de `Resumen` de la sección 5.
5. Compartir: **edición** solo para los integrantes del equipo (hoy dos). Si se quiere un enlace para consulta, que sea de **solo lectura**, y solo después de revisar la sección 2.
6. Anotar el enlace en [`plan-marcelo-v2.md`](plan-marcelo-v2.md), sección M0.3.

## 2. Reglas de privacidad

La hoja puede terminar visible para más gente que el equipo, y en una ciudad mediana una unidad más un cargo identifican a una persona. Por eso:

- **No se anota nombre, correo, teléfono, WhatsApp ni el nombre de la universidad.** Cada persona es un código (`E01`, `E02`…).
- La tabla que une cada código con la persona vive **fuera de la hoja** (en las notas privadas de Marcelo).
- **Tipo de unidad** y **Cargo** son categorías generales (listas de la sección 4), no el nombre exacto de la unidad ni del puesto.
- Las notas son resumen propio, sin citas largas ni datos de terceros.
- Las cifras se anotan como las dio la persona; no se compara una unidad con otra en la hoja.

## 3. Pestañas y columnas

### 3.1 `Agenda`

| Col. | Campo | Valores |
|---|---|---|
| A | Código | `E01`, `E02`… |
| B | Ola | `1` o `2` |
| C | Fecha | Fecha |
| D | Hora | Hora |
| E | Formato | Presencial, Zoom |
| F | Estado | Por agendar, Confirmada, Realizada, Cancelada |
| G | Responsable | Marcelo, 3.er integrante (opción reservada para quien se sume) |
| H | Lista previa hecha | Sí, No (la de [`guion-entrevista.md`](guion-entrevista.md), sección "Qué se necesita en la mesa") |
| I | Notas (sin datos personales) | Texto |

### 3.2 `Entrevistas`

| Col. | Campo | Tipo o valores |
|---|---|---|
| A | Código | El mismo de `Agenda` |
| B | Ola | `1` o `2` |
| C | Fecha | Fecha |
| D | Formato | Presencial, Zoom |
| E | Dispositivo de la demo | Escritorio, Móvil, No se probó |
| F | Tipo de unidad | Posgrado, Carrera, Registros o Secretaría, Sistemas, Otro |
| G | Cargo | Dirección, Coordinación, Registros o Secretaría, Sistemas, Otro |
| H | **M1** Certificados por semestre | Número |
| I | **M2** Días de respuesta a una verificación externa | Número (si respondió en horas, dividir y anotar el cálculo en `Notas`) |
| J | **M3** Casos de alteración o reposición (último año) | Número |
| K | **M4** Personas que aprueban un certificado | Número |
| L | ¿Funcionó la demo? | Sí, Parcial, No |
| M | ¿Entendió el resultado sin ayuda? | Sí, Con ayuda, No |
| N | Palabra que no entendió | Texto literal de la pantalla |
| O | Segundos hasta el resultado | Número |
| P | Preocupaciones de privacidad o de Sistemas | Resumen corto |
| Q | ¿Encaja la aprobación con huella o rostro? | Sí, Quizá, No, No respondió |
| R | Siguiente paso | Carta de intención, Presentación a Sistemas, Seguimiento, Ninguno |
| S | Estado de la carta de intención | No aplica, Ofrecida, En revisión, Firmada |
| T | Notas (sin datos personales) | Texto |

Las columnas H a K son las **cuatro métricas obligatorias** del plan maestro (§6.2). Las columnas L a O vienen de M2.5 y alimentan la revisión de textos. Las columnas P y Q registran las respuestas a las dos preguntas sin jerga.

### 3.3 `Palabras`

Una fila por palabra que alguien no entendió, para decidir qué texto cambiar antes del video y en v2.

| Col. | Campo |
|---|---|
| A | Palabra o frase tal como aparece en la pantalla |
| B | Código de la entrevista |
| C | Qué entendió la persona (con sus palabras) |
| D | Texto propuesto (ver la tabla de textos de [`apoyo-entrevistas-m2-5.md`](apoyo-entrevistas-m2-5.md), sección 5) |

## 4. Listas desplegables

Aplicar en `Datos → Validación de datos → Menú desplegable` y activar "Rechazar entrada" para que no entren variantes:

| Pestaña y rango | Lista |
|---|---|
| `Agenda!B2:B` y `Entrevistas!B2:B` | 1, 2 |
| `Agenda!E2:E` y `Entrevistas!D2:D` | Presencial, Zoom |
| `Agenda!F2:F` | Por agendar, Confirmada, Realizada, Cancelada |
| `Agenda!G2:G` | Marcelo, 3.er integrante |
| `Agenda!H2:H` | Sí, No |
| `Entrevistas!E2:E` | Escritorio, Móvil, No se probó |
| `Entrevistas!F2:F` | Posgrado, Carrera, Registros o Secretaría, Sistemas, Otro |
| `Entrevistas!G2:G` | Dirección, Coordinación, Registros o Secretaría, Sistemas, Otro |
| `Entrevistas!H2:K` | Número entero, mayor o igual que 0 |
| `Entrevistas!L2:L` | Sí, Parcial, No |
| `Entrevistas!M2:M` | Sí, Con ayuda, No |
| `Entrevistas!Q2:Q` | Sí, Quizá, No, No respondió |
| `Entrevistas!R2:R` | Carta de intención, Presentación a Sistemas, Seguimiento, Ninguno |
| `Entrevistas!S2:S` | No aplica, Ofrecida, En revisión, Firmada |

## 5. Pestaña `Resumen`

Poner en la fila 1 los títulos "Indicador" y "Valor", y desde la fila 2 colocar la etiqueta en la columna A y la fórmula en la B, en el orden de la tabla (las fórmulas de las metas se refieren a `B2` y `B3`). Las fórmulas están con nombres de función en inglés y comas; si la hoja está en español, Google Sheets las traduce solo, y si se usa `;` como separador, cambiar las comas.

| A (etiqueta) | B (fórmula) |
|---|---|
| Entrevistas realizadas | `=COUNTIF(Agenda!F2:F,"Realizada")` |
| Entrevistas con fecha (realizadas o confirmadas) | `=COUNTIF(Agenda!F2:F,"Realizada")+COUNTIF(Agenda!F2:F,"Confirmada")` |
| Meta de M0.3 (5 con fecha) | `=IF(B3>=5,"Cumplida","Faltan "&(5-B3))` |
| Meta total provisional (5 realizadas) | `=IF(B2>=5,"Cumplida","Faltan "&(5-B2))` |
| Cartas de intención firmadas (meta: 1 a 2) | `=COUNTIF(Entrevistas!S2:S,"Firmada")` |
| M1 mediana de certificados por semestre | `=IFERROR(MEDIAN(Entrevistas!H2:H),"sin datos")` |
| M2 mediana de días de respuesta | `=IFERROR(MEDIAN(Entrevistas!I2:I),"sin datos")` |
| M3 mediana de casos de alteración o reposición | `=IFERROR(MEDIAN(Entrevistas!J2:J),"sin datos")` |
| M4 mediana de personas que aprueban | `=IFERROR(MEDIAN(Entrevistas!K2:K),"sin datos")` |
| La demo funcionó | `=COUNTIF(Entrevistas!L2:L,"Sí")&" de "&COUNTA(Entrevistas!L2:L)` |
| Entendieron el resultado sin ayuda | `=COUNTIF(Entrevistas!M2:M,"Sí")&" de "&COUNTA(Entrevistas!M2:M)` |
| Mediana de segundos hasta el resultado | `=IFERROR(MEDIAN(Entrevistas!O2:O),"sin datos")` |
| Dijeron que la aprobación biométrica encaja | `=COUNTIF(Entrevistas!Q2:Q,"Sí")&" de "&COUNTA(Entrevistas!Q2:Q)` |

Con pocas entrevistas las medianas no representan nada: leerlas como orden de magnitud, no como estadística. En esta etapa sirven para el pitch ("en 8 entrevistas, la mediana de certificados por semestre fue…") y para decidir a quién volver a ver.

## 6. Ejemplo de una fila (datos ficticios)

Solo para mostrar el formato. **No pegarlo en la hoja real.**

| Campo | Ejemplo |
|---|---|
| Código | `EJEMPLO` |
| Ola, fecha, formato, dispositivo | 2, 6 ene 2027, Presencial, Móvil |
| Tipo de unidad y cargo | Posgrado, Dirección |
| M1 a M4 | 400, 3, 2, 3 |
| Demo, entendió, palabra | Sí, Con ayuda, "Huella SHA-256" |
| Segundos hasta el resultado | 4 |
| Encaja la aprobación biométrica | Quizá |
| Siguiente paso y carta | Carta de intención, Ofrecida |

## 7. Agenda: qué falta para las 5 entrevistas con fecha

Hoy la hoja no tiene ninguna entrevista agendada que yo conozca. Para cumplir M0.3 hace falta:

- [ ] Crear la hoja y compartirla (sección 1).
- [ ] Mandar el mensaje de WhatsApp del plan maestro (§6.1) a las personas de la lista de candidatas, en lotes, empezando por la primera semana de enero.
- [ ] Cargar cada confirmación en `Agenda` con su código, fecha, formato y responsable.
- [ ] Antes de cada entrevista, completar la lista previa de [`apoyo-entrevistas-m2-5.md`](apoyo-entrevistas-m2-5.md) (sección 4) y marcar "Lista previa hecha".
- [ ] Después de cada entrevista, pasar la fila a `Entrevistas` dentro de las 24 horas.

**Preguntas para Marcelo:**
1. ¿Cuántas entrevistas de la primera ola ya se hicieron? Si hay datos de esa ola, se cargan con `Ola = 1`.
2. ¿Cuántas personas hay en la lista de candidatas y quién escribe a cada una?
3. ¿La hoja se comparte solo con el equipo o también con un enlace de lectura?
