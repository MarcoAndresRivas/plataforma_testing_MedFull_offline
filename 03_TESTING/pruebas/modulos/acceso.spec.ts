import { test, expect, CUENTA_SIMULADA, elegirPoliclinico, evidencia, ingresar, irAlLogin } from '../fixtures';

// Requiere la app compilada contra el simulador y SIMULADOR=1 (ver simulador/LEEME.md). Nunca usa cuentas reales.
test.describe('Acceso (simulador)', () => {
  test.skip(process.env.SIMULADOR !== '1', 'Requiere el simulador: ver simulador/LEEME.md');

  test('CP-003 [OFF-HAL-009] Con clave incorrecta avisa al usuario', async ({ ventana }, testInfo) => {
    await irAlLogin(ventana);
    await ingresar(ventana, 'incorrecta');
    await evidencia(ventana, testInfo, 'acceso', 'clave_incorrecta');
    await expect(ventana.locator('.el-message, .el-notification, .el-alert, .el-form-item__error').first(), 'No se muestra ningún mensaje').toBeVisible({ timeout: 5000 });
  });

  test('CP-002 Ingresa, elige policlínico y ve Atenciones', async ({ ventana }, testInfo) => {
    await irAlLogin(ventana);
    await ingresar(ventana, CUENTA_SIMULADA.clave);
    await expect(ventana.getByText('Seleccionar Policlínico').first()).toBeVisible();
    await elegirPoliclinico(ventana);
    await evidencia(ventana, testInfo, 'acceso', 'atenciones');
  });
});
