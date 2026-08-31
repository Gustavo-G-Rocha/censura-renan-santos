// Identificação do site. Fica num módulo só para o server e o gerador de
// preview nunca divergirem — já divergiram uma vez.

export const POLITICA_VERSAO = '2026-08-31';

export const META = Number(process.env.META_ASSINATURAS || 14000);

export const SITE = {
  titulo: 'Contra a Censura',
  dominio: process.env.SITE_URL || 'https://exemplo.com.br',
  responsavel: process.env.RESPONSAVEL || 'WILLIAN ROCHA',
  cnpj: process.env.RESPONSAVEL_DOC || '68.578.185/0001-50',
  encarregado: process.env.DPO_EMAIL || 'campanhawillrocha@gmail.com',
  tse: process.env.TSE_URL ||
    'https://divulgacandcontas.tse.jus.br/divulga/#/candidato/SUL/PR/20322002026/160002551172/2026/PR',
  meta: META,
  politicaVersao: POLITICA_VERSAO
};
