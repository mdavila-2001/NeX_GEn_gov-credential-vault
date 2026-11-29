import { z } from "zod";

/**
 * Desactiva el compilador JIT de Zod 4. Su sonda `allowsEval` ejecuta `new Function("")` y, con la CSP
 * sin `'unsafe-eval'` (lib/security/headers.ts), el navegador la reporta como violación en cada carga
 * aunque el error se capture. Los esquemas de la app son pequeños: el coste de `jitless` es despreciable.
 *
 * Importar este módulo ANTES de crear cualquier esquema (side-effect import al inicio del archivo).
 */
z.config({ jitless: true });
