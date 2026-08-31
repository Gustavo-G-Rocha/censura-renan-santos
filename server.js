import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import fastifyFormbody from '@fastify/formbody';
import fastifyRateLimit from '@fastify/rate-limit';
import fastifyView from '@fastify/view';
import ejs from 'ejs';
import pg from 'pg';

import { garantirSchema, sslPara } from './db/ensure-schema.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PORT = Number(process.env.PORT || 3000);
const META = Number(process.env.META_ASSINATURAS || 50000);
const PEPPER = process.env.HASH_PEPPER || 'troque-este-valor-em-producao';
const POLITICA_VERSAO = '2026-08-31';

const SITE = {
  titulo: 'Assine contra a censura',
  dominio: process.env.SITE_URL || 'https://exemplo.com.br',
  responsavel: process.env.RESPONSAVEL || 'Comitê Liberdade de Expressão',
  cnpj: process.env.RESPONSAVEL_DOC || '00.000.000/0001-00',
  encarregado: process.env.DPO_EMAIL || 'privacidade@exemplo.com.br',
  meta: META,
  politicaVersao: POLITICA_VERSAO
};

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: sslPara(process.env.DATABASE_URL),
  max: 10
});

/* ------------------------------------------------------------------ */
/* Validação                                                           */
/* ------------------------------------------------------------------ */

const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG',
  'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];

const DDDS = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38,
  41, 42, 43, 44, 45, 46, 47, 48, 49, 51, 53, 54, 55, 61, 62, 63, 64, 65, 66, 67, 68,
  69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87, 88, 89, 91, 92, 93, 94, 95,
  96, 97, 98, 99
]);

const RE_NOME = /^[A-Za-zÀ-ÖØ-öø-ÿ'´`^~-]+(?: [A-Za-zÀ-ÖØ-öø-ÿ'´`^~-]+)+$/;

function limpar(valor, max = 120) {
  return String(valor ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function normalizarTelefone(bruto) {
  let d = String(bruto ?? '').replace(/\D/g, '');
  if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
  if (d.length !== 10 && d.length !== 11) return null;
  if (!DDDS.has(Number(d.slice(0, 2)))) return null;
  if (d.length === 11 && d[2] !== '9') return null;
  if (d.length === 10 && Number(d[2]) < 2) return null;
  if (/^(\d)\1+$/.test(d.slice(2))) return null; // 999999999
  return '55' + d;
}

function hashTelefone(telefone) {
  return crypto.createHash('sha256').update(telefone + PEPPER).digest('hex');
}

function validar(body) {
  const erros = {};

  const nome = limpar(body.nome, 120);
  if (nome.length < 5 || !RE_NOME.test(nome)) {
    erros.nome = 'Escreva seu nome completo, como no documento.';
  }

  const cidade = limpar(body.cidade, 80);
  if (cidade.length < 2) erros.cidade = 'Informe sua cidade.';

  const uf = limpar(body.uf, 2).toUpperCase();
  if (!UFS.includes(uf)) erros.uf = 'Selecione seu estado.';

  const telefone = normalizarTelefone(body.telefone);
  if (!telefone) erros.telefone = 'Telefone inválido. Use DDD + número.';

  const aceiteLgpd = body.aceite_lgpd === true || body.aceite_lgpd === 'on' || body.aceite_lgpd === 'true';
  if (!aceiteLgpd) erros.aceite_lgpd = 'É preciso autorizar o uso dos dados para assinar.';

  const aceiteContato = body.aceite_contato === true || body.aceite_contato === 'on' || body.aceite_contato === 'true';

  return { erros, dados: { nome, cidade, uf, telefone, aceiteLgpd, aceiteContato } };
}

/* ------------------------------------------------------------------ */
/* Consultas                                                           */
/* ------------------------------------------------------------------ */

let cacheTotal = { valor: 0, em: 0 };

async function contarAssinaturas() {
  if (Date.now() - cacheTotal.em < 10_000) return cacheTotal.valor;
  const { rows } = await pool.query('SELECT COUNT(*)::int AS total FROM assinaturas');
  cacheTotal = { valor: rows[0].total, em: Date.now() };
  return cacheTotal.valor;
}

async function assinaturasRecentes(limite = 12) {
  const { rows } = await pool.query(
    `SELECT nome, cidade, uf, criado_em
       FROM assinaturas
      WHERE anonimizado_em IS NULL
      ORDER BY criado_em DESC
      LIMIT $1`,
    [limite]
  );
  // Publicamos só primeiro nome + inicial do sobrenome + cidade/UF
  return rows.map((r) => {
    const partes = r.nome.split(' ');
    const sobrenome = partes.length > 1 ? ` ${partes[partes.length - 1][0]}.` : '';
    return {
      nome: partes[0] + sobrenome,
      local: `${r.cidade} — ${r.uf}`,
      quando: r.criado_em
    };
  });
}

/* ------------------------------------------------------------------ */
/* App                                                                 */
/* ------------------------------------------------------------------ */

const app = Fastify({
  logger: true,
  trustProxy: true,
  bodyLimit: 32 * 1024
});

await app.register(fastifyFormbody);
await app.register(fastifyRateLimit, {
  global: false,
  max: 5,
  timeWindow: '10 minutes'
});
await app.register(fastifyStatic, {
  root: path.join(__dirname, 'public'),
  prefix: '/',
  maxAge: '7d'
});
await app.register(fastifyView, {
  engine: { ejs },
  root: path.join(__dirname, 'views')
});

app.addHook('onSend', async (_req, reply) => {
  reply.header('X-Content-Type-Options', 'nosniff');
  reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  reply.header('X-Frame-Options', 'DENY');
});

app.get('/', async (_req, reply) => {
  const [total, recentes] = await Promise.all([contarAssinaturas(), assinaturasRecentes()]);
  return reply.view('index.ejs', { site: SITE, total, recentes, ufs: UFS });
});

app.get('/privacidade', async (_req, reply) => reply.view('privacidade.ejs', { site: SITE }));

app.get('/api/contador', async () => {
  const total = await contarAssinaturas();
  return { total, meta: META, percentual: Math.min(100, (total / META) * 100) };
});

app.get('/api/recentes', async () => ({ assinaturas: await assinaturasRecentes() }));

app.post('/api/assinaturas', {
  config: { rateLimit: { max: 5, timeWindow: '10 minutes' } }
}, async (req, reply) => {
  // Honeypot: campo invisível preenchido = robô
  if (limpar(req.body?.empresa)) {
    return reply.code(202).send({ ok: true, total: await contarAssinaturas() });
  }

  const { erros, dados } = validar(req.body || {});
  if (Object.keys(erros).length) {
    return reply.code(422).send({ ok: false, erros });
  }

  try {
    await pool.query(
      `INSERT INTO assinaturas
        (nome, cidade, uf, telefone, telefone_hash, aceite_lgpd, aceite_contato,
         politica_versao, ip, user_agent)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        dados.nome, dados.cidade, dados.uf, dados.telefone, hashTelefone(dados.telefone),
        dados.aceiteLgpd, dados.aceiteContato, POLITICA_VERSAO,
        req.ip, limpar(req.headers['user-agent'], 300)
      ]
    );
  } catch (err) {
    if (err.code === '23505') {
      return reply.code(409).send({
        ok: false,
        erros: { telefone: 'Este telefone já assinou. Obrigado por apoiar!' }
      });
    }
    req.log.error(err);
    return reply.code(500).send({
      ok: false,
      erros: { geral: 'Não foi possível registrar agora. Tente de novo em instantes.' }
    });
  }

  cacheTotal.em = 0;
  const total = await contarAssinaturas();
  return reply.code(201).send({ ok: true, total, meta: META, primeiroNome: dados.nome.split(' ')[0] });
});

// Pedido de exclusão / revogação de consentimento (LGPD art. 18)
app.post('/api/solicitacoes', {
  config: { rateLimit: { max: 3, timeWindow: '1 hour' } }
}, async (req, reply) => {
  const tipo = limpar(req.body?.tipo, 20);
  if (!['acesso', 'correcao', 'exclusao', 'revogacao'].includes(tipo)) {
    return reply.code(422).send({ ok: false, erro: 'Tipo de solicitação inválido.' });
  }
  await pool.query(
    'INSERT INTO solicitacoes_titular (tipo, telefone, email, mensagem) VALUES ($1,$2,$3,$4)',
    [tipo, normalizarTelefone(req.body?.telefone), limpar(req.body?.email, 120), limpar(req.body?.mensagem, 500)]
  );
  return { ok: true };
});

app.get('/healthz', async () => ({ ok: true }));

// Garante as tabelas antes de aceitar tráfego. Sem isso, um banco recém-criado
// deixa o app subir "saudável" e devolver 500 na primeira visita.
try {
  await garantirSchema(pool, { log: app.log });
} catch (err) {
  app.log.error({ err }, 'Falha ao aplicar o schema. O app sobe, mas as páginas que leem o banco vão falhar.');
}

app.listen({ port: PORT, host: '0.0.0.0' }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});
