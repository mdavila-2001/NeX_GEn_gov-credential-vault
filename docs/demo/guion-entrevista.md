# Guion de entrevista de 10 minutos (M0.2)

> **Estado:** borrador del 21 dic 2026. Lo revisa Marcelo (con una mirada de Fernando) antes de la primera entrevista de la segunda ola (5 ene). Sigue las reglas de entrevista del plan maestro (§6.2, estilo *The Mom Test*): se escucha más de lo que se habla, no se vende nada y la persona entrevistada **solo toca `/verificar`**, nunca `/emitir`.

**Qué se necesita en la mesa:**
- La demo v1 abierta en `/verificar`, en una ventana de incógnito (lista previa en [`apoyo-entrevistas-m2-5.md`](apoyo-entrevistas-m2-5.md), sección 4; ese archivo llega con el PR #28).
- Dos PDFs ya descargados: [`titulo-valido-05.pdf`](pdfs/titulo-valido-05.pdf) (emitido en v1, ver [`validacion-v1.md`](validacion-v1.md)) y [`titulo-alterado-05.pdf`](pdfs/titulo-alterado-05.pdf).
- Un cuaderno o la hoja de métricas (M0.3) para anotar. Sin grabar sin permiso.
- Una carta de intención impresa o lista para enviar (plan maestro §6.3), solo para el cierre.

## Línea de tiempo

| Minutos | Parte | Quién habla |
|---|---|---|
| 0 a 2 | Contexto y cómo lo hacen hoy | Entrevistado |
| 2 a 4 | Demo de 2 minutos | Marcelo, y luego el entrevistado prueba |
| 4 a 8 | Preguntas sobre su realidad y las cuatro métricas | Entrevistado |
| 8 a 10 | Las dos preguntas del plan y el cierre | Entrevistado |

## 1. Apertura y contexto (0 a 2 min)

Decir:

> "Gracias por su tiempo. No le vengo a vender nada: estamos hablando con responsables de posgrado y de carrera para entender cómo validan hoy sus certificados y constancias. Le voy a mostrar algo muy breve, pero antes quisiera entender cómo lo hacen ustedes."

Preguntar, y callar mientras responde:

1. "Cuénteme la última vez que alguien de afuera le pidió confirmar que un certificado era verdadero. ¿Qué pasó, paso por paso?"
2. "¿Cómo lo resolvieron? ¿Cuánto tardó?"

Si la respuesta es corta, preguntar "¿y después?". No sugerir respuestas.

## 2. Demo de 2 minutos (2 a 4 min)

La demo tiene dos resultados que mostrar y un tercer paso en que la persona prueba. **Nunca se abre `/emitir` ni se habla de wallets.** Si pregunta por el botón "Conectar wallet" de arriba a la derecha, decir "eso no se necesita para verificar" y seguir.

| Segundos | Acción | Qué decir |
|---|---|---|
| 0 a 20 | Mostrar el PDF válido en pantalla | "Este es un título de una universidad inventada. Todos los datos son ficticios." |
| 20 a 50 | Arrastrar `titulo-valido-05.pdf` a `/verificar` | "Lo arrastro aquí. El archivo no sale de mi computador: solo se compara su código único con un registro público." Cuando aparezca **VÁLIDO**: "Dice válido, quién lo emitió y cuándo." |
| 50 a 80 | Arrastrar `titulo-alterado-05.pdf` | "Esta es una copia. Cambié un solo carácter: la nota de 78 a 79." Cuando aparezca **ALTERADO / NO REGISTRADO**: "Ahora dice que no coincide con ningún registro." |
| 80 a 120 | Pasar el control a la persona | "¿Quiere probar usted? Arrastre cualquiera de los dos." Dejar que lo haga. Ver si entiende sin explicarle. |

Mientras la persona prueba, observar y anotar sin intervenir:
- ¿Dudó antes de arrastrar? ¿Dónde?
- ¿Leyó el resultado en voz alta? ¿Qué palabra usó?
- ¿Tocó algo que no era el área de arrastre?

### Si algo falla durante la demo
- Si sale "No pudimos consultar Solana": "Se le cayó la conexión al registro público. Le muestro cómo se ve el resultado" y usar las **capturas de respaldo**. No improvisar explicaciones técnicas.
- Si el PDF válido sale como alterado o como "Emisor no verificado" (lo más probable es que Supabase esté pausado: ver `validacion-v1.md`, sección 2.1): no ocultarlo. Decir "Eso es justo lo que la herramienta hace cuando no puede confirmar al emisor", pasar al PDF alterado y anotar el fallo para corregirlo antes de la siguiente entrevista.

## 3. Preguntas sobre su realidad (4 a 8 min)

Preguntar sobre lo que **ya pasó**, no sobre lo que haría. Anotar las cifras tal como las dé, aunque sean aproximadas, y pedir un ejemplo concreto si responde en general.

Las cuatro métricas obligatorias del plan maestro:

| # | Métrica | Cómo preguntarlo |
|---|---|---|
| 1 | Certificados o constancias por semestre | "El semestre pasado, ¿más o menos cuántos certificados y constancias emitieron?" |
| 2 | Tiempo de respuesta a una verificación externa | "Cuando una empresa u otra universidad pide confirmar un documento, ¿cuánto suele tardar la respuesta?" |
| 3 | Alteración, reimpresión o reposición | "¿Se acuerda de algún caso de un documento alterado o de una reposición? ¿Qué hicieron?" |
| 4 | Personas que aprueban | "Antes de entregar un certificado, ¿cuántas personas lo revisan o lo firman?" |

Preguntas sobre la demo, **sin inducir la respuesta**:
- "Con sus palabras, ¿qué le dijo el sistema en cada caso?"
- "¿Hay alguna palabra de la pantalla que no entendió?" (anotar la palabra tal cual: alimenta la revisión de textos de M2.5)
- "¿Qué haría usted con ese resultado?"

No preguntar "¿le gusta?" ni "¿le parece útil?". Los elogios no sirven como evidencia.

## 4. Las dos preguntas del plan y el cierre (8 a 10 min)

Estas dos preguntas vienen del plan maestro (§6.2); se dicen casi textuales:

1. "Si hoy les propusieran verificar certificados en línea, ¿qué preocupaciones de privacidad o requisitos de Sistemas tendrían que cumplirse?"
2. "Hoy, ¿quiénes aprueban un certificado antes de entregarlo? Si esa aprobación pudiera hacerse con huella o reconocimiento facial desde su celular o PC institucional, ¿encajaría en su rutina?"

### Cierre

Buscar un compromiso concreto, no un "me parece bien". Elegir según cómo fue la conversación:

| Señal | Qué pedir |
|---|---|
| Mucho interés y datos concretos | "Estamos armando un piloto gratuito, sin compromiso comercial, de hasta 50 certificados. ¿Le dejo una carta de intención para que la evalúe con su unidad?" (plantilla en el plan maestro §6.3) |
| Interés moderado | "¿Podría presentarme a quien maneja los sistemas, o a quien aprueba los certificados?" |
| Poco interés | Agradecer y preguntar "¿con quién más debería hablar?" |

Cerrar con: "Le agradezco. Le voy a escribir con lo que entendí; si me equivoqué en algo, me corrige."

## 5. Cómo hablar (vocabulario)

| Decir | Evitar |
|---|---|
| "Código único del documento" | SHA-256, hash, bit, byte |
| "Registro público" | blockchain, cadena, PDA, cuenta |
| "La institución anuló el documento" | "Revocado en cadena" |
| "Se comprueba en su computador" | "Cálculo local" |
| "Confirmar con huella o rostro" | WebAuthn, FIDO2, Passkey |

Si la persona pregunta qué es Solana: "Es un registro público donde se guarda el código del documento; nadie puede cambiarlo a escondidas." Sin más detalle, salvo que pida.

**En esta ronda no se habla de vigencia ni de vencimiento:** la demo v1 no tiene el estado "Expirado". Si la persona lo pregunta, anotarlo como requisito ("quieren que el certificado venza") y decir que está en desarrollo.

## 6. Después de la entrevista (dentro de las 24 horas)

- [ ] Cargar la fila en la hoja de métricas (M0.3): fecha, unidad o carrera, cargo, las cuatro métricas, las palabras que no entendió, si el resultado se entendió sin ayuda y el siguiente paso. **Sin nombre ni datos de contacto en la hoja pública.**
- [ ] Anotar qué falló en la demo, aunque se haya resuelto.
- [ ] Enviar el mensaje de agradecimiento con la carta de intención si se acordó.
- [ ] Usar las palabras literales de las personas para ajustar este guion antes de la siguiente.
