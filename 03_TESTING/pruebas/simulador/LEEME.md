# Ambiente simulado

Servidor local que reemplaza a identidad, admin y medfull con cuentas, policlínicos y pacientes **inventados**. Permite probar la app sin cuentas reales ni producción.

**Sirve para** probar pantallas, base local, trabajo sin conexión y qué envía la app. **No sirve para** validar reglas, permisos ni errores de los servidores reales.

## Cuentas y policlínicos
- Correo `<cuenta>.simulado@ejemplo.com`, clave `solo-simulador`. Cuentas: `medico`, `medico2`, `paramedico`, `enfermero`, `admin`, `torre10`, `torre11`.
- Policlínicos: Sin SAP, SAP, SPA y Sin Torre.
- Para simular un servidor con errores, crear un archivo vacío llamado `fallar` en esta carpeta; borrarlo para volver a la normalidad.

## Con base de datos
Para que el servidor guarde lo que recibe y lo devuelva al descargar, definir `BASE` con el archivo de la base. Requiere Node 22 o superior.

En PowerShell, en esta carpeta: `$env:BASE="servidor.db"; node servidor.mjs`

| Variable o archivo | Efecto |
|---|---|
| `NULOS=0` | Omite los campos vacíos en vez de enviarlos en null |
| `SIGNOS=1` | Incluye los signos vitales en la descarga |
| `LISTAS=1` | Incluye los medios de prueba en la descarga de admisiones |
| archivo `rechazar` con un texto | Responde 422 a los envíos que lo contengan |
| archivo `perder` con una ruta | Guarda y corta sin responder, una vez |

Es una suposición de cómo guarda un servidor; no reproduce las reglas del real.

## Preparación (en una copia de trabajo de la app, nunca en `01_APP`)
1. En el `.env` de la copia, todas las variables `*_URL` (menos `DATABASE_URL`) con `127.0.0.1:8443`; `MAIN_VITE_PING_URL=127.0.0.1`; claves inventadas. Borrar `.env.development` y las bases `*.db` de la copia.
2. Compilar: `npx electron-vite build --mode development`, en la carpeta de la copia.
3. Crear `cert.pem` y `key.pem` en esta carpeta (no se suben a git):
   `openssl req -x509 -newkey rsa:2048 -nodes -keyout key.pem -out cert.pem -days 365 -subj /CN=127.0.0.1 -addext subjectAltName=IP:127.0.0.1`

## Uso
- En esta carpeta: `node servidor.mjs`. Lo recibido queda en `recibido.jsonl`, sin el cuerpo del login.
- En otra terminal, en `03_TESTING/pruebas`, con las variables `SIMULADOR=1` y `APP_DIR` (la copia): `npx playwright test`

Probado el 22/12/2026 en Linux; falta probarlo en Windows.
