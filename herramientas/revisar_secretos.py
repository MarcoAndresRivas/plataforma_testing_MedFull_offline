"""Revisa que el repositorio no tenga secretos ni datos personales antes de subirlo a GitHub.

Aplica la sección 5 de la Guía de seguridad (docs/GUIA_SEGURIDAD_DESARROLLO.md): la evidencia
conserva rutas, estados HTTP y efectos observados, y omite contraseñas, códigos, tokens, valores
de cookies y datos personales. También aplica la regla de 03_TESTING/datos/LEEME.md (Ley 21.719).

Busca en los archivos de texto que git subiría (versionados y nuevos no ignorados):
  - correos de personas (se permiten los genéricos: soporte@, ejemplo, noreply…)
  - RUT chilenos
  - JWT y tokens de GitHub, Azure o API Management
  - contraseñas escritas en asignaciones (password = "…", "contraseña": "…")
  - claves privadas

Uso (desde la raíz del repositorio o desde la carpeta de la plataforma):
    python herramientas/revisar_secretos.py           # todo el repositorio
    python herramientas/revisar_secretos.py --staged  # solo lo que va en el commit

Devuelve 1 si encuentra algo (el gancho .githooks/pre-commit detiene el commit) y 0 si está limpio.
Los valores encontrados se muestran tapados para no repetir el secreto en la consola.
Una línea que de verdad debe quedar así se marca con el comentario «revisar-secretos: permitido».
"""
import re
import subprocess
import sys
from pathlib import Path

TEXTO = {".csv", ".md", ".txt", ".js", ".mjs", ".ts", ".json", ".html", ".py", ".ps1", ".yml", ".yaml",
         ".css", ".env", ".ini", ".cfg", ".toml", ".xml", ".log", ".sh", ""}
OMITIR = ("node_modules/", "package-lock.json", "docs/GUIA_SEGURIDAD_DESARROLLO.md")
CORREOS_PERMITIDOS = re.compile(
    r"^(soporte|support|noreply|no-reply|contacto|ejemplo|example|test|usuario|tu|tú)@|@(ejemplo|example)\.(com|cl|org)$"
    r"|@anthropic\.com$|@users\.noreply\.github\.com$", re.I)
PATRONES = [
    ("Correo de una persona", re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")),
    ("RUT", re.compile(r"\b\d{1,2}\.\d{3}\.\d{3}-[\dkK]\b|\b\d{7,8}-[\dkK]\b")),
    ("JWT", re.compile(r"\beyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}")),
    ("Token de GitHub", re.compile(r"\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b")),
    ("Clave de Azure o API Management", re.compile(r"(AccountKey=|SharedAccessKey=|Ocp-Apim-Subscription-Key[\"']?\s*[:=]\s*[\"']?)[A-Za-z0-9+/=]{20,}", re.I)),
    ("Contraseña escrita", re.compile(r"(password|passwd|contrase(ñ|n)a|clave)[\"']?\s*[:=]\s*[\"'][^\"'\s\[\]]{4,}[\"']", re.I)),
    ("Clave privada", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")),
]
VALORES_DE_EJEMPLO = re.compile(r"\[(REDACTADO|CLAVE DE PRUEBA)\]|\*{3,}|x{4,}|<[^>]+>|\.\.\.|…", re.I)


def raiz() -> Path:
    salida = subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True,
                            cwd=Path(__file__).resolve().parent)
    if salida.returncode != 0:
        sys.exit("No se encontró el repositorio git.")
    return Path(salida.stdout.strip())


def archivos(base: Path, solo_staged: bool) -> list:
    if solo_staged:
        cmd = [["git", "diff", "--cached", "--name-only", "--diff-filter=ACMR"]]
    else:
        cmd = [["git", "ls-files"], ["git", "ls-files", "--others", "--exclude-standard"]]
    nombres = set()
    for c in cmd:
        nombres |= set(subprocess.run(c, capture_output=True, text=True, cwd=base, encoding="utf-8").stdout.splitlines())
    return sorted(n for n in nombres if Path(n).suffix.lower() in TEXTO and not any(o in n for o in OMITIR)
                  and (base / n).is_file())


def tapar(valor: str) -> str:
    return valor[:3] + "…" + valor[-2:] if len(valor) > 8 else "…"


def revisar(texto: str) -> list:
    hallados = []
    for n, linea in enumerate(texto.splitlines(), 1):
        if "revisar-secretos: permitido" in linea:
            continue
        for nombre, patron in PATRONES:
            for m in patron.finditer(linea):
                valor = m.group(0)
                if nombre == "Correo de una persona" and CORREOS_PERMITIDOS.search(valor):
                    continue
                if nombre == "Contraseña escrita" and VALORES_DE_EJEMPLO.search(valor):
                    continue
                hallados.append((n, nombre, tapar(valor)))
    return hallados


def main() -> int:
    base = raiz()
    lista = archivos(base, "--staged" in sys.argv)
    total = 0
    for nombre in lista:
        try:
            texto = (base / nombre).read_text(encoding="utf-8-sig")
        except (UnicodeDecodeError, OSError):
            continue
        for n, tipo, valor in revisar(texto):
            total += 1
            print(f"{nombre}:{n}: {tipo} ({valor})")
    if total:
        print(f"\n{total} posibles secretos o datos personales en {len(lista)} archivos revisados. "
              "Reemplázalos por [REDACTADO] o [CLAVE DE PRUEBA] antes de subir.")
        return 1
    print(f"Sin secretos ni datos personales en {len(lista)} archivos revisados.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
