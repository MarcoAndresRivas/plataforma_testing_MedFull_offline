/** Antes de las pruebas: certificado del servidor local y una base limpia por cada copia de la app. */
import { copyFileSync, existsSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { generate } from 'selfsigned';
import { Lab, LAB, infoLab, type Variante } from './fixtures';

export default async function () {
  const info = infoLab(), sim = path.join(__dirname, 'simulador');
  console.log(`App: ${info.version} · ${LAB}`);
  if (!existsSync(path.join(sim, 'cert.pem'))) {
    const c = await generate([{ name: 'commonName', value: '127.0.0.1' }], { keySize: 2048, days: 825, extensions: [{ name: 'subjectAltName', altNames: [{ type: 7, ip: '127.0.0.1' }] }] } as never);
    writeFileSync(path.join(sim, 'cert.pem'), c.cert); writeFileSync(path.join(sim, 'key.pem'), c.private);
  }
  const copias: Variante[] = process.env.SINCRONIZACION === '1' ? ['recibida', 'con_subidas'] : ['recibida'];
  for (const v of copias) {
    if (!existsSync(path.join(LAB, v))) throw new Error(`Falta la copia «${v}». Corre preparar_app.mjs con --sincronizacion.`);
    const limpia = path.join(LAB, `base_${v}.db`), app = path.join(LAB, v, 'out', 'main', 'index.js');
    if (existsSync(limpia) && statSync(limpia).mtimeMs > statSync(app).mtimeMs) continue;
    console.log(`Creando la base limpia de «${v}» (la primera vez tarda)…`);
    rmSync(limpia, { force: true });
    const lab = new Lab(v);
    try {
      await lab.iniciar();
      await lab.irAlLogin();
      await lab.pausa(3000);
      // En ambiente «development» la app crea pacientes de relleno: se marcan como sincronizados para que no entren a la cola.
      for (const [i, u] of (await lab.ipc<{ Id: string }[]>('get-users', { where: { UserId: null } })).entries()) await lab.ipc('update-user', u.Id, { UserId: `RELLENO-${i}` });
    } finally { await lab.cerrar(); }
    const local = path.join(LAB, v, 'medfull.db');
    if (readFileSync(local).length < 100_000) throw new Error(`La base de «${v}» quedó incompleta.`);
    copyFileSync(local, limpia);
  }
}
