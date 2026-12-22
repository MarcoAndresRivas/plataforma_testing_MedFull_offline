# Pruebas automáticas — MedFull Offline

Los scripts de la online abren una página web y no sirven aquí: esta es una app de escritorio. La suite usa Playwright para abrir la app Electron, con el mismo propósito que en la online: comprobar la pantalla real, guardar evidencias y servir de regresión. Una prueba `[OFF-HAL-xxx]` falla mientras el hallazgo siga abierto.

## Estado
4 pruebas. El 22/12/2026, en un Linux aislado y contra el simulador: 3 pasan y 1 falla, la que comprueba el aviso de clave incorrecta (defecto observado). **Falta ejecutarlas en Windows.** Ambiente y cuenta inventada: `simulador/LEEME.md`.

## Requisitos
1. Una **copia de trabajo** de la app fuera de OneDrive, por ejemplo `C:\dev\medfull-offline`. No se usa `01_APP`, porque la app escribe ahí su base de datos.
2. En esa copia, las dependencias para Windows (el `node_modules` recibido es de macOS) y la app compilada, según el README del proyecto: Node 22.19.0, Python 3 y Visual Studio Build Tools.
3. En **PowerShell**, en `plataforma_testing_offline\03_TESTING\pruebas`, una sola vez: `npm run instalar`

## Ejecutar
En **PowerShell**, en `plataforma_testing_offline\03_TESTING\pruebas`:

```powershell
powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Iteracion IT-01
```

Opciones: `-App "D:\otra\copia"` y `-Solo "OFF-HAL-001"`.

## Límites
- **Escrituras:** la configuración recibida apunta a servidores `prod`. La suite corta las escrituras y falla si hubo alguna. La protección se activa justo después de abrir la app y **solo existe dentro de la suite**: al usar la app a mano no hay protección.
- **Sin internet:** `sinRed` corta las peticiones de la app, pero el indicador Online/Offline usa el ping de Windows. Para probar ese indicador hay que desconectar el equipo.
- **Versión de Playwright:** fijada en 1.56.1. Las más nuevas fallan con Electron 25, el que usa la app: la 1.66 no lo controla y la 1.60 no tapa datos en las capturas. No actualizarla sin probar.
