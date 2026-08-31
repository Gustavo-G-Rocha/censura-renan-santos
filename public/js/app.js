/* Abaixo-assinado — comportamento do formulário e do contador */

const nf = new Intl.NumberFormat('pt-BR');
const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const form = document.getElementById('form-assinatura');
const recibo = document.getElementById('recibo');
const avisoGeral = document.getElementById('aviso-geral');
const contadores = document.querySelectorAll('[data-contador]');
const contagemTopo = document.getElementById('contagem-topo');
const tarjaDescricao = document.getElementById('tarja-descricao');

let meta = 50000;
let totalAtual = Number((contagemTopo?.textContent || '0').replace(/\D/g, '')) || 0;

// Modo demonstração: usado no preview estático, sem servidor por trás.
const modoDemo = document.body.dataset.demo === '1';

/* ---------- contador ---------- */

function pintar(valor) {
  const texto = nf.format(valor);
  contadores.forEach((el) => { el.textContent = texto; });
  if (contagemTopo) contagemTopo.textContent = texto;
  const pct = Math.min(100, (valor / meta) * 100);
  document.body.style.setProperty('--progresso', pct.toFixed(2) + '%');
  if (tarjaDescricao) {
    tarjaDescricao.textContent = `${texto} pessoas já assinaram, de uma meta de ${nf.format(meta)}.`;
  }
}

function animarAte(destino) {
  if (semMovimento || destino === 0) { pintar(destino); return; }
  const inicio = performance.now();
  const partida = 0;
  const duracao = 1400;
  function passo(agora) {
    const t = Math.min(1, (agora - inicio) / duracao);
    const suave = 1 - Math.pow(1 - t, 3);
    pintar(Math.round(partida + (destino - partida) * suave));
    if (t < 1) requestAnimationFrame(passo);
  }
  requestAnimationFrame(passo);
}

async function sincronizar() {
  if (modoDemo) return;
  try {
    const r = await fetch('/api/contador', { headers: { Accept: 'application/json' } });
    if (!r.ok) return;
    const dados = await r.json();
    meta = dados.meta || meta;
    if (dados.total !== totalAtual) {
      totalAtual = dados.total;
      pintar(totalAtual);
    }
  } catch { /* offline: mantém o valor renderizado pelo servidor */ }
}

/* ---------- máscara de telefone ---------- */

const telefone = document.getElementById('telefone');
telefone?.addEventListener('input', (e) => {
  let d = e.target.value.replace(/\D/g, '').slice(0, 11);
  if (d.length > 6) {
    const corte = d.length > 10 ? 7 : 6;
    e.target.value = `(${d.slice(0, 2)}) ${d.slice(2, corte)}-${d.slice(corte)}`;
  } else if (d.length > 2) {
    e.target.value = `(${d.slice(0, 2)}) ${d.slice(2)}`;
  } else {
    e.target.value = d;
  }
});

/* ---------- erros ---------- */

function limparErros() {
  avisoGeral.hidden = true;
  avisoGeral.textContent = '';
  form.querySelectorAll('[data-erro]').forEach((c) => c.removeAttribute('data-erro'));
  form.querySelectorAll('.erro').forEach((s) => { s.textContent = ''; });
  form.querySelectorAll('[aria-invalid]').forEach((i) => i.removeAttribute('aria-invalid'));
}

function mostrarErros(erros) {
  let primeiro = null;
  for (const [campo, mensagem] of Object.entries(erros)) {
    if (campo === 'geral') {
      avisoGeral.textContent = mensagem;
      avisoGeral.hidden = false;
      continue;
    }
    const input = form.elements[campo];
    if (!input) continue;
    input.setAttribute('aria-invalid', 'true');
    const bloco = input.closest('.campo');
    if (bloco) {
      bloco.setAttribute('data-erro', '');
      let span = bloco.querySelector('.erro');
      if (!span) {
        span = document.createElement('span');
        span.className = 'erro';
        bloco.appendChild(span);
      }
      span.textContent = mensagem;
    }
    if (!primeiro) primeiro = input;
  }
  (primeiro || avisoGeral).scrollIntoView({ block: 'center', behavior: semMovimento ? 'auto' : 'smooth' });
  primeiro?.focus({ preventScroll: true });
}

/* ---------- validação no navegador (espelha a do servidor) ---------- */

const DDDS = new Set([11,12,13,14,15,16,17,18,19,21,22,24,27,28,31,32,33,34,35,37,38,41,42,43,44,45,46,47,48,49,51,53,54,55,61,62,63,64,65,66,67,68,69,71,73,74,75,77,79,81,82,83,84,85,86,87,88,89,91,92,93,94,95,96,97,98,99]);
const RE_NOME = /^[A-Za-zÀ-ÖØ-öø-ÿ'´`^~-]+(?: [A-Za-zÀ-ÖØ-öø-ÿ'´`^~-]+)+$/;

function validarLocal(c) {
  const erros = {};
  const nome = c.nome.replace(/\s+/g, ' ').trim();
  if (nome.length < 5 || !RE_NOME.test(nome)) erros.nome = 'Escreva seu nome completo, como no documento.';
  if (c.cidade.trim().length < 2) erros.cidade = 'Informe sua cidade.';
  if (!c.uf) erros.uf = 'Selecione seu estado.';

  const d = c.telefone.replace(/\D/g, '');
  if ((d.length !== 10 && d.length !== 11) || !DDDS.has(Number(d.slice(0, 2))) ||
      (d.length === 11 && d[2] !== '9')) {
    erros.telefone = 'Telefone inválido. Use DDD + número.';
  }
  if (!c.aceite_lgpd) erros.aceite_lgpd = 'É preciso autorizar o uso dos dados para assinar.';
  return erros;
}

/* ---------- envio ---------- */

form?.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  limparErros();

  const botao = form.querySelector('.enviar');
  botao.disabled = true;
  botao.textContent = 'Registrando…';

  const corpo = {
    nome: form.nome.value,
    cidade: form.cidade.value,
    uf: form.uf.value,
    telefone: form.telefone.value,
    empresa: form.empresa.value,
    aceite_lgpd: form.aceite_lgpd.checked,
    // Caixa única: o mesmo aceite cobre o registro e o contato por WhatsApp,
    // e o rótulo do formulário diz as duas finalidades.
    aceite_contato: form.aceite_lgpd.checked
  };

  const errosLocais = validarLocal(corpo);
  if (Object.keys(errosLocais).length) {
    mostrarErros(errosLocais);
    botao.disabled = false;
    botao.textContent = 'Assinar o abaixo-assinado';
    return;
  }

  if (modoDemo) {
    totalAtual += 1;
    pintar(totalAtual);
    concluir(corpo.nome.trim().split(' ')[0], totalAtual);
    botao.disabled = false;
    botao.textContent = 'Assinar o abaixo-assinado';
    return;
  }

  try {
    const resposta = await fetch('/api/assinaturas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    });
    const dados = await resposta.json();

    if (!resposta.ok) {
      mostrarErros(dados.erros || { geral: 'Não foi possível registrar agora. Tente de novo.' });
      return;
    }

    meta = dados.meta || meta;
    totalAtual = dados.total ?? totalAtual + 1;
    pintar(totalAtual);
    concluir(dados.primeiroNome, totalAtual);
  } catch {
    mostrarErros({ geral: 'Sem conexão com o servidor. Verifique a internet e tente de novo.' });
  } finally {
    botao.disabled = false;
    botao.textContent = 'Assinar o abaixo-assinado';
  }
});

function concluir(primeiroNome, total) {
  form.hidden = true;
  recibo.hidden = false;

  document.getElementById('recibo-titulo').textContent =
    primeiroNome ? `Obrigado, ${primeiroNome}` : 'Assinatura registrada';
  document.getElementById('recibo-texto').textContent =
    `Sua assinatura é a de número ${nf.format(total)}.`;

  const url = location.origin + location.pathname;
  const texto = `Assinei o abaixo-assinado em defesa da liberdade de expressão. Já somos ${nf.format(total)}. Assine também: ${url}`;
  document.getElementById('compartilhar-whats').href =
    'https://wa.me/?text=' + encodeURIComponent(texto);

  document.getElementById('copiar-link').addEventListener('click', async (e) => {
    e.preventDefault();
    try {
      await navigator.clipboard.writeText(url);
      e.target.textContent = 'Link copiado';
    } catch {
      e.target.textContent = url;
    }
  });

  recibo.scrollIntoView({ block: 'center', behavior: semMovimento ? 'auto' : 'smooth' });
  recibo.setAttribute('tabindex', '-1');
  recibo.focus({ preventScroll: true });
  atualizarRecentes();
}

/* ---------- lista de assinaturas recentes ---------- */

async function atualizarRecentes() {
  try {
    const r = await fetch('/api/recentes');
    if (!r.ok) return;
    const { assinaturas } = await r.json();
    const lista = document.getElementById('lista-recentes');
    if (!assinaturas.length) return;
    lista.innerHTML = assinaturas
      .map((a) => `<li><span>${escapar(a.nome)}</span><span>${escapar(a.local)}</span></li>`)
      .join('');
  } catch { /* silencioso */ }
}

function escapar(s) {
  return String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ---------- início ---------- */

animarAte(totalAtual);
setInterval(sincronizar, 30_000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') sincronizar();
});
