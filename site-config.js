// Identificação do site. Fica num módulo só para o server e o gerador de
// preview nunca divergirem — já divergiram uma vez.
//
// A identidade da campanha e a meta são FIXAS aqui de propósito, não lidas do
// ambiente. Quando eram variáveis de ambiente, um .env.example copiado inteiro
// para o painel do Railway sobrepôs os valores reais e o site publicado passou
// a exibir "Comitê Liberdade de Expressão", CNPJ 00.000.000/0001-00 e um e-mail
// de exemplo. Identificação de responsável em material eleitoral não é
// configuração de ambiente: é a mesma em qualquer lugar onde o site rodar.

export const POLITICA_VERSAO = '2026-08-31';

export const META = 14000;

export const SITE = {
  titulo: 'Contra a Censura',
  // Só o domínio varia por ambiente (local, preview, produção).
  dominio: process.env.SITE_URL || 'https://exemplo.com.br',
  responsavel: 'WILLIAN ROCHA',
  cnpj: '68.578.185/0001-50',
  encarregado: 'campanhawillrocha@gmail.com',
  tse: 'https://divulgacandcontas.tse.jus.br/divulga/#/candidato/SUL/PR/20322002026/160002551172/2026/PR',
  meta: META,
  politicaVersao: POLITICA_VERSAO
};
