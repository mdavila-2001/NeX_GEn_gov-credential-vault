#!/usr/bin/env python3
"""Genera los PDF ficticios de la demo de GovCredential Vault (M2.2).

Uso:
    python3 generar.py            # escribe los PDF y HUELLAS.json en esta carpeta
    python3 generar.py --check    # comprueba los PDF contra HUELLAS.json (no escribe nada)

Requisitos: Python 3 y reportlab (`pip install reportlab`).

Reglas del diseño:
- Todos los datos son inventados (decisión C-10 del plan). Ningún nombre, CI ni folio es real.
- La salida es determinista: el mismo script con la misma versión de reportlab produce los
  mismos bytes. Así las huellas SHA-256 de HUELLAS.json son estables.
- Los PDF NO llevan QR ni fecha de vencimiento: el QR y `expires_at` se crean al emitir, después
  de fijar la huella. El texto dice "vigencia según el registro público".
- Cada `alterado-NN` es copia de `valido-NN` con UN carácter cambiado (mismo largo, sin
  compresión), por lo que difieren en exactamente 1 byte.
"""
from __future__ import annotations

import hashlib
import io
import json
import sys
from dataclasses import dataclass
from pathlib import Path

import reportlab
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

AQUI = Path(__file__).resolve().parent
HUELLAS = AQUI / "HUELLAS.json"

INK = HexColor("#111019")
MUTED = HexColor("#4A475C")
LINE = HexColor("#C9C5D8")
BRAND = HexColor("#5B21B6")

UNIVERSIDAD = "Universidad Ejemplo"
INSTITUTO = "Instituto Técnico Ejemplo"
CIUDAD = "Santa Cruz de la Sierra, Bolivia"
FECHA_EXPEDICION = "15 de enero de 2027"
AVISO = "Documento ficticio, solo para demostración. Los nombres, números y firmas son inventados."


@dataclass(frozen=True)
class Documento:
    archivo: str
    caso: str
    uso: str
    institucion: str
    titulo: str
    titular: str
    ci: str
    folio: str
    promedio: str = "78"
    base: str | None = None  # si es una copia alterada, el archivo del que parte


# Nombres inventados: el apellido paterno "Ejemplo" evita coincidir con personas reales.
TITULARES = [
    "Camila Ejemplo Duarte",
    "Mateo Ejemplo Salvatierra",
    "Valeria Ejemplo Montaño",
    "Diego Ejemplo Arce",
    "Lucía Ejemplo Rivero",
    "Andrés Ejemplo Camacho",
    "Daniela Ejemplo Velasco",
    "Sebastián Ejemplo Justiniano",
    "Renata Ejemplo Suárez",
    "Joaquín Ejemplo Peña",
    "Isabela Ejemplo Rojas",
    "Tomás Ejemplo Ibáñez",
    "Martina Ejemplo Cuéllar",
    "Gabriel Ejemplo Soliz",
    "Paula Ejemplo Barrientos",
]

TITULO_UNI = "Licenciado/a en Ingeniería de Sistemas"
TITULO_INST = "Técnico/a Superior en Redes y Telecomunicaciones"


def _construir_catalogo() -> list[Documento]:
    docs: list[Documento] = []
    n = 0

    def siguiente() -> tuple[str, str]:
        nonlocal n
        n += 1
        return TITULARES[(n - 1) % len(TITULARES)], f"{n:07d}"

    for i in range(1, 6):
        titular, ci = siguiente()
        docs.append(Documento(f"titulo-valido-{i:02d}.pdf", "valido", "Emitir y verificar: VÁLIDO",
                              UNIVERSIDAD, TITULO_UNI, titular, ci, f"UE-2027-V-{i:04d}"))
    for i in range(1, 6):
        base = docs[i - 1]
        docs.append(Documento(f"titulo-alterado-{i:02d}.pdf", "alterado",
                              "Verificar sin emitir: ALTERADO (1 carácter distinto)",
                              base.institucion, base.titulo, base.titular, base.ci, base.folio,
                              promedio="79", base=base.archivo))
    for i in range(1, 4):
        titular, ci = siguiente()
        docs.append(Documento(f"titulo-revocar-{i:02d}.pdf", "revocar", "Emitir, verificar VÁLIDO, revocar, verificar REVOCADO",
                              UNIVERSIDAD, TITULO_UNI, titular, ci, f"UE-2027-R-{i:04d}"))
    for i in range(1, 4):
        titular, ci = siguiente()
        docs.append(Documento(f"titulo-expirar-{i:02d}.pdf", "expirar", "Emitir con vigencia de 2 a 3 minutos y verificar EXPIRADO",
                              UNIVERSIDAD, TITULO_UNI, titular, ci, f"UE-2027-X-{i:04d}"))
    for i in range(1, 3):
        titular, ci = siguiente()
        docs.append(Documento(f"instituto-no-verificado-{i:02d}.pdf", "no-verificado",
                              "Emitir con una wallet sin dominio verificado: EMISOR NO VERIFICADO",
                              INSTITUTO, TITULO_INST, titular, ci, f"IE-2027-N-{i:04d}"))
    return docs


CATALOGO = _construir_catalogo()


def _centrado(c: canvas.Canvas, y: float, texto: str, fuente: str, tam: float, color=INK) -> None:
    c.setFillColor(color)
    c.setFont(fuente, tam)
    c.drawCentredString(letter[0] / 2, y, texto)


def _escudo(c: canvas.Canvas, cx: float, cy: float, siglas: str) -> None:
    c.setStrokeColor(BRAND)
    c.setFillColor(HexColor("#F5F3FF"))
    c.setLineWidth(1.5)
    c.circle(cx, cy, 30, stroke=1, fill=1)
    c.circle(cx, cy, 25, stroke=1, fill=0)
    c.setFillColor(BRAND)
    c.setFont("Helvetica-Bold", 17)
    c.drawCentredString(cx, cy - 6, siglas)


def render(doc: Documento) -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=letter, pageCompression=0, invariant=1)
    c.setTitle(f"{doc.titulo} (ficticio)")
    c.setAuthor(doc.institucion)
    c.setSubject("Documento ficticio para demostración")
    c.setCreator("generar.py")
    w, h = letter

    # Marco
    c.setStrokeColor(LINE)
    c.setLineWidth(1)
    c.rect(36, 36, w - 72, h - 72)
    c.setStrokeColor(BRAND)
    c.setLineWidth(2)
    c.rect(44, 44, w - 88, h - 88)

    siglas = "UE" if doc.institucion == UNIVERSIDAD else "IT"
    _escudo(c, w / 2, h - 110, siglas)
    _centrado(c, h - 175, doc.institucion.upper(), "Helvetica-Bold", 20)
    _centrado(c, h - 195, CIUDAD, "Helvetica", 11, MUTED)

    _centrado(c, h - 250, "TÍTULO ACADÉMICO" if doc.institucion == UNIVERSIDAD else "TÍTULO TÉCNICO", "Helvetica-Bold", 26, BRAND)
    c.setStrokeColor(LINE)
    c.setLineWidth(1)
    c.line(w / 2 - 70, h - 262, w / 2 + 70, h - 262)

    _centrado(c, h - 305, f"{doc.institucion}, en uso de las atribuciones que le confiere su estatuto,", "Helvetica", 11.5, MUTED)
    _centrado(c, h - 322, "confiere a:", "Helvetica", 11.5, MUTED)

    _centrado(c, h - 370, doc.titular, "Helvetica-Bold", 24)
    _centrado(c, h - 392, f"Cédula de Identidad N.º {doc.ci} (ficticia)", "Helvetica", 11.5, MUTED)

    _centrado(c, h - 440, "el título de", "Helvetica", 11.5, MUTED)
    _centrado(c, h - 466, doc.titulo, "Helvetica-Bold", 18)
    _centrado(c, h - 494, f"Promedio final: {doc.promedio} sobre 100", "Helvetica", 12)

    # Datos del registro
    c.setFillColor(MUTED)
    c.setFont("Helvetica", 10.5)
    c.drawString(80, h - 560, f"Folio N.º {doc.folio}")
    c.drawRightString(w - 80, h - 560, f"Expedido en {CIUDAD.split(',')[0]}, el {FECHA_EXPEDICION}")

    # Firmas ficticias
    c.setStrokeColor(INK)
    c.setLineWidth(0.8)
    c.line(90, 205, 260, 205)
    c.line(w - 260, 205, w - 90, 205)
    c.setFillColor(INK)
    c.setFont("Helvetica", 10)
    c.drawCentredString(175, 190, "Rector (ficticio)")
    c.drawCentredString(w - 175, 190, "Secretaría Académica (ficticia)")

    # Pie
    c.setFillColor(MUTED)
    c.setFont("Helvetica", 9)
    c.drawCentredString(w / 2, 120, "La huella digital (SHA-256) de este documento se registra en Solana.")
    c.drawCentredString(w / 2, 107, "Su vigencia se consulta en el registro público, no en este documento.")
    c.setFont("Helvetica-Oblique", 8.5)
    c.drawCentredString(w / 2, 70, AVISO)

    c.showPage()
    c.save()
    return buf.getvalue()


def generar_todo() -> dict[str, bytes]:
    """Devuelve {archivo: bytes}. Las copias alteradas salen del válido con un carácter cambiado."""
    salida: dict[str, bytes] = {}
    for d in CATALOGO:
        if d.base is None:
            salida[d.archivo] = render(d)
    for d in CATALOGO:
        if d.base is not None:
            salida[d.archivo] = render(d)
    return salida


def _bytes_distintos(a: bytes, b: bytes) -> int:
    if len(a) != len(b):
        return -1
    return sum(1 for x, y in zip(a, b) if x != y)


def _verificar_pares(pdfs: dict[str, bytes]) -> list[str]:
    errores = []
    for d in CATALOGO:
        if d.base is None:
            continue
        n = _bytes_distintos(pdfs[d.base], pdfs[d.archivo])
        if n != 1:
            errores.append(f"{d.archivo}: difiere de {d.base} en {n} bytes (debía ser 1)")
    return errores


def _huellas(pdfs: dict[str, bytes]) -> dict:
    casos = {d.archivo: d for d in CATALOGO}
    return {
        "generado_con": f"reportlab {reportlab.Version}",
        "nota": "Las huellas son las de los PDF versionados. No regenerar tras emitirlos en Devnet.",
        "archivos": [
            {
                "archivo": nombre,
                "caso": casos[nombre].caso,
                "bytes": len(datos),
                "sha256": hashlib.sha256(datos).hexdigest(),
            }
            for nombre, datos in sorted(pdfs.items())
        ],
    }


def escribir() -> int:
    pdfs = generar_todo()
    errores = _verificar_pares(pdfs)
    if errores:
        print("\n".join(errores), file=sys.stderr)
        return 1
    for nombre, datos in pdfs.items():
        (AQUI / nombre).write_bytes(datos)
    HUELLAS.write_text(json.dumps(_huellas(pdfs), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{len(pdfs)} PDF escritos en {AQUI}")
    return 0


def comprobar() -> int:
    if not HUELLAS.exists():
        print("Falta HUELLAS.json: ejecuta primero el script sin argumentos.", file=sys.stderr)
        return 1
    esperado = {f["archivo"]: f["sha256"] for f in json.loads(HUELLAS.read_text(encoding="utf-8"))["archivos"]}
    errores: list[str] = []
    en_disco: dict[str, bytes] = {}
    for nombre, sha in esperado.items():
        ruta = AQUI / nombre
        if not ruta.exists():
            errores.append(f"{nombre}: no existe")
            continue
        en_disco[nombre] = ruta.read_bytes()
        if hashlib.sha256(en_disco[nombre]).hexdigest() != sha:
            errores.append(f"{nombre}: la huella no coincide con HUELLAS.json")
    sobrantes = {p.name for p in AQUI.glob("*.pdf")} - set(esperado)
    errores += [f"{n}: PDF que no figura en HUELLAS.json" for n in sorted(sobrantes)]
    if not errores:
        errores += _verificar_pares(en_disco)
    for e in errores:
        print("ERROR", e, file=sys.stderr)
    if errores:
        return 1
    nuevos = generar_todo()
    distintos = [n for n, datos in nuevos.items() if en_disco.get(n) != datos]
    if distintos:
        print(f"AVISO: regenerar con reportlab {reportlab.Version} da otros bytes en {len(distintos)} archivos. "
              "Usa los PDF versionados; no los regeneres si ya se emitieron.")
    print(f"OK: {len(esperado)} PDF coinciden con HUELLAS.json y las copias alteradas difieren en 1 byte.")
    return 0


if __name__ == "__main__":
    sys.exit(comprobar() if "--check" in sys.argv[1:] else escribir())
