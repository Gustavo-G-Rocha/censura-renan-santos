# Abaixo-assinado — "Uma tarja não é resposta"

Site de abaixo-assinado com contador em tempo real, formulário (nome, cidade,
estado, telefone), consentimento LGPD e política de privacidade.

Stack: **Node 22 + Fastify 5 + EJS + PostgreSQL** — o mesmo que você já usa no
site institucional, então sobe no Railway sem novidade.

## Estrutura

```
server.js                  API + renderização das páginas
db/schema.sql              tabelas assinaturas e solicitacoes_titular
scripts/migrate.js         aplica o schema
scripts/preview.js         gera demo/ estático (sem banco) para ver o layout
scripts/build-preview-single.js  junta tudo num HTML só
views/index.ejs            página do abaixo-assinado
views/privacidade.ejs      política de privacidade
public/css/style.css       folha de estilo única
public/js/app.js           máscara de telefone, validação, contador, envio
public/img/censurado.jpg   imagem da capa
```

## Subir no Railway

O repositório já vem com a configuração pronta:

```
railway.json    builder Nixpacks, start `npm start`, healthcheck em /healthz
nixpacks.toml   Node 22 e `npm ci --omit=dev`
.nvmrc          versão do Node para rodar local
package-lock.json  build reprodutível (o `npm ci` depende dele)
```

1. **New Project → Deploy from GitHub repo** e escolha este repositório
   (ou `railway init` + `railway up` pelo CLI).
2. **+ New → Database → PostgreSQL** no mesmo projeto. Ele injeta `DATABASE_URL`
   automaticamente no serviço da aplicação.
3. Em **Variables**, só `HASH_PEPPER` (`openssl rand -hex 32`) e `SITE_URL`.
   `DATABASE_URL` e `PORT` o Railway injeta sozinho. Responsável, CNPJ, e-mail
   de contato e meta ficam fixos em `site-config.js` — não são variáveis de
   ambiente, para um `.env` copiado inteiro não sobrepor a identificação da
   campanha no ar.
4. **Settings → Networking → Generate Domain** para expor o site.

Não existe passo de migração manual: o próprio `server.js` aplica o
`db/schema.sql` no boot, antes de aceitar tráfego (`db/ensure-schema.js`). O
schema é todo `CREATE ... IF NOT EXISTS`, então rodar a cada start não apaga nem
duplica nada. Se o banco ainda não estiver de pé, ele tenta 5 vezes com espera
crescente (~20s no total) e, se mesmo assim falhar, sobe e registra o erro no log
em vez de entrar em crash-loop.

O deploy só é marcado como saudável depois que `/healthz` responde, então uma
subida quebrada não derruba a versão que já está no ar.

`npm run db:migrate` continua existindo para rodar o schema à mão
(`railway run npm run db:migrate`), mas virou opcional.

### SSL

`db/ensure-schema.js` decide sozinho: desliga o SSL para `localhost` e para os
hosts `*.railway.internal` (a rede privada do Railway não usa SSL, e ela não
gasta egresso), e liga para a URL pública. `PGSSL=true|false` força o que você
quiser.

Local: `cp .env.example .env`, exporte as variáveis e `npm run dev`.

## O que você precisa preencher antes de publicar

| Onde | O quê |
|---|---|
| `views/index.ejs` | O parágrafo marcado com `[Descreva aqui o caso.]` — fatos, datas, decisão e fonte |
| `views/index.ejs` | A lista de pedidos, se quiser endereçar a um órgão específico |
| `site-config.js` | Nome e documento do responsável, e-mail de contato, meta |
| Variáveis de ambiente | `SITE_URL` e `HASH_PEPPER` |
| `views/privacidade.ejs` | Prazos de guarda, caso o seu cronograma seja outro |

O parágrafo dos fatos é o mais importante. Abaixo-assinado com data, número de
processo e link para a fonte é muito mais difícil de desqualificar — e te
protege se alguém questionar o conteúdo.

## Decisões de privacidade já embutidas

- **Consentimento único** (decisão do responsável pela campanha): uma caixa só
  cobre o registro da assinatura e o contato por WhatsApp, e o rótulo informa as
  duas finalidades. Vale saber o que se troca aqui: a LGPD (art. 8º, §4º) manda
  o consentimento ser vinculado a finalidades determinadas e anula autorização
  genérica, e condicionar a assinatura ao aceite de mensagens enfraquece
  justamente a base legal do envio. Voltar a separar é trocar uma caixa por duas
  em `views/index.ejs` e restaurar `form.aceite_contato.checked` em
  `public/js/app.js`.
- **Prova de consentimento**: IP, user-agent, data/hora e a versão da política
  aceita ficam gravados junto da assinatura.
- **Telefone nunca aparece em público**. A lista mostra só primeiro nome,
  inicial do sobrenome e cidade/UF.
- **Deduplicação por hash** (`SHA-256(telefone + HASH_PEPPER)`) com índice
  único: o mesmo celular não assina duas vezes.
- **Direitos do titular**: `POST /api/solicitacoes` registra pedidos de acesso,
  correção, exclusão e revogação; a coluna `anonimizado_em` marca quem já foi
  atendido (e some da lista pública).
- **Antifraude**: honeypot invisível + rate limit de 5 envios por IP a cada 10
  minutos.

## API

| Método | Rota | Retorno |
|---|---|---|
| `GET` | `/api/contador` | `{ total, meta, percentual }` |
| `GET` | `/api/recentes` | últimas 12 assinaturas já anonimizadas para exibição |
| `POST` | `/api/assinaturas` | `201` com `{ ok, total, primeiroNome }`; `422` erros; `409` telefone repetido |
| `POST` | `/api/solicitacoes` | registra pedido do titular (LGPD art. 18) |
| `GET` | `/healthz` | health check do Railway |

## Preview sem banco

```bash
npm install
node scripts/preview.js                # gera demo/
node scripts/build-preview-single.js   # gera demo/preview-unico.html
```

No preview o formulário funciona em modo demonstração: valida os campos e
simula o registro, sem salvar nada.

## Próximos passos que valem a pena

- Página `/lista` paginada com todas as assinaturas públicas.
- Exportação em PDF da lista final para entrega formal (dá para reaproveitar o
  gerador que você já tem no AEVIAS).
- Mapa de calor por UF usando o índice `assinaturas_uf_idx`.
- Confirmação por WhatsApp/SMS antes de contar a assinatura, se a campanha
  crescer e virar alvo de bots.
