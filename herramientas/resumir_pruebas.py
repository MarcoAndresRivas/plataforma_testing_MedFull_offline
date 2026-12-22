"""Resume los resultados de la suite de Playwright en 03_TESTING/datos/pruebas.csv (panel v3).

Por cada prueba ligada a un hallazgo ([OFF-HAL-xxx] en su título) guarda: archivo y línea, proyecto, resultado de la
última corrida, un detalle corto ya limpio y el comando para repetirla. El panel lo muestra en la ficha del hallazgo
(bloque «Prueba automática») para que quien corrige vuelva a correr la misma comprobación.

El detalle se limpia antes de guardarse: sin códigos de color, ids de usuario ([ID]), correos, tokens ni RUT
([REDACTADO]), y recortado a lo que se esperaba y lo que se obtuvo. Nunca se copian volcados de HTML ni respuestas.

Uso (PowerShell, en la carpeta raíz del proyecto):
    python herramientas/resumir_pruebas.py --iteracion IT-08 03_TESTING/pruebas/resultados/resultados.json [otras.json …]
Si se pasan varios archivos, los posteriores reemplazan a los anteriores para la misma prueba (re-corridas parciales).
"""
import argparse
import csv
import json
import re
from pathlib import Path

PANEL = Path(__file__).resolve().parent.parent
SALIDA = PANEL / "03_TESTING" / "datos" / "pruebas.csv"
MODULOS = PANEL / "03_TESTING" / "pruebas" / "modulos"


def linea_actual(archivo: str, titulo: str, linea: str) -> str:
    """Línea de la prueba en el archivo de hoy (si el script cambió después de la corrida, la del reporte ya no sirve)."""
    ruta = MODULOS / archivo
    if ruta.is_file():
        for n, texto in enumerate(ruta.read_text(encoding="utf-8").splitlines(), 1):
            if titulo in texto and "test(" in texto:
                return str(n)
    return linea
COLUMNAS = ["hallazgo", "caso", "prueba", "archivo", "linea", "proyecto", "iteracion", "fecha", "resultado", "detalle", "comando"]
RESULTADOS = {"passed": "Pasa", "failed": "Falla", "timedOut": "Falla", "interrupted": "Falla", "skipped": "Omitida"}

ANSI = re.compile(r"\x1b\[[0-9;]*m")
LIMPIEZA = [
    (re.compile(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"), "[ID]"),
    (re.compile(r"eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{5,}"), "[REDACTADO]"),
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+"), "[REDACTADO]"),
    (re.compile(r"\b\d{1,2}\.?\d{3}\.?\d{3}-[\dkK]\b"), "[REDACTADO]"),
]


def limpiar(texto: str) -> str:
    texto = ANSI.sub("", texto or "")
    for patron, reemplazo in LIMPIEZA:
        texto = patron.sub(reemplazo, texto)
    return texto


def detalle(resultado: dict) -> str:
    """Primera frase del error + hasta 3 valores recibidos («+ "…"» del diff), limpios y cortos."""
    error = limpiar((resultado.get("error") or {}).get("message", ""))
    if not error:
        return ""
    lineas = [l.strip() for l in error.splitlines() if l.strip()]
    titulo = lineas[0].replace("Error: ", "")[:160]
    if titulo.startswith("expect("):
        titulo = ""
    recibidos = [re.sub(r'^\+\s+"?|"?,?$', "", l).replace('\\"', "")[:140] for l in lineas if re.match(r'^\+\s+"', l)][:4]
    partes = [titulo] if titulo else []
    if recibidos:
        partes.append("Obtenido: " + " · ".join(recibidos))
    else:
        patron = re.search(r"Expected pattern:\s*not\s*(\S.{0,100})", error)
        esperado = re.search(r"Expected(?: substring)?:\s*(\S.{0,80})", error)
        obtenido = re.search(r"Received(?: string)?:\s*(\S.{0,100})", error)
        if patron:
            partes.append("Aparece lo que no debería: " + patron.group(1).strip())
        else:
            if esperado:
                partes.append("Esperado: " + esperado.group(1).strip().replace("not ", "distinto de "))
            if obtenido and not obtenido.group(1).lstrip('"').startswith("<"):
                partes.append("Obtenido: " + obtenido.group(1).strip())
    return " — ".join(partes)[:400]


def pruebas(archivo: Path):
    datos = json.loads(archivo.read_text(encoding="utf-8"))
    inicio = (datos.get("stats") or {}).get("startTime", "")[:10]

    def recorrer(suite):
        for spec in suite.get("specs", []):
            for t in spec.get("tests", []):
                yield spec, t, inicio
        for hija in suite.get("suites", []):
            yield from recorrer(hija)

    for s in datos.get("suites", []):
        yield from recorrer(s)


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("--iteracion", required=True)
    p.add_argument("archivos", nargs="+", type=Path)
    a = p.parse_args()

    filas = {}
    for archivo in a.archivos:
        for spec, t, inicio in pruebas(archivo):
            hallazgos = re.findall(r"\[(OFF-HAL-\d{3})\]", spec["title"])
            if not hallazgos or not t.get("results"):
                continue
            r = t["results"][-1]
            caso = (re.search(r"\b(CP-\d{3})\b", spec["title"]) or [None, ""])[1]
            for h in hallazgos:
                filas[(h, spec["file"], spec["title"])] = {
                    "hallazgo": h, "caso": caso, "prueba": limpiar(spec["title"]),
                    "archivo": "modulos/" + spec["file"], "linea": linea_actual(spec["file"], spec["title"], str(spec.get("line", ""))),
                    "proyecto": t.get("projectName", ""), "iteracion": a.iteracion, "fecha": inicio,
                    # «PREPARACIÓN»: la prueba no llegó a comprobar el hallazgo; no cuenta como falla.
                    "resultado": "Omitida" if "PREPARACIÓN" in str((r.get("error") or {}).get("message", "")) else RESULTADOS.get(r.get("status"), r.get("status", "")),
                    "detalle": detalle(r) if r.get("status") != "skipped" else limpiar(" ".join(x.get("description", "") for x in t.get("annotations", [])))[:300],
                    "comando": 'powershell -ExecutionPolicy Bypass -File .\\ejecutar_pruebas.ps1 -Solo "' + h + '"' + (" -Sincronizacion" if "sincronizacion" in " ".join(spec.get("tags", [])) else ""),
                }
    with SALIDA.open("w", encoding="utf-8-sig", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=COLUMNAS, delimiter=";", lineterminator="\r\n")
        w.writeheader()
        for clave in sorted(filas):
            w.writerow(filas[clave])
    print(f"{SALIDA.name}: {len(filas)} pruebas ligadas a hallazgos ({a.iteracion}).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
