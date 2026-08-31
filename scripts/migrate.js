import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSL === 'false' ? false : { rejectUnauthorized: false }
});

const sql = await fs.readFile(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8');

await client.connect();
await client.query(sql);
await client.end();

console.log('Schema aplicado com sucesso.');
