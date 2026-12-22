/**
 * Utilidades de la suite de MedFull Offline.
 *
 * - `app`, `ventana` → abre la app de escritorio desde la copia de trabajo (APP_DIR) y la cierra al terminar.
 * - `sinRed`         → con test.use({ sinRed: true }) la app arranca sin salida a internet.
 * - `red`            → peticiones cortadas y errores de consola, adjuntos al reporte (red.json).
 * - `evidencia()`    → captura para el reporte y, con ITERACION definida, para 03_TESTING/evidencias.
 *
 * Salvaguarda: la configuración recibida apunta a servidores prod. Se corta toda petición POST, PUT, PATCH o DELETE
 * de la app (interfaz y proceso principal) salvo la autenticación, y la prueba falla si hubo alguna.
 */
import { test as base, expect, _electron, type ElectronApplication, type Locator, type Page, type TestInfo } from '@playwright/test';
import { existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

export { expect };

const CARPETA_EVIDENCIAS = path.join(__dirname, '..', 'evidencias');
export type Red = { cortadas: string[]; erroresConsola: string[] };

function carpetaApp(): string {
  const dir = path.resolve(process.env.APP_DIR ?? 'C:\\dev\\medfull-offline');
  if (/[\\/](OneDrive|01_APP)([\\/]|$)/i.test(dir))
    throw new Error(`APP_DIR apunta al original o a OneDrive (${dir}). Usa una copia de trabajo, por ejemplo C:\\dev\\medfull-offline.`);
  if (!existsSync(path.join(dir, 'out', 'main', 'index.js')))
    throw new Error(`No hay una app compilada en ${dir}. Revisa los pasos de LEEME.md.`);
  return dir;
}

type Fixtures = { sinRed: boolean; red: Red; app: ElectronApplication; ventana: Page };

export const test = base.extend<Fixtures>({
  sinRed: [false, { option: true }],
  red: async ({}, use, testInfo) => {
    const red: Red = { cortadas: [], erroresConsola: [] };
    await use(red);
    await testInfo.attach('red.json', { body: JSON.stringify(red, null, 2), contentType: 'application/json' });
    expect(red.cortadas, 'La app intentó escribir en los servidores (petición cortada)').toEqual([]);
  },
  app: async ({ sinRed, red }, use) => {
    const dir = carpetaApp();
    const executablePath = createRequire(path.join(dir, 'package.json'))('electron') as unknown as string;
    const app = await _electron.launch({
      executablePath,
      cwd: dir,
      // Sin red: proxy inexistente. Cubre la interfaz y net.fetch; el ping de la app usa el del sistema y no pasa por aquí.
      args: [...(process.env.SIMULADOR === '1' ? ['--ignore-certificate-errors'] : []), ...(sinRed ? ['--proxy-server=http://127.0.0.1:9'] : []), dir],
    });
    try {
      await app.evaluate(async ({ app: electron, session }) => {
        await electron.whenReady();
        const g = globalThis as unknown as { __cortadas: string[] };
        g.__cortadas = [];
        session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (d: { url: string; method: string }, responder: (r: { cancel: boolean }) => void) => {
          const u = new URL(d.url);
          // El simulador local (127.0.0.1) puede recibir escrituras; cualquier otro servidor, no.
          const escribe = u.hostname !== '127.0.0.1' && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(d.method) && !u.pathname.includes('/connect/');
          if (escribe) g.__cortadas.push(`${d.method} ${u.host}${u.pathname.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, '{id}')}`);
          responder({ cancel: escribe });
        });
      });
      await use(app);
      red.cortadas = await app.evaluate(() => (globalThis as unknown as { __cortadas: string[] }).__cortadas).catch(() => red.cortadas);
    } finally {
      await app.close();
    }
  },
  ventana: async ({ app, red }, use) => {
    // La app abre también las herramientas de desarrollador, que cuentan como ventana: se busca la de MedFull.
    const esApp = (v: Page) => !v.url().startsWith('devtools://');
    await expect.poll(() => app.windows().some(esApp), { message: 'No se abrió la ventana de MedFull' }).toBe(true);
    const ventana = app.windows().find(esApp)!;
    ventana.on('console', (m) => { if (m.type() === 'error') red.erroresConsola.push(m.text()); });
    await ventana.waitForLoadState('domcontentloaded');
    await use(ventana);
  },
});

/** Espera el login. La app lo muestra recién cuando la base local está lista: el primer arranque la crea y puede tardar. */
export const esperarLogin = (ventana: Page) =>
  expect(ventana.locator('input[name="email"]')).toBeVisible({ timeout: 120_000 });

/** Cuenta inventada del simulador (simulador/servidor.mjs). No existe en ningún servidor real. */
export const CUENTA_SIMULADA = { usuario: 'medico.simulado@ejemplo.com', clave: 'solo-simulador' }; // revisar-secretos: permitido

/** Deja la app en el login, cerrando la sesión si la base local conserva una. */
export async function irAlLogin(ventana: Page) {
  const correo = ventana.locator('input[name="email"]');
  const menu = ventana.locator('.el-menu-item');
  const selector = ventana.getByText('Seleccionar Policlínico');
  await expect(correo.or(menu.first()).or(selector).first()).toBeVisible({ timeout: 120_000 });
  await ventana.waitForTimeout(2000);
  if (await selector.first().isVisible() && !(await menu.count())) await elegirPoliclinico(ventana);
  if (await menu.count()) await menu.last().click();
  await expect(correo).toBeEnabled({ timeout: 40_000 });
}

export async function ingresar(ventana: Page, clave: string) {
  await ventana.locator('input[name="email"]').fill(CUENTA_SIMULADA.usuario);
  await ventana.locator('input[name="password"]').fill(clave);
  await ventana.getByRole('button', { name: 'Iniciar sesión' }).click();
}

export async function elegirPoliclinico(ventana: Page) {
  await ventana.locator('.el-select').first().click();
  await ventana.locator('.el-select-dropdown__item:visible').first().click();
  await ventana.getByRole('button', { name: 'Continuar' }).click();
  await expect(ventana.getByRole('button', { name: 'Nueva atención' })).toBeVisible();
}

const contadores = new Map<string, number>();

/** Captura de evidencia. Siempre tapa los campos del login; `tapar` agrega otros datos personales de la pantalla. */
export async function evidencia(ventana: Page, testInfo: TestInfo, modulo: string, descripcion: string, tapar: Locator[] = []) {
  const it = process.env.ITERACION?.replace(/^IT-?/i, 'IT');
  const n = (contadores.get(modulo) ?? 0) + 1;
  contadores.set(modulo, n);
  const nombre = `EV-${it ?? 'SIN-IT'}-${modulo.toUpperCase()}-${String(n).padStart(2, '0')}_${descripcion}.png`;
  const destino = it ? path.join(CARPETA_EVIDENCIAS, nombre) : undefined;
  if (destino) mkdirSync(CARPETA_EVIDENCIAS, { recursive: true });
  const body = await ventana.screenshot({
    path: destino,
    mask: [ventana.locator('input[name="email"], input[name="password"]'), ...tapar],
    maskColor: '#282828',
  });
  await testInfo.attach(nombre, { body, contentType: 'image/png' });
}
