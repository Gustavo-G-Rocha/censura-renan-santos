-- Abaixo-assinado :: schema PostgreSQL
-- Node 22 + Fastify + pg

CREATE TABLE IF NOT EXISTS assinaturas (
  id              BIGSERIAL PRIMARY KEY,
  nome            TEXT        NOT NULL,
  cidade          TEXT        NOT NULL,
  uf              CHAR(2)     NOT NULL,
  telefone        TEXT        NOT NULL,              -- E.164 sem o "+", ex.: 5541999998888
  telefone_hash   TEXT        NOT NULL,              -- SHA-256(telefone + PEPPER) para deduplicar
  aceite_lgpd     BOOLEAN     NOT NULL DEFAULT FALSE,
  aceite_contato  BOOLEAN     NOT NULL DEFAULT FALSE, -- consentimento separado p/ receber novidades
  politica_versao TEXT        NOT NULL,              -- versão da política aceita (prova de consentimento)
  ip              INET,
  user_agent      TEXT,
  criado_em       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  anonimizado_em  TIMESTAMPTZ                         -- preenchido quando o titular pede exclusão
);

-- Impede assinatura duplicada pelo mesmo telefone
CREATE UNIQUE INDEX IF NOT EXISTS assinaturas_telefone_hash_uk
  ON assinaturas (telefone_hash);

CREATE INDEX IF NOT EXISTS assinaturas_criado_em_idx
  ON assinaturas (criado_em DESC);

CREATE INDEX IF NOT EXISTS assinaturas_uf_idx
  ON assinaturas (uf);

-- Registro das solicitações de titular previstas na LGPD (art. 18)
CREATE TABLE IF NOT EXISTS solicitacoes_titular (
  id          BIGSERIAL PRIMARY KEY,
  tipo        TEXT        NOT NULL,   -- acesso | correcao | exclusao | revogacao
  telefone    TEXT,
  email       TEXT,
  mensagem    TEXT,
  atendida_em TIMESTAMPTZ,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
