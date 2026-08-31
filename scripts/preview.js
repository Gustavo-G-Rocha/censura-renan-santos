// Gera uma versão estática (demo/) só para visualizar o layout sem banco.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ejs from 'ejs';

import { SITE as site } from '../site-config.js';

const raiz = path.dirname(fileURLToPath(import.meta.url)) + '/..';

const ufs = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];

const recentes = [
  { nome: 'Gustavo R.', local: 'Curitiba — PR' },
  { nome: 'Marina S.', local: 'Belo Horizonte — MG' },
  { nome: 'Ana Paula F.', local: 'Recife — PE' },
  { nome: 'Ricardo M.', local: 'Porto Alegre — RS' },
  { nome: 'Juliana C.', local: 'São Paulo — SP' },
  { nome: 'Felipe A.', local: 'Goiânia — GO' },
  { nome: 'Beatriz L.', local: 'Manaus — AM' },
  { nome: 'Otávio N.', local: 'Florianópolis — SC' }
];

await fs.mkdir(raiz + '/demo', { recursive: true });

const index = await ejs.renderFile(raiz + '/views/index.ejs', { site, total: 21473, recentes, ufs, demo: true });
const privacidade = await ejs.renderFile(raiz + '/views/privacidade.ejs', { site });
const politica = await ejs.renderFile(raiz + '/views/politica.ejs', { site });

const paraDemo = (html) => html
  .replaceAll('href="/privacidade"', 'href="privacidade.html"')
  .replaceAll('href="/politica"', 'href="politica.html"')
  .replaceAll('href="/#assinar"', 'href="index.html#assinar"')
  .replaceAll('href="/"', 'href="index.html"');

await fs.writeFile(raiz + '/demo/index.html', paraDemo(index));
await fs.writeFile(raiz + '/demo/privacidade.html', paraDemo(privacidade));
await fs.writeFile(raiz + '/demo/politica.html', paraDemo(politica));

await fs.cp(raiz + '/public/css', raiz + '/demo/css', { recursive: true });
await fs.cp(raiz + '/public/js', raiz + '/demo/js', { recursive: true });
await fs.cp(raiz + '/public/img', raiz + '/demo/img', { recursive: true });

console.log('Preview gerado em demo/index.html');
