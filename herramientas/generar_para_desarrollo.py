"""Genera 04_PARA_DESARROLLO/HALLAZGOS_ABIERTOS.md: lo que el equipo de desarrollo tiene que corregir.

Agrupa los hallazgos activos por quién corrige (Proceso principal, Base de datos local, Sincronización, Interfaz, Reportes, Backend (API)),
en orden de severidad y prioridad. Por cada uno: qué se observó, por qué importa, qué hacer, evidencias, última
reprueba y la prueba automática con el comando para repetirla después del arreglo.

Uso (PowerShell, en la carpeta raíz del proyecto), después de actualizar_panel.py:
    python herramientas/generar_para_desarrollo.py
"""
import csv
import re
from collections import defaultdict
from datetime import date
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DATOS = RAIZ / "03_TESTING" / "datos"
SALIDA = RAIZ / "04_PARA_DESARROLLO" / "HALLAZGOS_ABIERTOS.md"
ACTIVOS = ("Abierto", "Por confirmar")
ORDEN_SEV = ["Bloqueante", "Crítica", "Alta", "Normal", "Menor", "Trivial", ""]
ORDEN_PRI = ["Alta", "Media", "Baja", ""]
ORDEN_ROL = ["Proceso principal (Electron)", "Base de datos local", "Sincronización", "Interfaz", "Reportes", "Backend (API)", "Sin indicar"]
TRAMO = re.compile(r"(IT-\d{2}) \((\d{2}/\d{2}(?:/\d{4})?)(?:,[^)]*)?\):\s*")  # acepta «IT-10 (01/12/2026, build …):»


def leer(nombre):
    ruta = DATOS / f"{nombre}.csv"
    if not ruta.is_file():
        return []
    with ruta.open(encoding="utf-8-sig", newline="") as fh:
        return list(csv.DictReader(fh, delimiter=";"))


def rango(lista, v):
    return lista.index(v) if v in lista else len(lista)


def ultima_reprueba(nota):
    marcas = list(TRAMO.finditer(nota or ""))
    if not marcas:
        return ""
    m = max(marcas, key=lambda x: int(x.group(1)[3:]))
    fin = next((x.start() for x in marcas if x.start() > m.start()), len(nota))
    return f"{m.group(1)} ({m.group(2)}): {nota[m.end():fin].strip()}"


def roles(h):
    return [r.strip() for r in re.split(r"\s+y\s+", h["corrige_en"])] if h.get("corrige_en") else ["Sin indicar"]


def main():
    hallazgos = [h for h in leer("hallazgos") if h["estado"] in ACTIVOS]
    pruebas = defaultdict(list)
    for p in leer("pruebas"):
        pruebas[p["hallazgo"]].append(p)
    its = sorted(leer("iteraciones"), key=lambda i: int(i["id"][3:]))
    ultima = its[-1] if its else {}
    hallazgos.sort(key=lambda h: (rango(ORDEN_SEV, h["severidad"]), rango(ORDEN_PRI, h["prioridad"]), h["id"]))

    por_rol = defaultdict(list)
    for h in hallazgos:
        for r in roles(h):
            por_rol[r].append(h)

    l = [
        "# Hallazgos abiertos para corregir",
        "",
        f"Generado el {date.today():%d/%m/%Y} desde `03_TESTING/datos` · última iteración **{ultima.get('id', '—')}** "
        f"({ultima.get('fecha', '')}) sobre {ultima.get('version', '')} · {len(hallazgos)} hallazgos activos.",
        "",
        "Un hallazgo que corrigen dos equipos aparece en los dos. Las evidencias están en `03_TESTING/evidencias/`; "
        "el detalle completo y el historial, en el panel (`index.html`, sección Hallazgos).",
        "",
        "| Quién corrige | Hallazgos | IDs |",
        "|---|---|---|",
    ]
    for r in sorted(por_rol, key=lambda x: rango(ORDEN_ROL, x)):
        l.append(f"| {r} | {len(por_rol[r])} | {', '.join(h['id'] for h in por_rol[r])} |")
    for r in sorted(por_rol, key=lambda x: rango(ORDEN_ROL, x)):
        l += ["", f"## {r}", ""]
        for h in por_rol[r]:
            sev = h["severidad"] or "Sin severidad"
            l += [f"### {h['id']} · {h['titulo']}", "",
                  f"**{sev}** · prioridad {h['prioridad'] or '—'} · {h['verificacion'] or 'verificación sin indicar'} · "
                  f"módulo {h['modulo']} · detectado en {h['detectado_en']}" + (f" · corrigen: {h['corrige_en']}" if len(roles(h)) > 1 else ""), ""]
            l.append(f"- **Qué se observó:** {h['descripcion']}")
            if h.get("fundamento"):
                l.append(f"- **Por qué importa:** {h['fundamento']}")
            if h.get("accion_sugerida"):
                l.append(f"- **Qué hacer:** {h['accion_sugerida']}")
            rep = ultima_reprueba(h["nota_estado"])
            if rep:
                l.append(f"- **Última reprueba:** {rep}")
            evs = [Path(e.strip().replace("\\", "/")).name for e in h["evidencias"].split(",") if e.strip()]
            if evs:
                # Solo las 3 más recientes; el historial completo está en el panel (sección Hallazgos).
                l.append("- **Evidencias recientes:** " + ", ".join(f"`{e}`" for e in evs[-3:]))
            for p in pruebas.get(h["id"], []):
                l.append(f"- **Prueba automática:** `{p['archivo']}:{p['linea']}` — {p['resultado']} en {p['iteracion']}. "
                         f"Para repetirla: `{p['comando']}` (PowerShell, en `03_TESTING\\pruebas`)")
            l.append("")
    SALIDA.parent.mkdir(exist_ok=True)
    SALIDA.write_text("\n".join(l).rstrip() + "\n", encoding="utf-8")
    print(f"{SALIDA.relative_to(RAIZ)}: {len(hallazgos)} hallazgos activos en {len(por_rol)} grupos.")


if __name__ == "__main__":
    main()
