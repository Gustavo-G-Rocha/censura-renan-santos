import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * O Railway não expõe SSL na rede interna (postgres.railway.internal), mas exige
 * na URL pública. PGSSL manda quando definido; fora isso a gente decide pelo host.
 */
export function sslPara(connectionString) {
  if (process.env.PGSSL === 'false') return false;
  if (process.env.PGSSL === 'true') return { rejectUnauthorized: false };
  try {
    const host = new URL(connectionString).hostname;
    if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.railway.internal')) {
      return false;
    }
  } catch {
    // URL ausente ou malformada: deixa o pg reclamar com a mensagem dele
  }
  return { rejectUnauthorized: false };
}

/**
 * Aplica db/schema.sql. É idempotente (tudo IF NOT EXISTS), então roda a cada
 * boot sem risco — assim o app nunca sobe contra um banco sem as tabelas.
 */
export async function garantirSchema(pool, { tentativas = 5, log = console } = {}) {
  const sql = await fs.readFile(path.join(__dirname, 'schema.sql'), 'utf8');

  for (let n = 1; n <= tentativas; n++) {
    try {
      await pool.query(sql);
      log.info('Schema verificado: tabelas em dia.');
      return true;
    } catch (err) {
      if (n === tentativas) throw err;
      const espera = n * 2000;
      log.warn(`Banco ainda não respondeu (${err.code || err.message}). Nova tentativa em ${espera / 1000}s.`);
      await new Promise((r) => setTimeout(r, espera));
    }
  }
  return false;
}
