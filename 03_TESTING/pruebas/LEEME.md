# Pruebas automáticas — MedFull Offline

Abren la app de escritorio, la usan como lo haría una persona y revisan la base del equipo, la del servidor local y los PDF. Una prueba `[OFF-HAL-xxx]` **falla mientras el defecto siga** y **pasa cuando está corregido**.

## Cuando llega una versión nueva
En **PowerShell**, en `plataforma_testing_offline\03_TESTING\pruebas`:

```powershell
powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Origen "C:\ruta\medfull-esachs-offline" -Iteracion IT-02
```

Prepara una copia que solo habla con el servidor local, la compila y corre las pruebas. No modifica la carpeta de origen. La suite tarda unos 25 minutos, más la preparación.

Después, en la carpeta `plataforma_testing_offline`, para que el resultado aparezca en la ficha de cada hallazgo:

```powershell
python herramientas/resumir_pruebas.py --iteracion IT-02 03_TESTING/pruebas/resultados/resultados.json
python herramientas/actualizar_panel.py
```

Para repetir una sola: `-Solo "OFF-HAL-016"`, sin `-Origen`.

## Requisitos
- Node 22.13 o superior, y Python 3 con Visual Studio Build Tools (los necesita la app para compilar su base de datos).
- .NET 6. Sin él, las pruebas de PDF se omiten.

## Etapas
| Etapa | Qué revisa | Cómo se corre |
|---|---|---|
| 1 | Todo lo que se corrige ahora: 16 pruebas, 13 ligadas a hallazgos | Por defecto |
| 2 | Subidas al servidor: OFF-HAL-006, 019, 039 y 043 | Agregar `-Sincronizacion` |

La etapa 2 espera a que exista un ambiente de desarrollo. La descarga (OFF-HAL-038) está en la etapa 1 porque funciona aunque las subidas estén apagadas.

## Cómo leer un resultado
- **Falla** con un mensaje normal: el defecto sigue.
- **Falla** con «PREPARACIÓN»: no se llegó a comprobar, porque cambió una pantalla o falló un paso previo. No es un defecto; hay que mirar la captura y ajustar la prueba.
- **Pasa**: lo que revisa esa prueba está corregido. Conviene mirarlo a mano antes de cerrar el hallazgo.

## Cómo se validaron
El 22/12/2026, en Linux:
- Versión recibida (`dbea6d7`): las 17 ligadas a hallazgos fallan, cada una por su motivo; las otras 3 pasan.
- Copia corregida para la prueba: las 16 de hallazgos graves pasan.

**Falta correrlas en Windows.**

## Límites
- OFF-HAL-012 comprueba que el botón se habilite, no el cierre completo.
- Para llegar a documentos y PDF se cambia el estado de la atención en la base, mientras exista OFF-HAL-012.
- El servidor local no reproduce las reglas del real (`simulador/LEEME.md`).
- La app se abre solo si todas sus direcciones apuntan a este equipo.
- Playwright está fijado en 1.56.1: las versiones más nuevas fallan con Electron 25.
