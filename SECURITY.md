# Seguridad del repositorio de testing

Este repositorio es **público**, porque el panel se publica con GitHub Pages: todo lo que se sube lo puede ver cualquiera. Guarda la evidencia del testing de MedFull Offline (app de escritorio medfull-esachs-offline). Sigue la sección 5 de la [Guía de seguridad para desarrollo y revisión](04_PARA_DESARROLLO/GUIA_SEGURIDAD_DESARROLLO.md) y la Ley 21.719 (Chile).

## Qué se sube

- Rutas, estados HTTP, nombres de encabezados y sus valores públicos, identificadores de correlación y el efecto observado.
- Para una cookie: solo su nombre y sus atributos (`Secure`, `HttpOnly`, `SameSite`…).
- Para la sesión: solo los nombres de los campos y la vida de los tokens.
- Capturas con los datos personales tapados (la suite tapa los campos del login; el resto se indica en cada prueba).

## Qué nunca se sube

- Contraseñas, códigos de verificación, tokens (access, refresh, JWT), valores de cookies, claves de API o de Azure.
- RUT, nombres, correos, teléfonos o fechas de nacimiento de personas reales. Se reemplazan por `[REDACTADO]` o `[CLAVE DE PRUEBA]`.
- La sesión guardada de la suite (`03_TESTING/pruebas/.auth/`), los resultados y reportes de Playwright, ni los paquetes de entrega: están en `.gitignore`.

- El código de la app (`01_APP`), sus archivos `.env*` ni sus bases `*.db`: quedan fuera de esta carpeta a propósito.

## Cómo se controla

| Control | Dónde |
|---|---|
| Revisión de texto (correos, RUT, JWT, tokens de GitHub o Azure, contraseñas escritas, claves privadas) | `herramientas/revisar_secretos.py` |
| Revisión automática en cada commit | `.githooks/pre-commit` (se activa una vez por clon con `git config core.hooksPath .githooks`) |
| Pruebas de solo lectura | `03_TESTING/pruebas/fixtures.ts`: las escrituras a los servidores se cortan y la prueba falla |
| Capturas | Se revisan a mano antes de subirlas: la revisión automática no lee imágenes |

Una línea que de verdad debe quedar así se marca con el comentario `revisar-secretos: permitido`.

## Si se sube un secreto por error

1. Revocar o cambiar el secreto de inmediato (contraseña de la cuenta de prueba, token de GitHub…): borrarlo del repositorio no basta, queda en el historial.
2. Reemplazarlo por `[REDACTADO]` en un commit nuevo.
3. Avisar al responsable del repositorio para decidir si hay que reescribir el historial.

## Alcance de las pruebas de seguridad

La revisión de controles no autoriza por sí sola escrituras en el backend, envíos de correo a usuarios reales, el uso de tokens de un rol contra otro ni cambios de infraestructura. Esos controles quedan como «Pendiente de verificación» en `03_TESTING/datos/controles.csv`, con lo que hace falta para cerrarlos.
