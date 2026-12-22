import { test, expect, evidencia, preparar, ESTADO } from '../fixtures';

const MOTIVO = 'PRUEBA QA motivo escrito en el equipo';

// La descarga está activa aunque las subidas estén apagadas: por eso estas pruebas son de la etapa 1.
test('CP-042 [OFF-HAL-038] Al descargar no se pierde lo escrito en el equipo', async ({ lab }, info) => {
  let id = '';
  await preparar('descargar una atención del servidor y completarla', async () => {
    lab.sembrarAtencion({ Reason: null, AttentionType: null, Allergies: null });
    await lab.ingresar('medico');
    await expect.poll(async () => (await lab.atenciones()).length, { message: 'La atención no se descargó', timeout: 60_000 }).toBe(1);
    await lab.pausa(3000);
    id = (await lab.atenciones())[0].Id;
    await lab.abrirFicha(id);
    await lab.completarYGuardar(MOTIVO);
    const a = await lab.atencion(id);
    expect([a.MedicalCareStatusId, a.Reason]).toEqual([ESTADO.guardada, MOTIVO]);
  });
  await preparar('reiniciar la app y esperar una nueva descarga', async () => {
    const descargas = () => lab.recibido().filter((x) => /MedicalCares\/ByEsachs/.test(x.ruta)).length, antes = descargas();
    await lab.reiniciar();
    await expect.poll(descargas, { timeout: 90_000 }).toBeGreaterThan(antes);
    await lab.pausa(6000);
    await lab.abrirFicha(id);
  });
  await evidencia(lab, info, 'HAL-038', 'despues_de_reiniciar');
  const a = await lab.atencion(id);
  expect({ estado: a.MedicalCareStatusId, motivo: a.Reason }, 'La descarga reemplazó lo escrito en el equipo').toEqual({ estado: ESTADO.guardada, motivo: MOTIVO });
});
