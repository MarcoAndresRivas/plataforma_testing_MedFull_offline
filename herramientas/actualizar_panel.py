"""Actualiza los datos del panel (js/datos.js) desde la fuente única.

Lee los CSV de datos (y controles.csv, si existe: controles de la Guía de seguridad), copia a evidencias/ las evidencias
nuevas citadas en los CSV y reescribe el bloque DATOS de js/datos.js.
index.html, css/ y el resto de js/ no se tocan: la página arma todas las tablas,
tarjetas, contadores y el informe a partir de DATOS al abrirse.

Uso (desde la carpeta de la plataforma):
    python herramientas/actualizar_panel.py            # valida, copia evidencias y actualiza
    python herramientas/actualizar_panel.py --revisar  # valida y muestra qué cambiaría, sin escribir
"""
import csv
import re
import json
import shutil
import sys
from collections import Counter
from pathlib import Path

HERRAMIENTAS = Path(__file__).resolve().parent
PANEL = HERRAMIENTAS.parent            # raíz del proyecto: index.html, js/, css/, herramientas/
DATOS_JS = PANEL / "js" / "datos.js"
FUENTE = PANEL / "03_TESTING" / "datos"
# Desde la reorganización (IT-09) el panel lee las evidencias directo de 03_TESTING/evidencias: no hay copia.
EVIDENCIAS = PANEL / "03_TESTING" / "evidencias"
RUTA_WEB_EVIDENCIAS = "03_TESTING/evidencias/"
DATOS_CSV = FUENTE
TABLAS = ["casos", "hallazgos", "ejecucion", "iteraciones"]
# Tablas que pueden faltar: el panel funciona igual sin ellas.
OPCIONALES = ["controles", "pruebas"]
COLUMNAS_CONTROLES = ["id", "seccion", "control", "funcionalidad_recurso", "regla_esperada", "version_entorno",
                      "caso_permitido", "caso_denegado", "evidencia", "codigo", "automatizada", "desplegado", "estado",
                      "accion_criterio_cierre", "requiere", "casos", "hallazgos", "revisado_en"]
# Estados de la ficha «Control revisado» de la guía y de cada vía de verificación.
ESTADOS_CONTROL = ["Verificado", "Hallazgo", "Pendiente de verificación", "No aplica"]
ESTADOS_VIA = ["Verificado", "Hallazgo", "Pendiente", "No aplica"]
# pruebas.csv (v3): lo genera herramientas/resumir_pruebas.py desde los resultados de Playwright.
COLUMNAS_PRUEBAS = ["hallazgo", "caso", "prueba", "archivo", "linea", "proyecto", "iteracion", "fecha", "resultado", "detalle", "comando"]
RESULTADOS_PRUEBA = ["Pasa", "Falla", "Omitida"]
# Hallazgos (v3): columnas obligatorias y reglas para los hallazgos graves.
COLUMNAS_HALLAZGOS_V3 = ["verificacion", "fundamento", "corrige_en"]
VERIFICACIONES = ["Confirmado", "Impacto por confirmar"]
PRIORIDADES = ["Alta", "Media", "Baja"]
ESTADOS_ACTIVOS = ["Abierto", "Por confirmar"]
SEVERIDADES_GRAVES = ["Bloqueante", "Crítica"]
SEVERIDAD_MINIMA_SEGURIDAD = ["Bloqueante", "Crítica", "Alta", "Normal"]
IMAGENES = (".png", ".jpg", ".jpeg", ".gif", ".webp")
MARCA = "const DATOS = "


def leer_csv(nombre: str) -> list:
    with (DATOS_CSV / f"{nombre}.csv").open(encoding="utf-8-sig", newline="") as fh:
        return list(csv.DictReader(fh, delimiter=";"))


def validar() -> list:
    """Comprobaciones básicas antes de escribir: archivos y columnas esperadas."""
    errores = []
    if not DATOS_CSV.is_dir():
        return [f"No existe la carpeta de datos {DATOS_CSV}."]
    for tabla in TABLAS:
        if not (DATOS_CSV / f"{tabla}.csv").is_file():
            errores.append(f"Falta {tabla}.csv en {DATOS_CSV}.")
    if errores:
        return errores

    with (DATOS_CSV / "iteraciones.csv").open(encoding="utf-8-sig", newline="") as fh:
        columnas = csv.DictReader(fh, delimiter=";").fieldnames
    esperadas = ["id", "fecha", "sistema", "version", "ambiente", "cuenta", "alcance", "modo",
                 "informe_original", "resumen"]
    if columnas != esperadas:
        errores.append(f"Columnas de iteraciones.csv: {columnas} (se esperaban {esperadas}).")
    return errores


def validar_controles(tablas: dict) -> list:
    """controles.csv: columnas, estados válidos y referencias a casos, hallazgos e iteraciones existentes."""
    errores = []
    if "controles" not in tablas:
        return errores
    with (DATOS_CSV / "controles.csv").open(encoding="utf-8-sig", newline="") as fh:
        columnas = csv.DictReader(fh, delimiter=";").fieldnames
    if columnas != COLUMNAS_CONTROLES:
        return [f"Columnas de controles.csv: {columnas} (se esperaban {COLUMNAS_CONTROLES})."]
    casos = {c["id"] for c in tablas["casos"]}
    hallazgos = {h["id"] for h in tablas["hallazgos"]}
    iteraciones = {i["id"] for i in tablas["iteraciones"]}
    vistos = set()
    for c in tablas["controles"]:
        cid = c["id"] or "(sin id)"
        if cid in vistos:
            errores.append(f"{cid}: id repetido en controles.csv.")
        vistos.add(cid)
        if c["estado"] not in ESTADOS_CONTROL:
            errores.append(f"{cid}: estado «{c['estado']}» (válidos: {', '.join(ESTADOS_CONTROL)}).")
        for via in ("codigo", "automatizada", "desplegado"):
            if c[via] not in ESTADOS_VIA:
                errores.append(f"{cid}: {via} «{c[via]}» (válidos: {', '.join(ESTADOS_VIA)}).")
        if not c["version_entorno"].strip():
            errores.append(f"{cid}: falta la versión y el entorno comprobados (guía, sección 5).")
        if c["estado"] in ("Hallazgo", "Pendiente de verificación", "No aplica") and not c["accion_criterio_cierre"].strip():
            errores.append(f"{cid}: estado «{c['estado']}» sin acción ni criterio de cierre (o motivo).")
        if c["estado"] == "Hallazgo" and not rutas(c["hallazgos"]):
            errores.append(f"{cid}: estado «Hallazgo» sin hallazgos asociados.")
        if c["estado"] == "Verificado" and "Verificado" not in (c["codigo"], c["automatizada"], c["desplegado"]):
            errores.append(f"{cid}: «Verificado» sin ninguna vía verificada (código, prueba automatizada o entorno).")
        for x in rutas(c["casos"]):
            if x not in casos:
                errores.append(f"{cid}: el caso {x} no existe en casos.csv.")
        for x in rutas(c["hallazgos"]):
            if x not in hallazgos:
                errores.append(f"{cid}: el hallazgo {x} no existe en hallazgos.csv.")
        if c["revisado_en"] and c["revisado_en"] not in iteraciones:
            errores.append(f"{cid}: la iteración {c['revisado_en']} no existe en iteraciones.csv.")
    return errores


def es_grave(h: dict) -> bool:
    return h["severidad"] in SEVERIDADES_GRAVES


def es_seguridad_relevante(h: dict) -> bool:
    return "Seguridad" in (h["caracteristica_calidad"] or "") and h["severidad"] in SEVERIDAD_MINIMA_SEGURIDAD


def validar_hallazgos(tablas: dict) -> list:
    """Reglas de la v3 para hallazgos activos.

    Todo defecto activo indica su verificación (Confirmado o Impacto por confirmar) y todo hallazgo activo su prioridad.
    Los Bloqueantes y Críticos, y los de Seguridad de severidad Normal o mayor, necesitan fundamento
    (por qué importa, en palabras simples), acción sugerida, quién corrige y al menos una evidencia.
    Los Bloqueantes y Críticos además necesitan una evidencia propia: un archivo cuyo nombre lleve su id.
    """
    errores = []
    with (DATOS_CSV / "hallazgos.csv").open(encoding="utf-8-sig", newline="") as fh:
        columnas = csv.DictReader(fh, delimiter=";").fieldnames or []
    faltan = [c for c in COLUMNAS_HALLAZGOS_V3 if c not in columnas]
    if faltan:
        return [f"hallazgos.csv no tiene las columnas {', '.join(faltan)} (necesarias desde la v3)."]
    for h in tablas["hallazgos"]:
        if None in h:
            errores.append(f"{h['id']}: la fila tiene más campos que el encabezado (revisa los «;» del texto).")
        # Desde IT-10: la reprueba se reconoce por «IT-xx (dd/mm/aaaa): Resultado: …». Si entre la fecha y el «)»
        # va otro texto (p. ej. «, build …»), el panel y HALLAZGOS_ABIERTOS.md no deben perder la reprueba.
        for m in re.finditer(r"IT-\d{2} \((\d{2}/\d{2}/\d{4}|\d{2}/\d{2}(?!/\d))([^)]*)\)", h["nota_estado"]):
            if m.group(2):
                errores.append(f"{h['id']}: «{m.group(0)}» en nota_estado; usa «IT-xx (dd/mm/aaaa): …» y deja el build en iteraciones.csv.")
        if h["estado"] not in ESTADOS_ACTIVOS:
            continue
        hid = h["id"]
        if h["verificacion"] and h["verificacion"] not in VERIFICACIONES:
            errores.append(f"{hid}: verificación «{h['verificacion']}» (válidas: {', '.join(VERIFICACIONES)}).")
        if h["tipo"] == "Defecto" and not h["verificacion"]:
            errores.append(f"{hid}: defecto activo sin verificación (Confirmado o Impacto por confirmar).")
        if h["prioridad"] not in PRIORIDADES:
            errores.append(f"{hid}: hallazgo activo sin prioridad válida («{h['prioridad']}»; válidas: {', '.join(PRIORIDADES)}).")
        if not (es_grave(h) or es_seguridad_relevante(h)):
            continue
        motivo = h["severidad"] if es_grave(h) else f"Seguridad {h['severidad']}"
        if not h["fundamento"].strip():
            errores.append(f"{hid} ({motivo}): falta el fundamento (qué significa y por qué importa, en palabras simples).")
        if not h["accion_sugerida"].strip():
            errores.append(f"{hid} ({motivo}): falta la acción sugerida.")
        if not h["corrige_en"].strip():
            errores.append(f"{hid} ({motivo}): falta quién corrige (corrige_en: Interfaz, Sincronización, Base de datos local…).")
        evs = rutas(h["evidencias"])
        if not evs:
            errores.append(f"{hid} ({motivo}): no tiene evidencias.")
        elif es_grave(h) and not any(hid in Path(e.replace("\\", "/")).name for e in evs):
            errores.append(f"{hid} ({motivo}): necesita una evidencia propia cuyo nombre incluya {hid}.")
    return errores


def validar_pruebas(tablas: dict) -> list:
    """pruebas.csv: columnas, resultados válidos y hallazgos existentes."""
    if "pruebas" not in tablas:
        return []
    with (DATOS_CSV / "pruebas.csv").open(encoding="utf-8-sig", newline="") as fh:
        columnas = csv.DictReader(fh, delimiter=";").fieldnames
    if columnas != COLUMNAS_PRUEBAS:
        return [f"Columnas de pruebas.csv: {columnas} (se esperaban {COLUMNAS_PRUEBAS}). Vuelve a generarlo con resumir_pruebas.py."]
    hallazgos = {h["id"] for h in tablas["hallazgos"]}
    errores = []
    for p in tablas["pruebas"]:
        if p["hallazgo"] not in hallazgos:
            errores.append(f"pruebas.csv: {p['hallazgo']} no existe en hallazgos.csv ({p['archivo']}:{p['linea']}).")
        if p["resultado"] not in RESULTADOS_PRUEBA:
            errores.append(f"pruebas.csv: resultado «{p['resultado']}» en {p['hallazgo']} (válidos: {', '.join(RESULTADOS_PRUEBA)}).")
    return errores


def rutas(valor: str) -> list:
    return [p.strip() for p in (valor or "").split(",") if p.strip()]


def plana(ruta: str) -> str:
    """Ruta de la evidencia vista desde index.html (03_TESTING/evidencias/<archivo>)."""
    return RUTA_WEB_EVIDENCIAS + Path(ruta.replace("\\", "/")).name


def numero_iteracion(it: str) -> int:
    digitos = "".join(ch for ch in it if ch.isdigit())
    return int(digitos) if digitos else 0


def construir(tablas: dict, archivos: list) -> dict:
    casos, hallazgos, ejecucion = tablas["casos"], tablas["hallazgos"], tablas["ejecucion"]
    it_stats = {}
    claves = {"Pasa": "pasa", "Pasa con observaciones": "obs", "Parcial": "parcial", "Falla": "falla",
              "No ejecutado": "no_ejecutado", "Fuera de alcance": "fuera_alcance", "Bloqueado": "bloqueado"}
    for e in ejecucion:
        st = it_stats.setdefault(e["iteracion"], {"total": 0, **{v: 0 for v in claves.values()}})
        st["total"] += 1
        if e["resultado"] in claves:
            st[claves[e["resultado"]]] += 1
    # Evidencia de un caso: su última ejecución (iteración más alta) con evidencias.
    caso_evidencias, nivel = {}, {}
    for e in ejecucion:
        if rutas(e["evidencias"]) and numero_iteracion(e["iteracion"]) >= nivel.get(e["caso"], -1):
            nivel[e["caso"]] = numero_iteracion(e["iteracion"])
            caso_evidencias[e["caso"]] = [plana(p) for p in rutas(e["evidencias"])]
    hallazgo_evidencias = {h["id"]: [plana(p) for p in rutas(h["evidencias"])] for h in hallazgos if rutas(h["evidencias"])}
    imagenes = [f for f in archivos if f.lower().endswith(IMAGENES)]
    return {
        **tablas,
        "it_stats": it_stats,
        "sev_count": dict(Counter(h["severidad"] for h in hallazgos)),
        "mod_h_count": dict(Counter(h["modulo"] for h in hallazgos)),
        "mod_c_count": dict(Counter(c["modulo"] for c in casos)),
        "sys_c_count": dict(Counter(c["sistema"] for c in casos)),
        "caso_evidencias": caso_evidencias,
        "hallazgo_evidencias": hallazgo_evidencias,
        "totales": {"casos": len(casos), "hallazgos": len(hallazgos), "ejecuciones": len(ejecucion),
                    "iteraciones": len(tablas["iteraciones"]), "evidencias": len(imagenes)},
        "archivos_evidencia": archivos,
    }


def evidencias_por_copiar(tablas: dict) -> tuple:
    """Evidencias citadas en los CSV que todavía no están en evidencias/."""
    nuevas, faltantes, origen = [], [], {}
    referencias = [p for e in tablas["ejecucion"] for p in rutas(e["evidencias"])]
    referencias += [p for h in tablas["hallazgos"] for p in rutas(h["evidencias"])]
    referencias += [p for c in tablas.get("controles", []) for p in rutas(c["evidencia"])]
    for ruta in referencias:
        nombre = Path(ruta.replace("\\", "/")).name
        if nombre in origen or (EVIDENCIAS / nombre).exists():
            origen.setdefault(nombre, ruta)
            continue
        origen[nombre] = ruta
        fuente = FUENTE / ruta
        if not fuente.is_file():
            fuente = PANEL / ruta
        (nuevas if fuente.is_file() else faltantes).append((nombre, fuente))
    return nuevas, faltantes


def main() -> int:
    revisar = "--revisar" in sys.argv
    errores = validar()
    if errores:
        print(f"Los datos tienen {len(errores)} errores; corrígelos antes de actualizar el panel:")
        for e in errores:
            print("  -", e)
        return 1

    tablas = {t: leer_csv(t) for t in TABLAS}
    for t in OPCIONALES:
        if (DATOS_CSV / f"{t}.csv").is_file():
            tablas[t] = leer_csv(t)
    errores = validar_hallazgos(tablas) + validar_pruebas(tablas)
    if errores:
        print(f"hallazgos.csv tiene {len(errores)} errores; corrígelos antes de actualizar el panel:")
        for e in errores:
            print("  -", e)
        return 1
    errores = validar_controles(tablas)
    if errores:
        print(f"controles.csv tiene {len(errores)} errores; corrígelos antes de actualizar el panel:")
        for e in errores:
            print("  -", e)
        return 1
    nuevas, faltantes = evidencias_por_copiar(tablas)
    for nombre, fuente in faltantes:
        print(f"Aviso: no existe la evidencia {fuente} (referenciada como {nombre}).")

    texto = DATOS_JS.read_bytes().decode("utf-8")
    if MARCA not in texto:
        print(f"No se encontró «{MARCA.strip()}» en {DATOS_JS.relative_to(PANEL)}; no se modificó nada.")
        return 1
    inicio = texto.index(MARCA) + len(MARCA)
    anterior, largo = json.JSONDecoder().raw_decode(texto[inicio:])
    archivos = sorted({p.name for p in EVIDENCIAS.iterdir() if p.is_file()} | {n for n, _ in nuevas})
    datos = construir(tablas, archivos)

    for clave in ("casos", "hallazgos", "ejecucion", "iteraciones", "controles", "archivos_evidencia"):
        antes, ahora = len(anterior.get(clave, [])), len(datos[clave])
        if antes != ahora:
            print(f"{clave}: {antes} -> {ahora}")
    cambios = [t for t in TABLAS + OPCIONALES if anterior.get(t) != datos.get(t)]
    print(f"Tablas con cambios: {', '.join(cambios) if cambios else 'ninguna'} · evidencias nuevas: {len(nuevas)}")
    if revisar:
        print("Modo revisión: no se escribió nada.")
        return 0
    if not cambios and not nuevas and anterior == datos:
        print("El panel ya está al día.")
        return 0

    for nombre, fuente in nuevas:
        shutil.copy2(fuente, EVIDENCIAS / nombre)
    nl = "\r\n" if "\r\n" in texto else "\n"
    bloque = json.dumps(datos, ensure_ascii=False, indent=2).replace("\n", nl)
    DATOS_JS.write_bytes((texto[:inicio] + bloque + texto[inicio + largo:]).encode("utf-8"))
    print("Panel actualizado: js/datos.js")
    marcar_version_datos()
    return 0


def marcar_version_datos() -> None:
    """Agrega ?v=<fecha y hora> a js/datos.js en las páginas del panel.

    El navegador guarda en caché los .js abiertos desde la carpeta: sin esto, una pestaña ya abierta (o recargada
    sin Ctrl+F5) puede seguir mostrando los datos de la iteración anterior. Agregado el 01/12/2026 (IT-10).
    """
    import re
    from datetime import datetime

    version = datetime.now().strftime("%Y%m%d%H%M%S")
    for pagina in ("index.html", "registrador.html"):
        ruta = PANEL / pagina
        if not ruta.is_file():
            continue
        html = ruta.read_bytes().decode("utf-8")
        nuevo = re.sub(r'src="js/datos\.js(\?v=\d+)?"', f'src="js/datos.js?v={version}"', html)
        if nuevo != html:
            ruta.write_bytes(nuevo.encode("utf-8"))
            print(f"{pagina}: js/datos.js?v={version}")


if __name__ == "__main__":
    sys.exit(main())
