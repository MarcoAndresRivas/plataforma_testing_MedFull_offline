import { test, expect, evidencia, preparar } from '../fixtures';

// Etapa 2: requieren las subidas al servidor, apagadas a propósito mientras no haya ambiente de desarrollo.
// Se corren con -Sincronizacion (SINCRONIZACION=1).
const MOTIVO = 'PRUEBA QA motivo escrito en el equipo';

test('CP-031 [OFF-HAL-006] Lo creado sin conexión sube al reconectar', { tag: '@sincronizacion' }, async ({ lab }, info) => {
  await preparar('crear una atención sin conexión', async () => {
    await lab.ingresar('medico');
    await lab.conexion(false);
    await lab.eventoComun();
    await lab.conexion(true);
  });
  await expect.poll(() => lab.enServidor('atenciones').length, { message: 'En 90 segundos con conexión, la atención no llegó al servidor', timeout: 90_000, intervals: [3000] }).toBe(1);
  await evidencia(lab, info, 'HAL-006', 'tras_reconectar');
});

test.describe('Con las subidas encendidas', { tag: '@sincronizacion' }, () => {
  test.use({ variante: 'con_subidas' });

  test('CP-032 [OFF-HAL-019] Lo completado después de la primera subida llega al servidor', async ({ lab }, info) => {
    await preparar('crear una atención, esperar que suba y completarla', async () => {
      await lab.ingresar('medico');
      const a = await lab.eventoComun();
      await expect.poll(() => lab.enServidor('atenciones').length, { message: 'La atención no subió', timeout: 90_000, intervals: [2000] }).toBe(1);
      await lab.pausa(2000);
      await lab.abrirFicha(a.Id);
      await lab.completarYGuardar(MOTIVO);
      expect((await lab.atencion(a.Id)).Reason).toBe(MOTIVO);
    });
    await evidencia(lab, info, 'HAL-019', 'completada_en_el_equipo');
    // Se acepta cualquier forma de subir el cambio (otro envío a la misma ruta o a una nueva).
    const llego = () => lab.enServidor('atenciones').some((x) => x.Reason === MOTIVO) || lab.recibido().some((x) => x.metodo !== 'GET' && JSON.stringify(x).includes(MOTIVO));
    await expect.poll(llego, { message: 'En 60 segundos, el servidor no recibió lo que se completó en el equipo', timeout: 60_000, intervals: [3000] }).toBe(true);
  });

  test('CP-043 [OFF-HAL-039] Sube una atención creada por paramédico', async ({ lab }, info) => {
    await preparar('crear una atención sin médico asignado y esperar que suba su admisión', async () => {
      await lab.ingresar('paramedico');
      const a = await lab.eventoComun();
      expect(a.MedicalUserId ?? null, 'Sin médico asignado').toBeNull();
      await expect.poll(() => lab.enServidor('admisiones').length, { message: 'La admisión no subió', timeout: 90_000, intervals: [2000] }).toBe(1);
    });
    await evidencia(lab, info, 'HAL-039', 'atencion_de_paramedico');
    await expect.poll(() => lab.enServidor('atenciones').length, { message: 'La admisión subió, pero la atención no llegó en 60 segundos', timeout: 60_000, intervals: [3000] }).toBe(1);
  });

  test('CP-039 [OFF-HAL-043] Un archivo adjunto llega al servidor', async ({ lab }, info) => {
    await preparar('adjuntar un archivo a una atención ya sincronizada', async () => {
      await lab.ingresar('medico');
      const a = await lab.eventoComun();
      await expect.poll(async () => (await lab.atencion(a.Id)).MedicalCareId, { message: 'La atención no subió', timeout: 90_000, intervals: [2000] }).toBeTruthy();
      await lab.forzarDocumentos(a.Id);
      await lab.adjuntos().first().setInputFiles(lab.archivoDePrueba());
      await expect(lab.w.locator('.el-upload-list').getByText('documento_prueba.pdf').first()).toBeVisible();
    });
    await evidencia(lab, info, 'HAL-043', 'archivo_adjunto', lab.w.getByText('Documentación').last());
    await expect.poll(() => lab.enServidor('archivos').length, { message: 'En 60 segundos, el archivo no llegó al servidor', timeout: 60_000, intervals: [3000] }).toBe(1);
  });
});
