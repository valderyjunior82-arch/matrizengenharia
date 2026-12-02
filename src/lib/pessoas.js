// Regras de conta e de acesso. Sem React e sem banco: o teste alcança.
// (A garantia de verdade será a RLS do banco; isto decide o que a tela oferece.)
import { ehEngenheiro } from './permissoes.js'
import { FUSO_HORAS, somarDias } from './datas.js'
import { dataCurta } from './formato.js'
import { PAPEIS_COM_OBRA, PAPEIS_DE_ACESSO } from './vocabulario.js'

export const normalizarEmail = (email) => String(email ?? '').trim().toLowerCase()

export const emailEmUso = (profiles, email) =>
  profiles.some((p) => normalizarEmail(p.email) === normalizarEmail(email))

// Bloqueado no Painel de admin tenta entrar (ou a sessão lembrada volta): esta frase.
export const MSG_CONTA_BLOQUEADA = 'Esta conta está bloqueada. Fale com o administrador.'

// Só o Engenheiro mexe no acesso dos outros, e ninguém mexe no próprio.
export const podeGerenciar = (quem, alvo) => ehEngenheiro(quem) && !!alvo && quem.id !== alvo.id

// Mestre e Cliente só entram nas obras marcadas; os outros perfis veem todas.
export const precisaDeObra = (role) => PAPEIS_COM_OBRA.includes(role)

// O que o perfil pode, numa linha, para quem está liberando a conta escolher certo.
export const DESCRICAO_DO_PAPEL = {
  Engenheiro: 'Vê e mexe em tudo, de todas as obras, inclusive o dinheiro e as pessoas.',
  Mestre: 'Lança o diário e pede material nas obras marcadas. Nunca vê dinheiro.',
  Financeiro: 'Vê e lança o dinheiro de todas as obras (notas, parcelas, Caixa geral, Cadastros). Não mexe no canteiro.',
  Contador: 'Só olha o dinheiro de todas as obras (Financeiro, DRE, Caixa geral). Não grava nada.',
  Cliente: 'Só olha as obras marcadas: frentes, prazo e o diário com fotos. Nunca vê dinheiro.',
}

// Na lista de Pessoas: em que obras a pessoa entra.
export const obrasDaPessoa = (p) => {
  if (p.role === 'Aguardando') return 'nenhuma obra'
  return precisaDeObra(p.role) ? p.obras.join(' · ') || 'nenhuma obra' : 'todas as obras'
}

// Liberar ou editar alguém: a mensagem do que está errado, ou null.
export function erroDeAcesso(role, obraIds) {
  if (!PAPEIS_DE_ACESSO.includes(role)) return 'Escolha o perfil.'
  if (precisaDeObra(role) && !obraIds?.length) return `Marque pelo menos uma obra para o ${role}.`
  return null
}

// Em quais obras a pessoa fica depois de salvar o acesso.
// atuais: as obras dela hoje · marcadas: o que a tela mandou · abertas: as que a tela oferece.
// Quem vê todas as obras (Engenheiro, Financeiro, Contador): os vínculos (ex.: obra que criou) não mudam.
// Obra concluída ou interna não aparece para marcar, então o vínculo antigo com ela fica
// e não conta como "obra do Mestre/Cliente".
export function obrasDoAcesso(atuais, role, marcadas, abertas) {
  if (!precisaDeObra(role)) return { erro: erroDeAcesso(role, []), obraIds: atuais }
  const escolhidas = [...new Set(marcadas)].filter((id) => abertas.includes(id))
  const fora = atuais.filter((id) => !abertas.includes(id))
  return { erro: erroDeAcesso(role, escolhidas), obraIds: [...fora, ...escolhidas] }
}

// ---------- Painel de admin ----------
// Situação na lista: Pendente (cadastrou antes do painel e ainda não foi liberado),
// Bloqueado (não entra e não lê nada) ou Ativo.
export function situacaoDaPessoa(p) {
  if (!p.ativo) return { texto: 'Bloqueado', nivel: 'critico' }
  if (p.role === 'Aguardando') return { texto: 'Pendente', nivel: 'atencao' }
  return { texto: 'Ativo', nivel: 'neutro' }
}

// Último acesso no fuso do engenheiro (UTC−4): "hoje", "ontem", "23/11" ou "nunca entrou".
export function ultimoAcessoTexto(iso, hoje) {
  if (!iso) return 'nunca entrou'
  const dia = new Date(Date.parse(iso) + FUSO_HORAS * 3600e3).toISOString().slice(0, 10)
  if (dia === hoje) return 'hoje'
  if (dia === somarDias(hoje, -1)) return 'ontem'
  return dataCurta(dia)
}

// Excluir pede o nome digitado: sem diferença de maiúscula nem de espaço sobrando.
const nomeLimpo = (s) => String(s ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
export const confirmaExclusao = (digitado, nome) => !!nomeLimpo(nome) && nomeLimpo(digitado) === nomeLimpo(nome)

// Quantos registros a pessoa lançou (a mesma lista que a função admin-usuarios confere no banco).
export function lancamentosDaPessoa(id, { registros = [], fotos = [], lancamentos = [], movimentos = [], frentes = [] }) {
  return [registros, fotos, lancamentos, movimentos].reduce((n, t) => n + t.filter((x) => x.autor_id === id).length, 0)
    + frentes.filter((f) => f.marcada_pronta_por === id).length
}

// A função admin-usuarios tem cópia destas duas frases e da lista de lancamentosDaPessoa (tests/admin-usuarios.mjs confere).
export const MSG_EMAIL_EM_USO = 'Já existe uma conta com este email. Se a criação caiu no meio, abra a pessoa na lista e use Redefinir senha.'

export const msgTemLancamentos = (nome, total) =>
  `${nome} tem ${total} ${total === 1 ? 'registro lançado' : 'registros lançados'} no app. Para não perder o histórico, bloqueie em vez de excluir.`
