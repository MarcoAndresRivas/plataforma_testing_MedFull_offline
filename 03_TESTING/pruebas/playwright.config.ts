import { defineConfig } from '@playwright/test';

/**
 * Suite de MedFull Offline (Electron). Las pruebas abren las copias preparadas en LAB_DIR (preparar_app.mjs).
 * ITERACION define el prefijo de las evidencias: EV-IT01-…
 */
export default defineConfig({
  testDir: './modulos',
  globalSetup: './preparar_suite.ts',
  // Etapa 2 (subidas al servidor): solo con SINCRONIZACION=1.
  grepInvert: process.env.SINCRONIZACION === '1' ? undefined : /@sincronizacion/,
  timeout: 300_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'reporte', open: 'never' }],
    ['json', { outputFile: 'resultados/resultados.json' }],
  ],
  outputDir: 'resultados/artefactos',
});
