// Gera um único arquivo HTML autocontido (CSS, JS e imagem embutidos)
// só para visualizar/compartilhar o layout. Não substitui o app real.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.dirname(fileURLToPath(import.meta.url)) + '/..';
const saida = process.argv[2] || raiz + '/demo/preview-unico.html';

let html = await fs.readFile(raiz + '/demo/index.html', 'utf8');
const css = await fs.readFile(raiz + '/public/css/style.css', 'utf8');
const js = await fs.readFile(raiz + '/public/js/app.js', 'utf8');
const img = await fs.readFile(raiz + '/public/img/censurado.jpg');

html = html
  .replace('<link rel="stylesheet" href="css/style.css">', `<style>\n${css}\n</style>`)
  .replace('<link rel="stylesheet" href="/css/style.css">', `<style>\n${css}\n</style>`)
  .replace('<script src="js/app.js" defer></script>', `<script>\n${js}\n</script>`)
  .replace('<script src="/js/app.js" defer></script>', `<script>\n${js}\n</script>`)
  .replaceAll('src="/img/censurado.jpg"', `src="data:image/jpeg;base64,${img.toString('base64')}"`)
  .replaceAll('src="img/censurado.jpg"', `src="data:image/jpeg;base64,${img.toString('base64')}"`)
  .replaceAll('href="privacidade.html"', 'href="#privacidade"')
  .replaceAll('href="/privacidade"', 'href="#privacidade"');

await fs.mkdir(path.dirname(saida), { recursive: true });
await fs.writeFile(saida, html);
console.log('Arquivo único gerado em ' + saida);
