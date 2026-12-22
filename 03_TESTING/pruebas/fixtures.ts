/**
 * Utilidades de la suite de MedFull Offline.
 *
 * - `lab` → abre la app de una copia preparada (preparar_app.mjs), levanta el servidor local y ofrece las acciones
 *           comunes: ingresar, crear y completar atenciones, consultar la base del equipo y la del servidor.
 * - test.use({ variante: 'con_subidas' }) → usa la copia con las subidas encendidas. Por defecto, 'recibida'.
 * - `preparar(texto, acción)` → pasos previos a la comprobación. Si fallan, el resultado es «no se pudo comprobar»,
 *           no un defecto: el mensaje empieza con «PREPARACIÓN».
 *
 * Cada prueba parte de una base limpia y solo usa cuentas y pacientes inventados.
 * Salvaguarda: la app se abre solo si todas sus direcciones apuntan a este equipo (127.0.0.1).
 */
import { test as base, expect, _electron, type ElectronApplication, type Locator, type Page, type TestInfo } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { inflateSync } from 'node:zlib';

export { expect };

type Fila = Record<string, any>;
export type Variante = 'recibida' | 'con_subidas';
export type Rol = 'medico' | 'medico2' | 'paramedico' | 'enfermero' | 'admin' | 'torre10' | 'torre11';
type Valores = Record<string, string | null>;

export const LAB = path.resolve(process.env.LAB_DIR ?? 'C:\\dev\\medfull-lab');
const SIMULADOR = path.join(__dirname, 'simulador');
const TRABAJO = path.join(__dirname, 'resultados', 'trabajo');
const SIN_RED = path.join(TRABAJO, 'sin_red');
const CARPETA_EVIDENCIAS = path.join(__dirname, '..', 'evidencias');
const CLAVE = 'solo-simulador'; // revisar-secretos: permitido
export const PACIENTE = { uno: '1.000.001-7', dos: '1.000.002-5', tres: '1.000.003-3' }; // revisar-secretos: permitido
const ID = (serie: string, n: number) => `00000000-0000-4000-${serie}-${String(n).padStart(12, '0')}`;
export const ESTADO = { proceso: 3, cerrada: 4, esperandoDocumentos: 6, guardada: 8 };
const HOY = () => new Date().toLocaleDateString('sv');
const SIGNOS: Valores = { '^Hora \\(hr': '09:40', '^PA \\(': '120/80', '^FC \\(': '72', '^T. \\(': '36.5', '^FR \\(': '16', '^SATO2': '98', '^Peso \\(': '70', '^Estatura \\(': '170', '^Glasgow': '15', '^HGT': '95', '^EVA \\(': '3' };

export function infoLab(): { version: string; pdf: boolean; subidas: Record<string, string> } {
  const f = path.join(LAB, 'lab.json');
  if (!existsSync(f)) throw new Error(`No hay copias preparadas en ${LAB}. Corre antes preparar_app.mjs (ver LEEME.md).`);
  return JSON.parse(readFileSync(f, 'utf-8'));
}

/** Pasos previos a la comprobación. */
export async function preparar<T>(texto: string, accion: () => Promise<T>): Promise<T> {
  return base.step(`Preparación: ${texto}`, async () => {
    try { return await accion(); } catch (e) { throw new Error(`PREPARACIÓN: no se pudo ${texto}. ${(e as Error).message}`); }
  });
}

/** Texto de un PDF generado por la app (contenido comprimido con Flate; textos entre paréntesis). */
export function textoPdf(archivo: string): string {
  const b = readFileSync(archivo), s = b.toString('latin1');
  let texto = '';
  for (const m of s.matchAll(/stream\r?\n/g)) {
    const ini = m.index! + m[0].length, fin = s.indexOf('endstream', ini);
    let c: string;
    try { c = inflateSync(b.subarray(ini, fin)).toString('latin1'); } catch { continue; }
    if (!/\bBT\b/.test(c)) continue;
    for (const t of c.matchAll(/\(((?:\\.|[^\\()])*)\)/g)) texto += t[1].replace(/\\([()\\])/g, '$1') + ' ';
  }
  return texto.replace(/\s+/g, ' ');
}

export class Lab {
  app!: ElectronApplication;
  w!: Page;
  dialogo!: Locator;
  erroresConsola: string[] = [];
  private servidor?: ChildProcess;
  readonly dir: string;
  readonly baseServidor = path.join(TRABAJO, 'servidor.db');

  constructor(readonly variante: Variante, private readonly sinInternet = false) {
    this.dir = path.join(LAB, variante);
  }

  // ---------- Arranque ----------
  async iniciar(baseLimpia = true) {
    this.comprobarDirecciones();
    mkdirSync(TRABAJO, { recursive: true });
    for (const f of [SIN_RED, this.baseServidor, path.join(SIMULADOR, 'fallar'), path.join(SIMULADOR, 'rechazar'), path.join(SIMULADOR, 'perder')]) rmSync(f, { force: true });
    if (baseLimpia) this.restaurarBase();
    await this.abrirServidor();
    await this.abrirApp();
  }
  private comprobarDirecciones() {
    const env = readFileSync(path.join(this.dir, '.env'), 'utf-8');
    const ajenas = env.split('\n').filter((l) => /_URL=/.test(l) && !/DATABASE_URL|=127\.0\.0\.1(:\d+)?\s*$|=medfull\.invalid\s*$/.test(l));
    if (ajenas.length) throw new Error(`La copia ${this.dir} no apunta al simulador: ${ajenas.map((l) => l.split('=')[0]).join(', ')}.`);
  }
  private restaurarBase() {
    const limpia = path.join(LAB, `base_${this.variante}.db`), local = path.join(this.dir, 'medfull.db');
    for (const x of ['', '-wal', '-shm', '-journal']) rmSync(local + x, { force: true });
    if (existsSync(limpia)) copyFileSync(limpia, local);
  }
  private async abrirServidor() {
    this.servidor = spawn(process.execPath, ['servidor.mjs'], { cwd: SIMULADOR, env: { ...process.env, BASE: this.baseServidor }, stdio: ['ignore', 'pipe', 'pipe'] });
    await new Promise<void>((ok, mal) => {
      let error = '';
      this.servidor!.stderr!.on('data', (d) => { error += d; });
      this.servidor!.stdout!.on('data', (d) => { if (String(d).includes('Simulador en')) ok(); });
      this.servidor!.on('exit', () => mal(new Error(`El servidor local no pudo iniciar: ${error.slice(-400)}`)));
    });
  }
  async abrirApp() {
    const executablePath = createRequire(path.join(this.dir, 'package.json'))('electron') as unknown as string;
    this.app = await _electron.launch({
      executablePath, cwd: this.dir, env: { ...process.env, QA_SIN_RED: SIN_RED } as Record<string, string>,
      args: [...(process.platform === 'linux' ? ['--no-sandbox', '--disable-gpu'] : []), '--ignore-certificate-errors', ...(this.sinInternet ? ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=<-loopback>'] : []), this.dir],
    });
    this.app.process().stdout?.resume(); // la app escribe mucho en la consola: sin leerla, se detiene
    this.app.process().stderr?.resume();
    // La app abre también las herramientas de desarrollador, que cuentan como ventana.
    const esApp = (v: Page) => v.url().startsWith('file:');
    await expect.poll(() => this.app.windows().some(esApp), { message: 'No se abrió la ventana de MedFull', timeout: 60_000 }).toBe(true);
    this.w = this.app.windows().find(esApp)!;
    this.w.setDefaultTimeout(10_000);
    this.w.on('pageerror', (e) => this.erroresConsola.push(String(e?.message ?? e).slice(0, 300)));
    this.w.on('console', (m) => { if (m.type() === 'error') this.erroresConsola.push(m.text().slice(0, 300)); });
    await this.w.waitForLoadState('domcontentloaded');
  }
  async reiniciar() { await this.app.close(); await this.abrirApp(); }
  async cerrar() { await this.app?.close().catch(() => {}); this.servidor?.removeAllListeners('exit'); this.servidor?.kill(); rmSync(SIN_RED, { force: true }); }
  async conexion(si: boolean) {
    if (si) rmSync(SIN_RED, { force: true }); else writeFileSync(SIN_RED, '1');
    await expect(this.w.getByText(si ? /Online/ : /Offline/).last()).toBeVisible({ timeout: 30_000 });
  }
  pausa = (ms: number) => this.w.waitForTimeout(ms);

  // ---------- Bases de datos ----------
  ipc = <T = any>(canal: string, ...args: unknown[]): Promise<T> => this.w.evaluate(([c, a]) => (window as any).ipc.invoke(c, ...(a as unknown[])), [canal, args] as const);
  atenciones = (where: Fila = {}): Promise<Fila[]> => this.ipc('get-medicalcares', { where, orderBy: { CreateDate: 'desc' },
    include: { User: true, GeneralAdmission: { include: { AccidentEvidences: true } }, MeasuringVitalSign: { include: { VitalSign: true } } } });
  atencion = async (id: string): Promise<Fila> => (await this.atenciones({ Id: id }))[0];
  /** Consulta la base del servidor local; la columna `datos` vuelve como objeto. */
  enServidor(tabla: 'pacientes' | 'admisiones' | 'atenciones' | 'archivos'): Fila[] {
    const db = new DatabaseSync(this.baseServidor);
    try { return (db.prepare(`SELECT * FROM ${tabla}`).all() as Fila[]).map((f) => (f.datos ? { ...f, ...JSON.parse(f.datos) } : { ...f })); } finally { db.close(); }
  }
  /** Agrega al servidor una atención «En proceso» del Paciente Dos, como si viniera de otro equipo. */
  sembrarAtencion(datos: Fila = {}): string {
    const db = new DatabaseSync(this.baseServidor), ahora = new Date().toISOString(), id = ID('C000', 1), adm = ID('D000', 1);
    try {
      db.prepare('INSERT INTO admisiones VALUES (?,?,?)').run(adm, JSON.stringify({ GeneralAdmisionId: adm, AttentionTypeId: 2, UserId: ID('8000', 12), AttentionProviderName: 'Prueba', AttentionProviderRoleId: 1 }), ahora);
      db.prepare('INSERT INTO atenciones VALUES (?,?,?,?,?)').run(id, 5001, ID('A000', 1), JSON.stringify({ MedicalCareId: id, Number: '5001', CreateDate: ahora, AttendDate: ahora, MedicalCareType: 1, MedicalCareMode: 1, PreviousClassification: 2,
        MedicalCareStatusId: ESTADO.proceso, UsesEsachsMedicine: true, UsesPatientBranchId: false, PolyclinicId: ID('A000', 1), UserId: ID('8000', 12), MedicalUserId: ID('8000', 1), GeneralAdmissionId: adm, ...datos }), ahora);
    } finally { db.close(); }
    return id;
  }
  /** Registro de lo que recibió el servidor (sin el ingreso). */
  recibido = (): { metodo: string; ruta: string; estado: number }[] => readFileSync(path.join(SIMULADOR, 'recibido.jsonl'), 'utf-8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((x) => !/connect/.test(x.ruta));
  /** Espera a que el servidor tenga al paciente en la base del equipo, para no crear fichas repetidas. */
  async esperarPacientes() {
    await expect.poll(async () => (await this.ipc<Fila[]>('get-users', { where: { IC: PACIENTE.tres } })).length, { message: 'No se descargaron los pacientes', timeout: 60_000 }).toBeGreaterThan(0);
  }

  // ---------- Ingreso ----------
  async irAlLogin() {
    const correo = this.w.locator('input[name="email"]'), menu = this.w.locator('.el-menu-item'), selector = this.w.getByText('Seleccionar Policlínico').first();
    await expect(correo.or(menu.first()).or(selector).first()).toBeVisible({ timeout: 180_000 });
    await this.pausa(1800);
    if (!(await correo.count()) && !(await menu.count())) await this.policlinico('Sin SAP');
    if (await menu.count()) await menu.last().click();
    await expect(correo).toBeEnabled({ timeout: 60_000 });
  }
  async credenciales(rol: Rol, clave = CLAVE) {
    await this.w.locator('input[name="email"]').fill(`${rol}.simulado@ejemplo.com`);
    await this.w.locator('input[name="password"]').fill(clave);
    await this.w.getByRole('button', { name: 'Iniciar sesión' }).click();
  }
  async policlinico(nombre: string) {
    await expect(this.w.getByText('Seleccionar Policlínico').first()).toBeVisible();
    await this.w.locator('.el-select').first().click();
    await this.w.locator('.el-select-dropdown__item:visible').filter({ hasText: `Simulado ${nombre}` }).first().click();
    await this.w.getByRole('button', { name: 'Continuar' }).click();
    await expect(this.w.getByRole('button', { name: 'Nueva atención' })).toBeVisible();
    await this.pausa(800);
  }
  async ingresar(rol: Rol, policlinico = 'Sin SAP') {
    await this.irAlLogin();
    await this.credenciales(rol);
    await this.policlinico(policlinico);
    await this.esperarPacientes();
  }

  // ---------- Formularios ----------
  private async opcion(select: Locator, texto?: string | RegExp): Promise<string | null> {
    const inp = select.locator('input').first(), lista = await inp.getAttribute('aria-controls');
    for (let k = 0; k < 5; k++) {
      if ((await inp.getAttribute('aria-expanded')) !== 'true') { await inp.click({ timeout: 2500, force: true }).catch(() => {}); await this.pausa(450); }
      const todas = lista ? this.w.locator(`[id="${lista}"] .el-select-dropdown__item:not(.is-disabled)`) : this.w.locator('.el-select-dropdown__item:visible:not(.is-disabled)');
      const op = texto ? todas.filter({ hasText: texto }) : todas;
      if ((await op.count()) && (await op.first().isVisible())) { const t = await op.first().innerText(); await op.first().click({ timeout: 2500 }); await this.pausa(300); return t; }
    }
    return null;
  }
  campo = (zona: Locator, etiqueta: string) => zona.locator('.el-form-item').filter({ has: this.w.locator('label', { hasText: new RegExp(`^\\s*${etiqueta}\\s*$`) }) }).last();
  async elegir(zona: Locator, etiqueta: string, texto: string | RegExp) {
    const r = await this.opcion(this.campo(zona, etiqueta).locator('.el-select').first(), texto);
    if (!r) throw new Error(`«${etiqueta}» no ofrece la opción ${texto}`);
  }
  /** Completa lo vacío y habilitado. `valores`: { etiqueta o ejemplo del campo (regex): valor, o null para dejarlo vacío }. */
  async llenar(zona: Locator, valores: Valores = {}, pasadas = 3) {
    const omitidos = new Set<string>();
    for (let p = 0; p < pasadas; p++) {
      const controles = await zona.evaluate((raiz) => {
        let i = 0; const out: { k: string; t: string; l: string; ph: string }[] = [];
        const visible = (e: Element) => (e as HTMLElement).offsetParent !== null;
        const etiqueta = (e: Element) => {
          const it = e.closest('.el-form-item');
          let l = (it?.querySelector(':scope > label, :scope > .el-form-item__label') as HTMLElement | null)?.innerText;
          if (!l) l = (it?.parentElement?.closest('.el-form-item')?.querySelector('label') as HTMLElement | null)?.innerText;
          if (!l) l = (e.closest('.list-vitalsign-item') as HTMLElement | null)?.innerText;
          return (l || '').replace(/\s+/g, ' ').trim();
        };
        const agregar = (e: Element, t: string, ph?: string | null) => { const k = `q${i++}`; e.setAttribute('data-q', k); out.push({ k, t, l: etiqueta(e), ph: ph || '' }); };
        raiz.querySelectorAll('[data-q]').forEach((e) => e.removeAttribute('data-q'));
        raiz.querySelectorAll('.el-select').forEach((e) => {
          const inp = e.querySelector('input'), ph = e.querySelector('.el-select__placeholder') as HTMLElement | null;
          if (!visible(e) || inp?.disabled || e.querySelector('.is-disabled')) return;
          if (!(inp?.value || (ph && !ph.classList.contains('is-transparent')) || e.querySelector('.el-tag'))) agregar(e, 'select', inp?.placeholder || ph?.innerText);
        });
        raiz.querySelectorAll('.el-radio-group').forEach((e) => { if (visible(e) && !e.querySelector('.is-checked') && !e.querySelector('input:disabled')) agregar(e, 'radio'); });
        raiz.querySelectorAll<HTMLInputElement>('input,textarea').forEach((e) => {
          if (!visible(e) || e.disabled || e.value || e.closest('.el-select') || ['radio', 'checkbox', 'file'].includes(e.type)) return;
          const d = e.closest('.el-date-editor');
          agregar(e, d ? (d.className.includes('time') ? 'time' : 'date') : 'text', e.placeholder);
        });
        return out;
      });
      let hechos = 0;
      for (const c of controles) {
        const clave = `${c.t}|${c.l}|${c.ph}`;
        if (omitidos.has(clave)) continue;
        const regla = Object.entries(valores).find(([r]) => new RegExp(r, 'i').test(c.l) || new RegExp(r, 'i').test(c.ph));
        if (regla && regla[1] === null) continue;
        const v = regla?.[1] ?? undefined, e = zona.locator(`[data-q="${c.k}"]`);
        try {
          if (!(await e.count()) || !(await e.isVisible())) continue;
          if (c.t === 'select') { if (!(await this.opcion(e, v ? new RegExp(v) : undefined))) { omitidos.add(clave); continue; } }
          else if (c.t === 'radio') await (v ? e.locator('.el-radio, .el-radio-button').filter({ hasText: v }) : e.locator('.el-radio, .el-radio-button')).first().click();
          else if (c.t === 'date') { const f = v ?? HOY(); for (const x of [f, f.split('-').reverse().join('-')]) { await e.click(); await e.fill(x); await e.press('Enter'); await this.pausa(150); if (await e.inputValue()) break; } }
          else if (c.t === 'time') { await e.click(); await e.fill(v ?? '09:30:00'); await e.press('Enter'); await this.pausa(150); if (!(await e.inputValue())) { await e.fill('09:30'); await e.press('Enter'); } }
          else {
            const s = `${c.l} ${c.ph}`;
            await e.fill(v ?? (/mail/i.test(s) ? 'simulado@ejemplo.com' : /c.digo/i.test(c.ph) ? '569' : /tel.fono/i.test(s) ? '90000000' : /rut/i.test(s) ? PACIENTE.uno : /n.mero|cantidad|dosis|dilu|edad|peso|altura|total|tiempo|duraci/i.test(s) ? '1' : 'PRUEBA QA'), { timeout: 2500 });
            await e.press('Tab');
          }
          hechos++;
        } catch { omitidos.add(clave); await this.w.keyboard.press('Escape').catch(() => {}); }
      }
      if (!hechos) break;
      await this.pausa(300);
    }
  }

  // ---------- Atenciones ----------
  /** Abre «Nueva atención» y la completa sin confirmar. */
  async nuevaAtencion(tipo: string | RegExp, rut: string, { valores = {}, antes }: { valores?: Valores; antes?: (d: Locator) => Promise<void> } = {}) {
    await this.w.locator('.el-menu-item').first().click();
    await this.pausa(700);
    await this.w.getByRole('button', { name: 'Nueva atención' }).click();
    const d = this.dialogo = this.w.locator('.el-dialog:visible').last();
    await d.waitFor();
    await this.pausa(800);
    await this.elegir(d, 'Tipo de atención', tipo);
    const r = d.locator('input[placeholder="RUT"]').first();
    await r.click(); await r.pressSequentially(rut.replace(/\W/g, ''), { delay: 25 }); await r.press('Tab');
    await this.pausa(2200);
    if (antes) await antes(d);
    await this.llenar(d, { 'Fecha de nacimiento': '1985-05-20', 'Hora de atenci': '09:3', ...valores });
    const tel = d.locator('input[placeholder="Teléfono"]').first();
    if ((await tel.count()) && !/^\d{8}$/.test(await tel.inputValue())) { await tel.fill('90000000'); await tel.press('Tab'); }
  }
  /** Confirma el formulario y devuelve la atención nueva, o undefined si la app no la creó. */
  async confirmar(): Promise<Fila | undefined> {
    const antes = new Set((await this.atenciones()).map((a) => a.Id));
    await this.dialogo.locator('.el-dialog__footer button, button').filter({ hasText: /Comenzar atención|Finalizar atención/ }).last().click();
    await this.pausa(900);
    const pendientes = await this.dialogo.locator('.el-form-item__error:visible').allInnerTexts().catch(() => []);
    if (pendientes.length) throw new Error(`El formulario pide completar: ${pendientes.join('; ')}`);
    const nueva = async () => (await this.atenciones()).find((a) => !antes.has(a.Id));
    await expect.poll(nueva, { timeout: 9000 }).toBeTruthy().catch(() => {});
    await this.pausa(1500);
    return nueva();
  }
  /** Evento laboral con todos los datos menos los que tienen hallazgo propio (se piden con `medioPrueba` y `fechaIngreso`). */
  async eventoLaboral(siniestro: 'Trabajo' | 'Trayecto' | 'Enfermedad', { medioPrueba = false, fechaIngreso = false } = {}) {
    const valores: Valores = { Testigos: 'Si', '^Fecha ingreso trabajo': fechaIngreso ? '2020-03-02' : null, 'Medios? de Prueba$|Medio de Prueba \\|': medioPrueba ? '' : null, 'actividad econ': 'Construcción', Trabajadores: '12', RUT: PACIENTE.dos };
    await this.nuevaAtencion('evento laboral', PACIENTE.uno, { valores, antes: (d) => this.elegir(d, 'Tipo de Siniestro', new RegExp(`^${siniestro}`)) });
    const medio = this.dialogo.locator('.el-form-item:has(input[name=accident_evidence])').last(), fecha = this.dialogo.locator('input[name=worker_start_date]').first();
    if (await medio.count()) expect(await medio.locator('.el-tag').count() > 0, 'Medio de Prueba elegido').toBe(medioPrueba);
    expect((await fecha.inputValue()) !== '', 'Fecha ingreso trabajo completa').toBe(fechaIngreso);
  }
  /** Crea un evento común y devuelve la atención. */
  async eventoComun(rut = PACIENTE.dos) {
    await this.nuevaAtencion('evento común', rut);
    const a = await this.confirmar();
    if (!a) throw new Error('La app no creó el evento común');
    return a;
  }
  async abrirFicha(id: string) {
    await this.w.evaluate(async (x) => { const r = (document.querySelector('#app') as any).__vue_app__.config.globalProperties.$router; await r.push('/medicalcares'); await r.push(`/detail/medicalcare/${x}`); }, id);
    await expect(this.w.getByText('Nombre del paciente').first()).toBeVisible();
    await this.pausa(2500);
    await this.expandir();
  }
  async expandir() {
    await this.w.evaluate(() => document.querySelectorAll('.page-content .muted-text').forEach((e) => {
      const t = e.closest('.el-card, .collapse, [class*=collapse]') || e.parentElement!.parentElement!;
      if (![...t.querySelectorAll('form,.el-row')].some((x) => (x as HTMLElement).offsetParent)) (e as HTMLElement).click();
    }));
    await this.pausa(900);
  }
  /** Botones al pie de la ficha (guardar, descargar, enviar). */
  pie = () => this.w.locator('.attention-controls button');
  /** Completa la ficha y pulsa «Guardar atención». */
  async completarYGuardar(motivo = 'PRUEBA QA motivo') {
    const p = this.w.locator('.page-content'), m = p.locator('textarea:visible').first();
    if ((await m.isEnabled()) && !(await m.inputValue())) { await m.fill(motivo); await m.press('Tab'); }
    for (let i = 0; i < 3; i++) { await this.expandir(); await this.llenar(p, SIGNOS, 2); }
    const firma = p.locator('.el-checkbox:visible:not(.is-checked):not(.is-disabled)').filter({ hasText: /firma/i });
    if (await firma.count()) await firma.first().click();
    await this.pie().first().click();
    await this.pausa(2700);
  }
  /**
   * Deja la atención en «Esperando documentación» desde la base del equipo. Hace falta mientras la app no permita
   * llegar ahí por pantalla (OFF-HAL-012).
   */
  async forzarDocumentos(id: string, datos: Fila = {}) {
    await this.ipc('update-medicalcare', id, { MedicalCareStatusId: ESTADO.esperandoDocumentos, DerivationTypeId: 2, ...datos });
    await this.abrirFicha(id);
  }
  /** Descarga un informe de la ficha. Devuelve la ruta, o undefined si la app no lo generó. */
  async descargar(boton: string): Promise<string | undefined> {
    const destino = path.join(TRABAJO, `informe_${Date.now()}.pdf`);
    await this.app.evaluate(({ dialog }, f) => { (dialog as any).showSaveDialog = async () => ({ canceled: false, filePath: f }); }, destino);
    await this.w.getByRole('button', { name: boton }).first().click();
    for (let i = 0; i < 50; i++) { await this.pausa(300); if (existsSync(destino) && readFileSync(destino).length > 500) return destino; }
    return undefined;
  }
  adjuntos = () => this.w.locator('.page-content .el-upload input[type=file]');
  archivoDePrueba() { const f = path.join(TRABAJO, 'documento_prueba.pdf'); writeFileSync(f, '%PDF-1.4\n% documento de prueba\n%%EOF\n'); return f; }
}

type Opciones = { variante: Variante; sinInternet: boolean };
export const test = base.extend<Opciones & { lab: Lab }>({
  variante: ['recibida', { option: true }],
  sinInternet: [false, { option: true }],
  lab: async ({ variante, sinInternet }, use, testInfo) => {
    const lab = new Lab(variante, sinInternet);
    try {
      await preparar('abrir la app y el servidor local', () => lab.iniciar());
      await use(lab);
    } finally {
      if (testInfo.status !== 'passed' && lab.w) await testInfo.attach('pantalla al fallar', { body: await lab.w.screenshot({ mask: [lab.w.locator('input[name="password"]')] }).catch(() => Buffer.alloc(0)), contentType: 'image/png' });
      await testInfo.attach('consola.json', { body: JSON.stringify([...new Set(lab.erroresConsola)], null, 2), contentType: 'application/json' });
      await lab.cerrar();
    }
  },
});

const contadores = new Map<string, number>();
/** Captura para el reporte y, con ITERACION definida, para 03_TESTING/evidencias. Siempre tapa los campos del login. */
export async function evidencia(lab: Lab, testInfo: TestInfo, hallazgo: string, descripcion: string, foco?: Locator) {
  const it = process.env.ITERACION?.replace(/^IT-?/i, 'IT'), n = (contadores.get(hallazgo) ?? 0) + 1;
  contadores.set(hallazgo, n);
  const nombre = `EV-${it ?? 'SIN-IT'}-AUTO-${hallazgo}-${String(n).padStart(2, '0')}_${descripcion}.png`;
  if (foco) await foco.scrollIntoViewIfNeeded().catch(() => {});
  if (it) mkdirSync(CARPETA_EVIDENCIAS, { recursive: true });
  const body = await lab.w.screenshot({ path: it ? path.join(CARPETA_EVIDENCIAS, nombre) : undefined, mask: [lab.w.locator('input[name="email"], input[name="password"]')], maskColor: '#282828' });
  await testInfo.attach(nombre, { body, contentType: 'image/png' });
}
