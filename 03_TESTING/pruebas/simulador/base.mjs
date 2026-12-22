/**
 * Base de datos del servidor simulado (SQLite de Node, sin dependencias). Guarda lo que sube la app y lo devuelve al descargar.
 * Es una suposición razonable de un servidor que conserva lo que recibe: NO reproduce las reglas del backend real.
 * Supuestos: un paciente con el mismo documento se actualiza en vez de duplicarse; cada admisión y atención recibida crea un registro.
 */
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';

// Campos de una atención que el servidor devuelve en null si nunca los recibió (con NULOS=0 se omiten).
const CAMPOS = ['Reason', 'Anamnesis', 'PhysicalExamination', 'Procedures', 'WorkerIndications', 'MedicalDiagnose', 'MorbidRecords', 'SurgicalRecords',
  'TreatmentRecords', 'Allergies', 'AttentionType', 'DerivationTypeId', 'DerivationId', 'EndDate', 'InjuryMechanism', 'InjuredBodyPart'];
/** Las listas de una admisión se omiten salvo con LISTAS=1: la app falla al recibirlas (OFF-HAL-016). */
const sinListas = ({ AccidentEvidences, ConsumableList, MeasuringVitalSign, ...a }) => a;
const nuevoId = () => randomUUID().toUpperCase();

export function abrirBase(archivo, { pacientes, cuentas, nulos, signos, listas, signosVitales }) {
  const db = new DatabaseSync(archivo);
  db.exec(`CREATE TABLE IF NOT EXISTS pacientes (id TEXT PRIMARY KEY, documento TEXT, datos TEXT, recibido TEXT);
    CREATE TABLE IF NOT EXISTS admisiones (id TEXT PRIMARY KEY, datos TEXT, recibido TEXT);
    CREATE TABLE IF NOT EXISTS atenciones (id TEXT PRIMARY KEY, folio INTEGER, policlinico TEXT, datos TEXT, recibido TEXT);
    CREATE TABLE IF NOT EXISTS archivos (id TEXT PRIMARY KEY, atencion TEXT, nombre TEXT, bytes INTEGER, recibido TEXT);`);
  const hoy = () => new Date().toISOString();
  const uno = (sql, ...p) => db.prepare(sql).get(...p);
  const todos = (sql, ...p) => db.prepare(sql).all(...p);
  const guardarPaciente = (p) => db.prepare('INSERT OR REPLACE INTO pacientes VALUES (?,?,?,?)').run(p.UserId, p.IC, JSON.stringify(p), hoy());
  if (!uno('SELECT 1 FROM pacientes')) pacientes.forEach(guardarPaciente);
  const persona = (id) => {
    const c = Object.values(cuentas).find((x) => x.UserId === id);
    return c ?? JSON.parse(uno('SELECT datos FROM pacientes WHERE id = ?', id)?.datos ?? 'null') ?? undefined;
  };
  const admision = (id) => { const f = id && uno('SELECT datos FROM admisiones WHERE id = ?', id); return f ? JSON.parse(f.datos) : null; };

  return {
    pacientes(q) {
      const pagina = Number(q.get('page') ?? 1), porPagina = Number(q.get('size') ?? 10);
      const Quantity = uno('SELECT count(*) n FROM pacientes').n;
      return { Dtos: todos('SELECT datos FROM pacientes ORDER BY rowid LIMIT ? OFFSET ?', porPagina, (pagina - 1) * porPagina).map((f) => JSON.parse(f.datos)), Quantity };
    },
    recibirPaciente(p) {
      const antes = uno('SELECT id, datos FROM pacientes WHERE documento = ?', p.IC);
      const dto = { ...(antes ? JSON.parse(antes.datos) : {}), ...p, UserId: antes?.id ?? nuevoId(), Roles: (p.Roles ?? []).map((r) => ({ RoleId: r?.RoleId ?? r })) };
      guardarPaciente(dto);
      return dto;
    },
    recibirAdmision(a) {
      const dto = { ...a, GeneralAdmisionId: nuevoId() };
      db.prepare('INSERT INTO admisiones VALUES (?,?,?)').run(dto.GeneralAdmisionId, JSON.stringify(dto), hoy());
      return dto;
    },
    admisiones: (ids) => ids.map(admision).filter(Boolean).map((a) => (listas ? a : sinListas(a))),
    recibirAtencion(m) {
      const folio = 5000 + uno('SELECT count(*) n FROM atenciones').n + 1;
      const dto = { ...m, MedicalCareId: nuevoId(), Number: String(folio) };
      db.prepare('INSERT INTO atenciones VALUES (?,?,?,?,?)').run(dto.MedicalCareId, folio, String(m.PolyclinicId ?? '').toUpperCase(), JSON.stringify(dto), hoy());
      return dto;
    },
    atenciones(q) {
      const poli = String(q.get('id')).toUpperCase(), porPagina = Number(q.get('size') ?? 10), desde = q.get('lastIndex') ? Number(q.get('lastIndex')) : 1e9;
      const Quantity = uno('SELECT count(*) n FROM atenciones WHERE policlinico = ?', poli).n;
      const Dtos = todos('SELECT datos FROM atenciones WHERE policlinico = ? AND folio < ? ORDER BY folio DESC LIMIT ?', poli, desde, porPagina).map((f) => {
        const m = JSON.parse(f.datos);
        const dto = { ...(nulos ? Object.fromEntries(CAMPOS.map((c) => [c, null])) : {}), ...m, User: persona(m.UserId), MedicalUser: persona(m.MedicalUserId) };
        const adm = admision(m.GeneralAdmissionId);
        if (adm) dto.GeneralAdmission = sinListas(adm);
        for (const k of Object.keys(dto)) if (!nulos && dto[k] === null) delete dto[k];
        if (!signos) delete dto.MeasuringVitalSign;
        else dto.MeasuringVitalSign = (dto.MeasuringVitalSign ?? []).map((v) => ({ ...v, VitalSign: signosVitales.find((c) => c.VitalSignId === v.VitalSignId), User: persona(v.UserId) }));
        delete dto.Medicines; delete dto.MedicalCareNotes; delete dto.Polyclinic;
        return dto;
      });
      return { Dtos, Quantity };
    },
    recibirArchivo(a) {
      const id = nuevoId();
      db.prepare('INSERT INTO archivos VALUES (?,?,?,?,?)').run(id, a.EntityId, a.Name, String(a.Data ?? '').length, hoy());
      return { FileId: id };
    },
  };
}
