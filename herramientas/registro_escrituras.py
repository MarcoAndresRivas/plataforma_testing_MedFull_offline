"""Resume las escrituras de la corrida de cierre (proyecto «escrituras» de la suite) para el registro EV-ITxx-ESCRITURAS.

Lee 03_TESTING/pruebas/resultados/escrituras.jsonl (lo escribe fixtures.ts, una línea por escritura: prueba, método,
url sin ids y estado) y escribe 03_TESTING/evidencias/EV-<IT>-ESCRITURAS-02_suite.txt con la tabla de escrituras,
el total y las cortadas hacia producción. No copia cuerpos ni respuestas.

Uso (PowerShell, en la carpeta raíz del proyecto):
    python herramientas/registro_escrituras.py --iteracion IT-14
"""
import argparse
import json
from collections import Counter
from pathlib import Path

PANEL = Path(__file__).resolve().parent.parent
ENTRADA = PANEL / "03_TESTING" / "pruebas" / "resultados" / "escrituras.jsonl"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--iteracion", required=True)
    ap.add_argument("--entrada", default=str(ENTRADA))
    a = ap.parse_args()
    it = a.iteracion.replace("IT-", "IT")
    filas, vistas = [], set()
    for l in Path(a.entrada).read_text(encoding="utf-8").splitlines():
        if not l.strip():
            continue
        f = json.loads(l)
        clave = (f.get("id"), f.get("n"), f.get("hora")) if "id" in f else None
        if clave and clave in vistas:
            continue  # línea repetida (misma prueba, mismo orden, misma hora)
        if clave:
            vistas.add(clave)
        filas.append(f)
    salida = PANEL / "03_TESTING" / "evidencias" / f"EV-{it}-ESCRITURAS-02_suite.txt"
    cortadas = [f for f in filas if f["estado"] == "CORTADA"]
    lineas = [
        f"EV-{it}-ESCRITURAS-02 · Escrituras de la corrida de cierre (proyecto «escrituras» de la suite)",
        f"Iteración: {a.iteracion} · {len(filas)} peticiones de escritura · {len(cortadas)} cortadas hacia producción (/medfull/v2)",
        "Datos «PRUEBA QA " + a.iteracion + "», borrados o restaurados por la misma prueba. Ids reemplazados por {id}.",
        "",
        "| # | Prueba | Método | URL | Estado |",
        "|---|---|---|---|---|",
    ]
    host = "https://dsaludprod.azure-api.net"
    for i, f in enumerate(filas, 1):
        lineas.append(f"| {i} | {f['prueba'][:70]} | {f['metodo']} | {f['url'].replace(host, '')} | {f['estado']} |")
    lineas += ["", "Por método: " + ", ".join(f"{m} {n}" for m, n in Counter(f["metodo"] for f in filas).items())]
    salida.write_text("\n".join(lineas) + "\n", encoding="utf-8")
    print(f"{salida.name}: {len(filas)} escrituras, {len(cortadas)} cortadas.")


if __name__ == "__main__":
    main()
