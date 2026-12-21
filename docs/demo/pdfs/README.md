# PDFs ficticios para la demo (M2.2)

Set de documentos de una universidad inventada, **Universidad Ejemplo**, para las tomas del video y los ensayos. Todos los datos son ficticios (decisión C-10): nombres, cédulas, folios y firmas. Cada PDF lo dice en el pie.

Se generan con [`generar.py`](generar.py) y sus huellas SHA-256 están en [`HUELLAS.json`](HUELLAS.json).

## Reglas que hay que conocer

1. **Un PDF se emite una sola vez.** La dirección de la credencial sale de su huella; si ya existe, la emisión falla (credencial ya registrada). Para ensayar hay varias copias con huella distinta. Anota abajo cuáles ya usaste.
2. **No regeneres los PDF después de emitir uno.** Si cambia un solo byte, cambia la huella y el documento emitido deja de coincidir. Los PDF versionados son la referencia; `HUELLAS.json` lo comprueba.
3. **Los PDF no llevan QR ni fecha de vencimiento.** Ambos se crean al emitir, después de fijar la huella. El texto dice que la vigencia se consulta en el registro público.
4. **El dominio no está en el PDF.** La verificación de dominio es del emisor (su wallet y su `/.well-known/gov-vault.json`), no del documento. Así el set no cambia cuando se decide el dominio de la demo.
5. **La misma copia sirve en v1 y en v2.** La dirección de la credencial depende también del Program ID, así que un PDF emitido en v1 puede emitirse de nuevo en v2. Las entrevistas con la demo v1 (M0.2) pueden usar `titulo-valido-05` y su copia alterada.

## Qué archivo usar en cada toma

| Caso | Archivos | Qué hacer | Resultado esperado |
|---|---|---|---|
| Válido | `titulo-valido-01` a `05` | Emitir y arrastrar a `/verificar` | Válido |
| Alterado en 1 carácter | `titulo-alterado-01` a `05` (copia de cada válido, nota 78 → 79) | **No emitir.** Arrastrar a `/verificar` | Alterado o no registrado |
| Revocar | `titulo-revocar-01` a `03` | Emitir, verificar, revocar y verificar de nuevo | Válido, luego Revocado |
| Expirado | `titulo-expirar-01` a `03` | Emitir con vigencia de 2 a 3 minutos, esperar y verificar | Expirado |
| Emisor no verificado | `instituto-no-verificado-01` a `02` *(opcional)* | Emitir con una wallet que no verificó su dominio | Emisor no verificado |

Para la alteración, la copia `titulo-alterado-NN` ya existe: solo hay que emitir `titulo-valido-NN` y verificar la copia. Es el mismo documento con un carácter distinto, así que su huella no está registrada.

## Control de uso

Marca el cambio cuando emitas (cluster y fecha). Al estrenar el Program ID v2 el 22 ene, todo está sin usar.

| Archivo | Usado en v1 | Usado en v2 |
|---|---|---|
| `titulo-valido-01` a `04` | | |
| `titulo-valido-05` | Devnet v1, 21 dic (`4qbPNV...`) | |
| `titulo-revocar-01` a `03` | | |
| `titulo-expirar-01` a `03` | | |
| `instituto-no-verificado-01` a `02` | | |

## Comandos

```bash
pip install reportlab                 # una vez
python3 generar.py                    # escribe los PDF y HUELLAS.json
python3 generar.py --check            # comprueba los PDF contra HUELLAS.json
sha256sum titulo-valido-01.pdf        # compara con la huella que muestra /verificar
```

`--check` falla si un PDF no coincide con `HUELLAS.json`, si aparece uno que no figura allí o si una copia alterada no difiere en exactamente 1 byte. Además avisa si regenerar con otra versión de reportlab da bytes distintos (en ese caso se usan los PDF versionados).

Los PDF tienen como fecha de creación el 1 de enero de 2000: es a propósito, para que la salida sea idéntica en cualquier máquina.

## Cambiar el contenido

Edita el script (nombres, título, folios) y ejecútalo **antes** de emitir cualquier PDF. Si ya emitiste alguno, no lo toques: agrega archivos nuevos con otro folio.
