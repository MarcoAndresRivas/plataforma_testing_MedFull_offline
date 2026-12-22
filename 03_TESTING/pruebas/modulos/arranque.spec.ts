import { test, expect, evidencia } from '../fixtures';

test.describe('Arranque', () => {
  test('La app abre y muestra el login', async ({ lab }, info) => {
    await expect(lab.w).toHaveTitle(/Medfull/i);
    await lab.irAlLogin();
    await expect(lab.w.locator('input[name="password"]')).toBeVisible();
    await evidencia(lab, info, 'ARRANQUE', 'login');
  });
});

test.describe('Arranque sin internet', () => {
  test.use({ sinInternet: true });
  test('CP-001 La app abre sin salida a internet', async ({ lab }, info) => {
    await expect(lab.w.locator('input[name="email"]')).toBeVisible({ timeout: 180_000 });
    await evidencia(lab, info, 'ARRANQUE', 'login_sin_internet');
  });
});
