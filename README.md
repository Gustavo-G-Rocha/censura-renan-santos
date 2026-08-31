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
railway.json    builder Nixpacks, migração automática, healthcheck em /healthz
nixpacks.toml   Node 22 e `npm ci --omit=dev`
.nvmrc          versão do Node para rodar local
package-lock.json  build reprodutível (o `npm ci` depende dele)
```

1. **New Project → Deploy from GitHub repo** e escolha este repositório
   (ou `railway init` + `railway up` pelo CLI).
2. **+ New → Database → PostgreSQL** no mesmo projeto. Ele injeta `DATABASE_URL`
   automaticamente no serviço da aplicação.
3. Em **Variables**, preencha o que está no `.env.example` — principalmente
   `HASH_PEPPER` (`openssl rand -hex 32`), `META_ASSINATURAS`, `SITE_URL`,
   `RESPONSAVEL`, `RESPONSAVEL_DOC` e `DPO_EMAIL`. `PORT` o Railway injeta sozinho.
4. **Settings → Networking → Generate Domain** para expor o site.

A migração roda sozinha: o `preDeployCommand` do `railway.json` executa
`npm run db:migrate` antes de cada deploy subir. O `db/schema.sql` é todo
`CREATE ... IF NOT EXISTS`, então rodar de novo não apaga nem duplica nada — e
se a migração falhar, o deploy é abortado e a versão anterior continua no ar.

O deploy só é marcado como saudável depois que `/healthz` responde, então uma
subida quebrada também não derruba o que já está publicado.

> Se preferir rodar à mão em vez do automático: `railway run npm run db:migrate`
> pelo CLI, ou cole o conteúdo de `db/schema.sql` na aba **Data** do PostgreSQL
> no painel do Railway.

Local: `cp .env.example .env`, exporte as variáveis e `npm run dev`.

## O que você precisa preencher antes de publicar

| Onde | O quê |
|---|---|
| `views/index.ejs` | O parágrafo marcado com `[Descreva aqui o caso.]` — fatos, datas, decisão e fonte |
| `views/index.ejs` | A lista de pedidos, se quiser endereçar a um órgão específico |
| Variáveis de ambiente | Nome e documento do responsável, e-mail do DPO, meta e domínio |
| `views/privacidade.ejs` | Prazos de guarda, caso o seu cronograma seja outro |

O parágrafo dos fatos é o mais importante. Abaixo-assinado com data, número de
processo e link para a fonte é muito mais difícil de desqualificar — e te
protege se alguém questionar o conteúdo.

## Decisões de privacidade já embutidas

- **Consentimento separado**: assinar é uma coisa, receber WhatsApp é outra
  caixinha. Sem isso, disparo em massa para a lista vira problema.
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
