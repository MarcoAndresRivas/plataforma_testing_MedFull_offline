import { test, expect, evidencia, preparar, ESTADO, PACIENTE } from '../fixtures';

test('CP-018 [OFF-HAL-012] Una atención sin SAP se puede cerrar', async ({ lab }, info) => {
  await preparar('ingresar y dejar una atención «Guardada»', async () => {
    await lab.ingresar('medico');
    const a = await lab.eventoComun();
    await lab.completarYGuardar();
    expect((await lab.atencion(a.Id)).MedicalCareStatusId).toBe(ESTADO.guardada);
    await lab.abrirFicha(a.Id);
  });
  const boton = lab.pie().filter({ hasText: /Descargar documentos/i });
  await evidencia(lab, info, 'HAL-012', 'pie_de_la_ficha');
  await expect(boton, '«Descargar documentos» está deshabilitado: la atención no puede avanzar').toBeEnabled({ timeout: 5000 });
});

test('CP-019 [OFF-HAL-014] En SPA la ficha tiene botón para guardar', async ({ lab }, info) => {
  await preparar('ingresar y crear una atención en SPA', async () => {
    await lab.ingresar('medico', 'SPA');
    const a = await lab.eventoComun();
    await lab.abrirFicha(a.Id);
  });
  await evidencia(lab, info, 'HAL-014', 'ficha_spa');
  await expect(lab.pie().first(), 'La ficha no muestra ningún botón para guardar o cerrar').toBeVisible({ timeout: 8000 });
});

test('CP-015 [OFF-HAL-015] Se crea una prestación de Hipobaria', async ({ lab }, info) => {
  await preparar('completar el formulario de Hipobaria', async () => {
    await lab.ingresar('medico');
    await lab.nuevaAtencion('Prestación', PACIENTE.dos, {
      antes: (d) => lab.elegir(d, 'Tipo de prestación', /Hipobaria/),
      valores: { 'Presi.n Arterial': '120/80', 'Saturaci.n': '95', 'Frecuencia Card': '70', Lake: '2' },
    });
  });
  const a = await lab.confirmar();
  await evidencia(lab, info, 'HAL-015', 'tras_finalizar');
  expect(a, 'La app no creó la prestación').toBeTruthy();
  expect(String(a!.GeneralAdmission.HypobaricEntranceOxygenSaturation), 'Saturación guardada').toBe('95');
});

test('CP-012 [OFF-HAL-016] Se crea un accidente con medio de prueba', async ({ lab }, info) => {
  await preparar('completar un accidente de trabajo con medio de prueba', async () => {
    await lab.ingresar('medico');
    await lab.eventoLaboral('Trabajo', { medioPrueba: true });
  });
  const a = await lab.confirmar();
  await evidencia(lab, info, 'HAL-016', 'tras_comenzar');
  expect(a, 'La app no creó el accidente').toBeTruthy();
  expect(a!.GeneralAdmission.AccidentEvidences.length, 'Medios de prueba guardados').toBe(1);
});

test('CP-012 [OFF-HAL-017] Se crea un evento laboral con fecha de ingreso al trabajo', async ({ lab }, info) => {
  await preparar('completar una enfermedad profesional con fecha de ingreso', async () => {
    await lab.ingresar('medico');
    await lab.eventoLaboral('Enfermedad', { fechaIngreso: true });
  });
  const a = await lab.confirmar();
  await evidencia(lab, info, 'HAL-017', 'tras_comenzar');
  expect(a, 'La app no creó el evento laboral').toBeTruthy();
  expect(new Date(a!.GeneralAdmission.JobStartDate).toISOString().slice(0, 10), 'Fecha de ingreso guardada').toBe('2020-03-02');
});

test('CP-021 [OFF-HAL-023] El módulo de Torre de Control conserva lo guardado', async ({ lab }, info) => {
  const TEXTO = 'PRUEBA QA torre';
  const modulo = () => lab.w.locator('.card-attention').last();
  let id = '';
  await preparar('tener una atención «Guardada» y entrar como Torre de Control', async () => {
    await lab.ingresar('medico');
    id = (await lab.eventoComun()).Id;
    await lab.completarYGuardar();
    await lab.ingresar('torre10');
    await lab.abrirFicha(id);
    await modulo().scrollIntoViewIfNeeded();
    await lab.llenar(modulo(), { evoluti: TEXTO });
    await expect(modulo().locator('textarea').first()).toHaveValue(TEXTO);
  });
  await modulo().getByRole('button', { name: 'Guardar' }).click();
  await lab.pausa(2000);
  await lab.abrirFicha(id);
  await evidencia(lab, info, 'HAL-023', 'al_reabrir', modulo());
  await expect(modulo().locator('textarea').first(), 'La evolución escrita por la torre se perdió').toHaveValue(TEXTO, { timeout: 5000 });
});
