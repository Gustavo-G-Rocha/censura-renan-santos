import pg from 'pg';

import { garantirSchema, sslPara } from '../db/ensure-schema.js';

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: sslPara(process.env.DATABASE_URL)
});

await garantirSchema(pool);
await pool.end();

console.log('Schema aplicado com sucesso.');
