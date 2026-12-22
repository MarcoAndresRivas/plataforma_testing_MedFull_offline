import { test, expect, irAlLogin, esperarLogin, evidencia } from '../fixtures';

// Base de la suite. Al definir los casos de IT-01 se agrega su CP-xxx al título, y [OFF-HAL-xxx] si comprueba un hallazgo.
test.describe('Arranque', () => {
  test('La app abre y muestra el login', async ({ ventana }, testInfo) => {
    await expect(ventana).toHaveTitle(/Medfull/i);
    if (process.env.SIMULADOR === '1') await irAlLogin(ventana); // la base puede conservar la sesión
    await esperarLogin(ventana);
    await expect(ventana.locator('input[name="password"]')).toBeVisible();
    await evidencia(ventana, testInfo, 'arranque', 'login');
  });
});

test.describe('Arranque sin internet', () => {
  test.use({ sinRed: true });
  test('CP-001 La app abre sin salida a internet', async ({ ventana }, testInfo) => {
    await esperarLogin(ventana);
    await evidencia(ventana, testInfo, 'arranque', 'login_sin_red');
  });
});
