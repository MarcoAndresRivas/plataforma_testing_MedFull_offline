import { test, expect, evidencia, preparar } from '../fixtures';

test('CP-002 Ingresa, elige policlínico y ve Atenciones', async ({ lab }, info) => {
  await lab.irAlLogin();
  await lab.credenciales('medico');
  await lab.policlinico('Sin SAP');
  await evidencia(lab, info, 'ACCESO', 'atenciones');
});

test('CP-003 [OFF-HAL-009] Con clave incorrecta avisa al usuario', async ({ lab }, info) => {
  await preparar('llegar al login', () => lab.irAlLogin());
  await lab.credenciales('medico', 'incorrecta');
  await lab.pausa(1500);
  await evidencia(lab, info, 'HAL-009', 'clave_incorrecta');
  await expect(lab.w.locator('.el-message, .el-notification, .el-alert, .el-form-item__error').first(), 'No aparece ningún mensaje de error').toBeVisible({ timeout: 5000 });
});
