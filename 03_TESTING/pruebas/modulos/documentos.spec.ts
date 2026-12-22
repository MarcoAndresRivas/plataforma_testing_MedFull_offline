import { test, expect, evidencia, preparar, infoLab, textoPdf, PACIENTE } from '../fixtures';

const RIAC = 'Descargar Registro Integrado';

test('CP-022 [OFF-HAL-018] En un evento laboral se pueden enviar los documentos', async ({ lab }, info) => {
  await preparar('crear un accidente de trabajo y dejarlo esperando documentos', async () => {
    await lab.ingresar('medico');
    await lab.eventoLaboral('Trabajo');
    const a = await lab.confirmar();
    expect(a, 'Accidente creado').toBeTruthy();
    await lab.forzarDocumentos(a!.Id);
    await expect(lab.adjuntos()).toHaveCount(2);
  });
  for (let i = 0; i < 2; i++) { await lab.adjuntos().nth(i).setInputFiles(lab.archivoDePrueba()); await lab.pausa(800); }
  const enviar = lab.pie().filter({ hasText: /Enviar Documentos/i });
  await evidencia(lab, info, 'HAL-018', 'todo_adjunto', lab.w.getByText('Documentación').last());
  await expect(enviar, 'Con RIAC y DIAT adjuntos, «Enviar Documentos» sigue deshabilitado').toBeEnabled({ timeout: 5000 });
});

test('CP-022 [OFF-HAL-021] Un archivo adjunto no aparece en la ficha de otro paciente', async ({ lab }, info) => {
  let otra = '';
  await preparar('tener dos pacientes esperando documentos y adjuntar un archivo al primero', async () => {
    await lab.ingresar('medico');
    const a = await lab.eventoComun(PACIENTE.tres), b = await lab.eventoComun(PACIENTE.dos);
    otra = b.Id;
    await lab.forzarDocumentos(b.Id);
    await lab.forzarDocumentos(a.Id);
    await lab.adjuntos().first().setInputFiles(lab.archivoDePrueba());
    await expect(lab.w.locator('.el-upload-list').getByText('documento_prueba.pdf').first()).toBeVisible();
  });
  await lab.abrirFicha(otra);
  await evidencia(lab, info, 'HAL-021', 'ficha_del_otro_paciente', lab.w.getByText('Documentación').last());
  await expect(lab.adjuntos().first(), 'La ficha muestra el módulo de documentos').toBeAttached();
  await expect(lab.w.locator('.el-upload-list').getByText('documento_prueba.pdf'), 'El archivo de un paciente aparece en la ficha de otro').toHaveCount(0, { timeout: 5000 });
});

test.describe('Informes PDF', () => {
  test.beforeEach(() => test.skip(!infoLab().pdf, 'Falta .NET 6: el generador de PDF no se compiló.'));

  test('CP-023 [OFF-HAL-026] El RIAC se genera en un evento laboral', async ({ lab }, info) => {
    await preparar('crear un accidente de trabajo y dejarlo esperando documentos', async () => {
      await lab.ingresar('medico');
      await lab.eventoLaboral('Trabajo');
      const a = await lab.confirmar();
      expect(a, 'Accidente creado').toBeTruthy();
      expect(a!.GeneralAdmission.EntranceTime && a!.GeneralAdmission.ExitTime, 'Horas de entrada y salida guardadas').toBeTruthy();
      await lab.forzarDocumentos(a!.Id);
      expect(await lab.descargar('Descargar Informe M'), 'El generador de PDF funciona').toBeTruthy();
    });
    const pdf = await lab.descargar(RIAC);
    await evidencia(lab, info, 'HAL-026', 'tras_descargar');
    expect(pdf, 'La app no generó el RIAC').toBeTruthy();
    await info.attach('RIAC.pdf', { path: pdf! });
  });

  test('CP-023 [OFF-HAL-027] El RIAC incluye los signos vitales guardados', async ({ lab }, info) => {
    let pdf: string | undefined;
    await preparar('guardar signos vitales y descargar el RIAC', async () => {
      await lab.ingresar('medico');
      const a = await lab.eventoComun();
      await lab.completarYGuardar();
      expect((await lab.atencion(a.Id)).MeasuringVitalSign.map((v: any) => v.Value)).toContain('120/80');
      await lab.forzarDocumentos(a.Id);
      pdf = await lab.descargar(RIAC);
      expect(pdf, 'RIAC generado').toBeTruthy();
      expect(textoPdf(pdf!), 'Se puede leer el texto del PDF').toContain('Paciente Dos');
    });
    await info.attach('RIAC.pdf', { path: pdf! });
    const texto = textoPdf(pdf!);
    expect(texto.includes('120/80') && texto.includes('36.5'), 'El RIAC no trae la presión 120/80 ni la temperatura 36.5 que están guardadas').toBe(true);
  });

  test('CP-023 [OFF-HAL-030] El texto clínico llega al PDF tal como se escribió', async ({ lab }, info) => {
    // Símbolos con significado para la consola de Linux y macOS ($HOME) y de Windows (%PATH%).
    const MOTIVO = 'Costo $HOME y %PATH% fin';
    let pdf: string | undefined;
    await preparar('guardar un motivo con símbolos y descargar el RIAC', async () => {
      await lab.ingresar('medico');
      const a = await lab.eventoComun();
      await lab.forzarDocumentos(a.Id, { Reason: MOTIVO });
      pdf = await lab.descargar(RIAC);
      expect(pdf, 'RIAC generado').toBeTruthy();
    });
    await info.attach('RIAC.pdf', { path: pdf! });
    const texto = textoPdf(pdf!), i = texto.indexOf('Costo');
    expect(i >= 0 ? texto.slice(i, i + MOTIVO.length) : '(el motivo no aparece)', 'Motivo impreso en el RIAC').toBe(MOTIVO);
  });
});
