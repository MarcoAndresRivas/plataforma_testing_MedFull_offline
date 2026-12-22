import { defineConfig } from '@playwright/test';

/**
 * Suite de MedFull Offline (Electron). Las pruebas abren la app de la copia de trabajo indicada en APP_DIR.
 * ITERACION define el prefijo de las evidencias: EV-IT01-…
 */
export default defineConfig({
  testDir: './modulos',
  timeout: 150_000,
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
