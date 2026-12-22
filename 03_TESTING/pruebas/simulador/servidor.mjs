/**
 * Servidor simulado para MedFull Offline. Reemplaza a identidad, admin, medfull y archivos con datos INVENTADOS.
 * Solo escucha en este equipo (127.0.0.1) y guarda lo recibido en memoria y en recibido.jsonl.
 * No reproduce las reglas del backend real: sirve para probar la app, no los servidores.
 *
 * Uso: node servidor.mjs   (requiere cert.pem y key.pem en esta carpeta; ver LEEME.md)
 */
import https from 'node:https';
import { existsSync, readFileSync, appendFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirBase } from './base.mjs';

const aqui = dirname(fileURLToPath(import.meta.url));
const PUERTO = Number(process.env.PUERTO ?? 8443);
const registro = join(aqui, 'recibido.jsonl');
writeFileSync(registro, '');

// Cuentas inventadas: solo existen en este simulador. Todas usan la misma clave.
export const CLAVE = 'solo-simulador'; // revisar-secretos: permitido
const ahora = new Date().toISOString();
const cfg = JSON.parse(readFileSync(join(aqui, 'catalogos.json'), 'utf-8')); // ids de tipo de documento, organización y país
const pais = cfg.pais;
const id = (serie, n) => `00000000-0000-4000-${serie}-${String(n).padStart(12, '0')}`.toUpperCase();
const persona = (n, nombre, apellido, extra = {}) => ({
  UserId: id('8000', n), AspNetUserId: id('9000', n), Name: nombre, LastName: apellido, SecondLastName: 'Prueba', IC: extra.IC,
  ICTypeId: cfg.icTypeId, ActiveEsachs: true, Gender: 'F', BirthDate: '1990-01-01T00:00:00.000Z', Email: `simulado${n}@ejemplo.com`,
  Phone: '569-90000000', CountryId: pais.CountryId, Country: pais, OrganizationId: cfg.organizationId, PhotoId: null, SignatureId: null,
  TimeZoneId: null, WorldTimeZoneId: null, CreatedAt: ahora, UpdatedAt: ahora, Contacts: [], Roles: [{ RoleId: 2 }], ...extra,
});
const firma = { PhotoId: 'foto-simulada', SignatureId: 'firma-simulada' };
/** Roles de la app (constants/Roles.ts). El catálogo de la app usa 11 para Torre de Control y el código usa 10: se simulan los dos. */
const cuentas = {
  medico: persona(1, 'Médico', 'Simulado', { IC: '11.111.111-1', Roles: [{ RoleId: 8 }], ...firma }), // revisar-secretos: permitido
  paramedico: persona(2, 'Paramédico', 'Simulado', { IC: '22.222.222-2', Roles: [{ RoleId: 7 }], ...firma }), // revisar-secretos: permitido
  admin: persona(3, 'Administrador', 'Simulado', { IC: '13.333.333-9', Roles: [{ RoleId: 9 }], ...firma }), // revisar-secretos: permitido
  torre10: persona(4, 'Torre Diez', 'Simulada', { IC: '14.444.444-2', Roles: [{ RoleId: 10 }], ...firma }), // revisar-secretos: permitido
  torre11: persona(5, 'Torre Once', 'Simulada', { IC: '15.555.555-6', Roles: [{ RoleId: 11 }], ...firma }), // revisar-secretos: permitido
  enfermero: persona(6, 'Enfermero', 'Simulado', { IC: '16.666.666-K', Roles: [{ RoleId: 6 }], ...firma }), // revisar-secretos: permitido
  medico2: persona(7, 'Médica Dos', 'Simulada', { IC: '17.777.777-3', Roles: [{ RoleId: 8 }], ...firma }), // revisar-secretos: permitido
};
const quien = (q) => cuentas[(q.headers.authorization ?? '').replace('Bearer token-', '')];
const pacientes = [['Paciente Uno', '1.000.001-7'], ['Paciente Dos', '1.000.002-5'], ['Paciente Tres', '1.000.003-3']] // revisar-secretos: permitido
  .map(([nombre, IC], i) => persona(11 + i, nombre, 'Simulado', { IC }));
const policlinicos = [['Simulado Sin SAP', 1, true], ['Simulado SAP', 2, true], ['Simulado SPA', 3, true], ['Simulado Sin Torre', 1, false]].map(([Name, tipo, torre], i) => ({
  PolyclinicId: id('A000', i + 1), Name: `Policlínico ${Name}`, ActiveEsachs: true,
  OrganizationId: cfg.organizationId, Ceco: `SIM${i + 1}`, Cebe: null, PolyclinicTypeId: tipo, Administrator: null, EsachsZone: null,
  StateId: null, CityId: null, EmployerEntityIc: null, EmployerEntityName: null, ResolutionNumber: null, Territory: null,
  Branch: null, Address: 'Dirección simulada 123', HasControlTower: torre,
}));
const medicamentos = ['Paracetamol 500 mg (simulado)', 'Ibuprofeno 400 mg (simulado)'].map((Name, i) => ({
  MedicineId: id('B000', i + 1), Name, SAPCode: `SIM${i + 1}`, Material: `SIM${i + 1}`,
  EnableEsachs: true, IsOralAdministration: true, IsAntibiotic: false,
}));
/** Falla simulada: archivo «fallar» en esta carpeta → los POST de datos responden 500. */
const fallar = () => existsSync(join(aqui, 'fallar'));

/** Con BASE=<archivo> el servidor guarda lo que recibe en una base SQLite y lo devuelve al descargar (ver LEEME.md). */
const base = process.env.BASE ? abrirBase(process.env.BASE, { pacientes, cuentas, nulos: process.env.NULOS !== '0', signos: process.env.SIGNOS === '1', listas: process.env.LISTAS === '1', signosVitales: cfg.signosVitales }) : null;
/** Más fallas simuladas: «rechazar» contiene un texto → 422 a los envíos que lo incluyan; «perder» → guarda y corta sin responder (una vez). */
const rechazar = () => existsSync(join(aqui, 'rechazar')) ? readFileSync(join(aqui, 'rechazar'), 'utf-8').trim() : '';

const rutasBase = base ? [
  ['GET', /\/Users\/ByPolyclinic/, (u) => base.pacientes(u.searchParams)],
  ['GET', /\/MedicalCares\/ByEsachsCustomFilter2/, (u) => base.atenciones(u.searchParams)],
  ['POST', /\/Users\/CreatePoliUserSync$/, (_u, c) => base.recibirPaciente(JSON.parse(c))],
  ['POST', /\/GeneralAdmission\/ByGeneralAdmissionIds$/, (_u, c) => base.admisiones(JSON.parse(c))],
  ['POST', /\/GeneralAdmission$/, (_u, c) => base.recibirAdmision(JSON.parse(c))],
  ['POST', /\/MedicalCares\/Add\/Sync$/, (_u, c) => base.recibirAtencion(JSON.parse(c))],
  ['POST', /\/Files$/, (_u, c) => base.recibirArchivo(JSON.parse(c))],
] : [];

const rutas = [
  ...rutasBase,
  ['POST', /\/connect\/token$/, (_u, cuerpo) => {
    const cual = cuerpo.match(/refresco-(\w+)/)?.[1] ?? cuerpo.match(/(\w+)\.simulado@ejemplo\.com/)?.[1];
    const ok = cuentas[cual] && (cuerpo.includes(`refresco-${cual}`) || cuerpo.includes(CLAVE));
    return ok ? { access_token: `token-${cual}`, refresh_token: `refresco-${cual}`, expires_in: 86400, token_type: 'Bearer' }
      : [400, { error: 'invalid_grant', error_description: 'invalid_username_or_password' }];
  }],
  ['GET', /\/connect\/userinfo$/, (_u, _c, yo) => (yo ? { sub: yo.AspNetUserId, preferred_username: yo.Email, name: [yo.Name], given_name: yo.Name, email: yo.Email, role: [], userId: yo.UserId, lastname: yo.LastName, fatherUserId: '', secondLastname: 'Prueba', isMedicalStaff: 'True' } : [401, {}])],
  ['GET', /\/Users\/Token$/, (_u, _c, yo) => yo ?? [401, {}]],
  ['GET', /\/(foto|firma)-simulada\/Url$/, () => 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="160" height="60"><text x="8" y="38" font-size="20">Simulada</text></svg>'],
  ['GET', /\/Polyclinics\/My$/, () => policlinicos],
  ['GET', /\/Polyclinics\/Esachs\/All\//, () => policlinicos],
  ['GET', /\/Polyclinics\/Doctors\//, () => [cuentas.medico, cuentas.medico2]],
  ['GET', /\/medicines\/Esachs\/All\//i, () => medicamentos],
  ['GET', /\/Users\/ByPolyclinic/, () => ({ Dtos: pacientes, Quantity: pacientes.length })],
  ['GET', /\/MedicalCares\/ByEsachsCustomFilter2/, () => ({ Dtos: [], Quantity: 0 })],
  ['GET', /\/(Branches\/All|HeadOffices)$/, () => ({ Dtos: [], Quantity: 0 })],
  ['POST', /\/Users\/CreatePoliUserSync$/, (_u, c) => ({ ...JSON.parse(c), UserId: randomUUID().toUpperCase() })],
  ['POST', /\/GeneralAdmission\/ByGeneralAdmissionIds$/, () => []],
  ['POST', /\/GeneralAdmission$/, (_u, c) => ({ ...JSON.parse(c), GeneralAdmisionId: randomUUID().toUpperCase() })],
  ['POST', /\/MedicalCares\/Add\/Sync$/, (_u, c) => ({ ...JSON.parse(c), MedicalCareId: randomUUID().toUpperCase() })],
  ['POST', /\/Files$/, () => ({ FileId: randomUUID() })],
];

https.createServer({ cert: readFileSync(join(aqui, 'cert.pem')), key: readFileSync(join(aqui, 'key.pem')) }, (q, r) => {
  const partes = [];
  q.on('data', (d) => partes.push(d));
  q.on('end', () => {
    const url = new URL(q.url, 'https://local');
    const cuerpo = Buffer.concat(partes).toString('utf-8');
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*, Authorization, Content-Type', 'Access-Control-Allow-Methods': '*' };
    if (q.method === 'OPTIONS') return r.writeHead(204, { ...cors, 'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE' }).end();
    const ruta = rutas.find(([m, re]) => m === q.method && re.test(url.pathname));
    const envio = q.method === 'POST' && !/connect|ByGeneralAdmissionIds/.test(url.pathname);
    let res;
    try {
      res = envio && fallar() ? [500, { error: 'Falla simulada' }]
        : envio && rechazar() && cuerpo.includes(rechazar()) ? [422, { error: 'Registro rechazado (simulado)' }]
          : ruta ? ruta[2](url, cuerpo, quien(q)) : [404, { error: 'Ruta no simulada' }];
    } catch (e) { console.error(url.pathname, e.message); res = [500, { error: e.message }]; }
    const perder = join(aqui, 'perder');
    if (envio && existsSync(perder) && url.pathname.includes(readFileSync(perder, 'utf-8').trim())) {
      unlinkSync(perder);
      appendFileSync(registro, JSON.stringify({ hora: new Date().toISOString(), metodo: q.method, ruta: url.pathname, estado: 'guardado, respuesta perdida' }) + '\n');
      return r.destroy();
    }
    const [estado, json] = Array.isArray(res) && typeof res[0] === 'number' ? res : [200, res];
    // El cuerpo del login no se registra.
    appendFileSync(registro, JSON.stringify({ hora: new Date().toISOString(), metodo: q.method, ruta: url.pathname, estado, cuerpo: /connect/.test(url.pathname) ? undefined : cuerpo.slice(0, 20000) }) + '\n');
    r.writeHead(estado, { 'Content-Type': 'application/json', ...cors }).end(JSON.stringify(json));
  });
}).listen(PUERTO, '127.0.0.1', () => console.log(`Simulador en https://127.0.0.1:${PUERTO}`));
