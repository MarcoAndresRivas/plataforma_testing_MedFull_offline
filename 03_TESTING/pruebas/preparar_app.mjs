/**
 * Prepara las copias de la app que usa la suite. Nunca escribe en la carpeta de origen.
 *
 *   node preparar_app.mjs --origen <carpeta recibida> --destino <carpeta del laboratorio>
 *
 * Deja en el destino:
 *   recibida/     la app tal cual, apuntando al simulador (127.0.0.1) y con la revisión de conexión cada 3 s y conmutable
 *   con_subidas/  solo con --sincronizacion: lo mismo, con las subidas encendidas si venían apagadas (OFF-HAL-006) y la dirección de archivos (OFF-HAL-011)
 *   lab.json      qué se preparó y con qué versión
 *
 * Opciones: --sincronizacion prepara también la copia de la etapa 2.
 *           --node-modules <carpeta> usa dependencias ya instaladas en vez de npm ci.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import path from 'node:path';

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };
const salir = (m) => { console.error(`\nERROR: ${m}`); process.exit(1); };
const paso = (m) => console.log(`\n== ${m}`);
const correr = (cmd, cwd, env = {}) => {
  const r = spawnSync(cmd, { cwd, shell: true, stdio: 'inherit', env: { ...process.env, ...env } });
  if (r.status !== 0) salir(`falló «${cmd}» en ${cwd}`);
};

if (!arg('origen') || !arg('destino')) salir('faltan --origen y --destino.');
const origen = path.resolve(arg('origen')), destino = path.resolve(arg('destino'));
if (!existsSync(path.join(origen, 'src', 'main', 'program.ts'))) salir(`no encuentro la app en ${origen}.`);
if (/[\\/](OneDrive|01_APP)([\\/]|$)/i.test(destino)) salir('el destino no puede estar en OneDrive ni en 01_APP. Usa, por ejemplo, C:\\dev\\medfull-lab.');
if (`${destino}${path.sep}`.startsWith(`${origen}${path.sep}`)) salir('el destino no puede estar dentro del origen.');

const recibida = path.join(destino, 'recibida'), conSubidas = path.join(destino, 'con_subidas');
const FUERA = /^(node_modules|out|dist|\.git)$|\.db(-\w+)?$|^\.env/;
const limpiar = (dir) => { if (existsSync(dir)) for (const f of readdirSync(dir)) if (f !== 'node_modules') rmSync(path.join(dir, f), { recursive: true, force: true }); };
const editar = (dir, archivo, cambios) => {
  const ruta = path.join(dir, archivo);
  let s = readFileSync(ruta, 'utf-8');
  for (const [re, nuevo, que] of cambios) {
    if (!re.test(s)) salir(`${archivo} cambió y no encuentro ${que}. Hay que ajustar preparar_app.mjs a esta versión.`);
    s = s.replace(re, nuevo);
  }
  writeFileSync(ruta, s);
};

paso('Copiando la app recibida');
const lock = (d) => (existsSync(path.join(d, 'package-lock.json')) ? readFileSync(path.join(d, 'package-lock.json'), 'utf-8') : '');
const mismasDependencias = lock(recibida) !== '' && lock(recibida) === lock(origen) && existsSync(path.join(recibida, 'node_modules'));
mkdirSync(destino, { recursive: true });
limpiar(recibida);
cpSync(origen, recibida, { recursive: true, filter: (f) => f === origen || !FUERA.test(path.basename(f)) });

paso('Configurando servidores locales y claves inventadas');
const ejemplo = readFileSync(path.join(origen, '.env.example'), 'utf-8').split(/\r?\n/).map((l) => l.match(/^([A-Z_a-z]+)=(.*)$/)).filter(Boolean);
const valor = (k, v) => (k === 'DATABASE_URL' ? '"file:./medfull.db"' : k === 'environment' ? 'development' : /VERSION$/.test(k) ? v || '0.0.0'
  : /PING_URL$/.test(k) ? '127.0.0.1' : /UPDATE_URL$/.test(k) ? 'medfull.invalid' : /_URL$/.test(k) ? '127.0.0.1:8443' : 'clave-falsa-lab');
const entorno = Object.fromEntries(ejemplo.map(([, k, v]) => [k, valor(k, v)]));
entorno.MAIN_VITE_ENVIRONMENT ??= 'development';
const escribirEnv = (dir, extra = {}) => writeFileSync(path.join(dir, '.env'), Object.entries({ ...entorno, ...extra }).map(([k, v]) => `${k}=${v}`).join('\n') + '\n');
escribirEnv(recibida);
editar(recibida, 'src/main/program.ts', [
  [/const checkInterval = [^;]+;/, 'const checkInterval = 3000;', 'el intervalo de conexión'],
  [/const pingUrl = import\.meta\.env\[?\.?'?MAIN_VITE_PING_URL'?\]?;/, "const pingUrl = require('fs').existsSync(process.env.QA_SIN_RED || '-') ? 'medfull.invalid' : import.meta.env['MAIN_VITE_PING_URL'];", 'la dirección del ping'],
]);

paso('Dependencias');
const modulos = path.join(recibida, 'node_modules');
if (arg('node-modules')) { if (!existsSync(modulos)) symlinkSync(path.resolve(arg('node-modules')), modulos, 'junction'); }
else if (mismasDependencias) console.log('Sin cambios: se reutilizan las instaladas.');
else correr('npm ci', recibida);

paso('Generador de PDF');
let pdf = spawnSync('dotnet', ['--version'], { shell: true }).status === 0;
if (pdf) correr('dotnet build src/reports/report-core-cli/medfull-reports.csproj -v q -nologo', recibida);
else console.log('AVISO: no está .NET 6. Las pruebas de PDF se omitirán.');
pdf = pdf && existsSync(path.join(recibida, 'resources', 'report-cli'));

const subidas = {}, copias = [recibida];
if (process.argv.includes('--sincronizacion')) {
  paso('Copia con las subidas encendidas');
  limpiar(conSubidas);
  cpSync(recibida, conSubidas, { recursive: true, filter: (f) => path.basename(f) !== 'node_modules' });
  if (!existsSync(path.join(conSubidas, 'node_modules'))) symlinkSync(modulos, path.join(conSubidas, 'node_modules'), 'junction');
  for (const r of ['user', 'generaladmission', 'medicalcare', 'file']) {
    const ruta = path.join(conSubidas, 'src/database/repositories', `${r}-repository.ts`);
    const s = readFileSync(ruta, 'utf-8'), re = /(async startUpload\w+\(\)[^{]*\{\s*?\r?\n)[ \t]*return true;[ \t]*\r?\n/;
    subidas[r] = re.test(s) ? 'apagada en la versión recibida' : 'encendida en la versión recibida';
    writeFileSync(ruta, s.replace(re, '$1'));
  }
  console.table(subidas);
  escribirEnv(conSubidas, { MAIN_VITE_FILE_URL: entorno.MAIN_VITE_FILE_URL ?? '127.0.0.1:8443' });
  copias.push(conSubidas);
}

for (const d of copias) { paso(`Compilando ${path.basename(d)}`); correr('npx electron-vite build --mode development', d); }

let version = JSON.parse(readFileSync(path.join(origen, 'package.json'), 'utf-8')).version;
try { version += ` · commit ${execFileSync('git', ['-c', 'safe.directory=*', '-C', origen, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()}`; } catch { /* sin git */ }
writeFileSync(path.join(destino, 'lab.json'), JSON.stringify({ version, preparado: new Date().toISOString(), pdf, subidas }, null, 2));
console.log(`\nListo: ${version} en ${destino}`);
