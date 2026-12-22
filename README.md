# Plataforma de Testing — MedFull Offline

Panel y registro del testing de **medfull-esachs-offline**, la app de escritorio (Electron, Vue 3 y base local SQLite cifrada). Tiene la misma estructura que la plataforma online (`MEDFULL\plataforma_testing_MedFull.v3`), con datos propios.

**Abrir el panel:** doble clic en `index.html`.

## Estado
**Panel en línea:** https://marcoandresrivas.github.io/plataforma_testing_MedFull_offline/ (GitHub Pages; se actualiza al subir cambios a `main`).

`IT-01` (22/12/2026): 50 casos: 10 pasan, 3 con observaciones, 29 fallan, 2 parciales, 1 bloqueado y 5 sin ejecutar. 45 hallazgos: 1 bloqueante, 15 críticos, 26 normales y 3 menores. Lo más grave: al descargar, la app puede borrar lo escrito en el equipo. Solo en SAP se pudo cerrar una atención clínica. Falta probar Windows y los servidores reales. Informe: `03_TESTING/iteraciones/IT-01_2026-12-22_prueba_completa_simulada.md`.

## Identificadores
| Qué | Formato |
|---|---|
| Hallazgos | `OFF-HAL-001` (los `HAL-xxx` son de la online) |
| Casos e iteraciones | `CP-001`, `IT-01` (numeración propia de esta plataforma) |
| Evidencias | `EV-IT01-<MODULO u OFF-HAL-001>-01_descripcion.png` |

Si un problema también ocurre en la online, se registra en ambas y se cita el otro ID en la descripción.

## Flujo de cada iteración
En **PowerShell**, en la carpeta `plataforma_testing_offline`, salvo que se indique otra:

1. Correr la suite (en `03_TESTING\pruebas`): `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Iteracion IT-01`. Requisitos en `03_TESTING\pruebas\LEEME.md`.
2. Registrar en `03_TESTING\datos` (a mano o con `registrador.html`) y escribir el informe en `03_TESTING\iteraciones`.
3. `python herramientas/resumir_pruebas.py --iteracion IT-01 03_TESTING/pruebas/resultados/resultados.json`
4. `python herramientas/actualizar_panel.py --revisar` y luego `python herramientas/actualizar_panel.py`
5. `python herramientas/generar_para_desarrollo.py`
6. `python herramientas/revisar_secretos.py` antes de cada commit (requiere que la carpeta sea un repositorio git).

Reglas del panel en `PLATAFORMA.md`; datos sensibles en `SECURITY.md`.
