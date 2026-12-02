// ============================================================
// CAMADA DE DADOS — versão com os dados de exemplo (USAR_MOCK = true).
// A versão de verdade é dadosBanco.js; dados.js escolhe uma das duas.
// As duas têm as MESMAS funções, com o mesmo { data, erro }: os testes
// automáticos (tests/) rodam esta, sem internet.
// ============================================================
import { hoje } from './config.js'
import { daObra, obrasDoSeletor, obrasVisiveis } from './escopo.js'
import {
  confirmaExclusao, emailEmUso, erroDeAcesso, lancamentosDaPessoa, MSG_CONTA_BLOQUEADA, MSG_EMAIL_EM_USO, msgTemLancamentos, normalizarEmail, obrasDoAcesso, podeGerenciar,
} from './pessoas.js'
import { CAMPOS_CONTRATO, CAMPOS_FRENTE, CAMPOS_OBRA, paraDinheiro, validar } from './formularios.js'
import { camposDaFrente, frenteTemRegistros, MSG_FRENTE_COM_REGISTROS, MSG_FRENTE_DE_OUTRA_OBRA, podeEditarFrente, podeMarcarPronta } from './frentes.js'
import { codigoEmUso, erroAoRemover, MSG_OBRA_COM_REGISTROS, obraTemRegistros, podeEntrarNaObra } from './obras.js'
import { ehEngenheiro, lancaNoCanteiro, mexeDinheiro, podeEditarRegistro } from './permissoes.js'
import { caminhoFoto, camposDoRegistro, frenteAposAvanco, mexeNaFrente } from './diario.js'
import { camposDoMaterial, erroAoMudarSituacao, materialTemNota, MSG_MATERIAL_COM_NOTA } from './materiais.js'
import { camposDaNota, camposDaParcela, camposDoMovimento, camposDoRecebimento, erroValorDoContrato, MSG_CONTRATO_COM_PAGAMENTO, pagoDoContrato } from './financeiro.js'
import { camposDoFornecedor, fornecedoresDe, juntarFornecedores, MSG_NOME_EM_USO, nomeEmUso } from './fornecedores.js'
import {
  mockProfiles, mockSenhas, SENHA_DE_TESTE, mockObras, mockMembros, mockFrentes, mockContratos,
  mockRegistros, mockFotos, mockMateriais, mockLancamentos, mockMovimentosBanco, mockFornecedores,
} from './mockData.js'

// Cópia de trabalho: as ações (aprovar, marcar entregue…) mexem nela, e a
// tela vê o efeito enquanto o app estiver aberto. Recarregar a página zera.
const db = structuredClone({
  profiles: mockProfiles, senhas: mockSenhas, obras: mockObras, membros: mockMembros, frentes: mockFrentes,
  contratos: mockContratos, registros: mockRegistros, fotos: mockFotos,
  materiais: mockMateriais, lancamentos: mockLancamentos, movimentos: mockMovimentosBanco, fornecedores: mockFornecedores,
})

let obraAtualId = null
export function definirObraAtual(id) {
  obraAtualId = id
}

function exigirObra() {
  if (!obraAtualId) throw new Error('Escolha uma obra no topo da tela.')
  return obraAtualId
}

// Uma pausa curta no mock, para o "carregando" aparecer como vai aparecer de verdade.
const pausa = () => new Promise((ok) => setTimeout(ok, 120))

async function responder(fn) {
  await pausa()
  try {
    return { data: structuredClone(fn()), erro: null }
  } catch (e) {
    return { data: null, erro: e.message }
  }
}

const nomeDe = (profileId) => db.profiles.find((p) => p.id === profileId)?.nome ?? '—'
const comAutor = (lista) => lista.map((x) => ({ ...x, autor_nome: nomeDe(x.autor_id) }))

// ---------- sessão (no mock, email e senha conferidos aqui; no banco, supabase.auth) ----------
// Só no mock: as contas de exemplo e a senha de teste, para o rodapé do login.
export const contasDeExemplo = () =>
  ({ contas: db.profiles.map(({ nome, email, role }) => ({ nome, email, role })), senha: SENHA_DE_TESTE })

// Conta desativada (ou que sumiu no F5 do mock) devolve null: volta ao login.
export const obterPerfil = async (id) => {
  const p = db.profiles.find((x) => x.id === id)
  return p?.ativo ? structuredClone(p) : null
}

// No mock, a sessão é o id que o SessaoContext guardou no navegador.
export const retomarSessao = (idGuardado) => (idGuardado ? obterPerfil(idGuardado) : Promise.resolve(null))
export const sairDaConta = async () => {}

export const entrar = ({ email, senha }) => responder(() => {
  const p = db.profiles.find((x) => normalizarEmail(x.email) === normalizarEmail(email))
  if (!p || db.senhas[p.id] !== senha) throw new Error('Email ou senha errados.')
  if (!p.ativo) throw new Error(MSG_CONTA_BLOQUEADA)
  return p
})

// ---------- obras ----------
// Todas as obras que a pessoa enxerga (o Engenheiro vê também a interna "Empresa").
export const listarObras = (profile) => responder(() => obrasVisiveis(db.obras, db.membros, profile))

function exigirEngenheiro(quem, oQue = 'cadastra obras') {
  if (!ehEngenheiro(quem)) throw new Error(`Só o Engenheiro ${oQue}.`)
}

// Dinheiro: o Engenheiro e o Financeiro gravam; o Contador só olha (a RLS recusa do mesmo jeito).
function exigirDinheiro(quem, oQue) {
  if (!mexeDinheiro(quem)) throw new Error(`Sua conta não ${oQue}.`)
}

function obraDoCadastro(id) {
  const o = db.obras.find((x) => x.id === id && !x.interna)
  if (!o) throw new Error('Obra não encontrada.')
  return o
}

const obraIdsDe = (profileId) => db.membros.filter((m) => m.profile_id === profileId).map((m) => m.obra_id)

// Nova obra (id = null) ou edição. Quem cria entra nela.
export const salvarObra = (quem, id, valores) => responder(() => {
  exigirEngenheiro(quem)
  if (Object.keys(validar(CAMPOS_OBRA, valores)).length) throw new Error('Confira os campos marcados.')
  if (codigoEmUso(db.obras, valores.codigo, id)) throw new Error('Já existe uma obra com este código. Escolha outro.')
  const campos = Object.fromEntries(CAMPOS_OBRA.map((c) => [c.nome, String(valores[c.nome] ?? '').trim() || null]))
  campos.codigo = campos.codigo.toUpperCase()
  if (id) return Object.assign(obraDoCadastro(id), campos)
  const o = { id: crypto.randomUUID(), ...campos, interna: false }
  db.obras.push(o)
  db.membros.push({ id: crypto.randomUUID(), obra_id: o.id, profile_id: quem.id })
  return o
})

export const excluirObra = (quem, id) => responder(() => {
  exigirEngenheiro(quem)
  obraDoCadastro(id)
  const { frentes, contratos, registros, fotos, materiais, lancamentos } = db
  if (obraTemRegistros(id, { frentes, contratos, registros, fotos, materiais, lancamentos })) throw new Error(MSG_OBRA_COM_REGISTROS)
  db.obras = db.obras.filter((o) => o.id !== id)
  db.membros = db.membros.filter((m) => m.obra_id !== id)
  return { id }
})

export const adicionarNaObra = (quem, obraId, profileId) => responder(() => {
  exigirEngenheiro(quem)
  obraDoCadastro(obraId)
  const p = db.profiles.find((x) => x.id === profileId)
  if (!p || !podeEntrarNaObra(p, obraIdsDe(profileId), obraId)) throw new Error('Esta pessoa não pode ser adicionada a esta obra.')
  db.membros.push({ id: crypto.randomUUID(), obra_id: obraId, profile_id: profileId })
  return { obraId, profileId }
})

export const removerDaObra = (quem, obraId, profileId) => responder(() => {
  exigirEngenheiro(quem)
  const p = db.profiles.find((x) => x.id === profileId)
  if (!p) throw new Error('Pessoa não encontrada.')
  const abertas = obrasDoSeletor(db.obras).map((o) => o.id)
  const erro = erroAoRemover(p, obraIdsDe(profileId).filter((id) => abertas.includes(id)), obraId)
  if (erro) throw new Error(erro)
  db.membros = db.membros.filter((m) => !(m.obra_id === obraId && m.profile_id === profileId))
  return { obraId, profileId }
})

// ---------- frentes ----------
export const listarFrentes = () => responder(() => daObra(db.frentes, exigirObra()))
// Só id, serviço e ambiente (no banco, a função nomes_das_frentes; o Contador não lê frentes).
export const listarNomesDasFrentes = () => responder(() =>
  daObra(db.frentes, exigirObra()).map(({ id, servico, ambiente }) => ({ id, servico, ambiente })))

export const obterFrente = (id) => responder(() => {
  const f = daObra(db.frentes, exigirObra()).find((x) => x.id === id)
  if (!f) throw new Error('Esta frente não é da obra escolhida.')
  return { ...f, marcada_pronta_por_nome: f.marcada_pronta_por ? nomeDe(f.marcada_pronta_por) : null }
})

function frenteDaObra(id) {
  const f = daObra(db.frentes, exigirObra()).find((x) => x.id === id)
  if (!f) throw new Error('Esta frente não é da obra escolhida.')
  return f
}

// Nova frente (id = null) ou edição. A obra é sempre a escolhida no topo.
export const salvarFrente = (quem, id, valores) => responder(() => {
  exigirEngenheiro(quem, 'cadastra e edita frentes')
  const anterior = id ? frenteDaObra(id) : null
  if (anterior && !podeEditarFrente(anterior)) throw new Error('Esta frente aguarda aprovação. Aprove ou devolva antes de editar.')
  if (Object.keys(validar(CAMPOS_FRENTE, valores)).length) throw new Error('Confira os campos marcados.')
  if (anterior) return Object.assign(anterior, camposDaFrente(valores, anterior, hoje()))
  const f = {
    id: crypto.randomUUID(), obra_id: exigirObra(), ultimo_avanco_em: null,
    marcada_pronta_por: null, marcada_pronta_em: null, comentario_devolucao: null,
    ...camposDaFrente(valores, null, hoje()),
  }
  db.frentes.push(f)
  return f
})

export const excluirFrente = (quem, id) => responder(() => {
  exigirEngenheiro(quem, 'exclui frentes')
  frenteDaObra(id)
  const { registros, fotos, materiais, contratos, lancamentos } = db
  if (frenteTemRegistros(id, { registros, fotos, materiais, contratos, lancamentos })) throw new Error(MSG_FRENTE_COM_REGISTROS)
  db.frentes = db.frentes.filter((f) => f.id !== id)
  return { id }
})

export const aprovarFrente = (quem, id) => responder(() => {
  exigirEngenheiro(quem, 'aprova frentes')
  const f = frenteDaObra(id)
  if (f.situacao !== 'Aguardando aprovação') throw new Error('Esta frente não está aguardando aprovação.')
  Object.assign(f, { situacao: 'Concluída', percentual: 100, data_conclusao: hoje(), comentario_devolucao: null })
  return f
})

export const devolverFrente = (quem, id, comentario) => responder(() => {
  exigirEngenheiro(quem, 'devolve frentes')
  if (!comentario?.trim()) throw new Error('Escreva o motivo da devolução.')
  const f = frenteDaObra(id)
  if (f.situacao !== 'Aguardando aprovação') throw new Error('Esta frente não está aguardando aprovação.')
  Object.assign(f, { situacao: 'Em andamento', comentario_devolucao: comentario.trim(), marcada_pronta_por: null, marcada_pronta_em: null })
  return f
})

export const marcarFrentePronta = (quem, id) => responder(() => {
  if (!lancaNoCanteiro(quem)) throw new Error('Sua conta não pode marcar frentes como prontas.')
  const f = frenteDaObra(id)
  if (!podeMarcarPronta(f)) throw new Error('Esta frente já está pronta.')
  Object.assign(f, { situacao: 'Aguardando aprovação', marcada_pronta_por: quem.id, marcada_pronta_em: new Date().toISOString() })
  return f
})

// ---------- diário e fotos ----------
export const listarRegistros = () => responder(() => comAutor(daObra(db.registros, exigirObra())))
export const listarFotos = () => responder(() => comAutor(daObra(db.fotos, exigirObra())))

function registroDaObra(id) {
  const r = daObra(db.registros, exigirObra()).find((x) => x.id === id)
  if (!r) throw new Error('Este registro não é da obra escolhida.')
  return r
}

// Mesmo contrato do banco. No mock a foto não sobe: guarda o link de prévia que a tela criou ({ previa }).
export const salvarRegistro = (quem, id, tipo, valores, fotos = []) => responder(() => {
  if (!lancaNoCanteiro(quem)) throw new Error('Sua conta não pode lançar no diário.')
  const anterior = id ? registroDaObra(id) : null
  if (anterior && !podeEditarRegistro(quem, anterior, hoje())) throw new Error('Este registro não pode mais ser editado por você.')
  const { campos, erro } = camposDoRegistro(anterior?.tipo ?? tipo, anterior ? { ...valores, frente_id: anterior.frente_id } : valores)
  if (erro) throw new Error(erro)
  const ambiente = campos.frente_id ? frenteDaObra(campos.frente_id).ambiente : null
  const mexe = mexeNaFrente(anterior, campos)
  const r = anterior
    ? Object.assign(anterior, { texto: campos.texto, percentual_novo: campos.percentual_novo })
    : { id: crypto.randomUUID(), obra_id: exigirObra(), data: hoje(), autor_id: quem.id, ...campos }
  if (!anterior) db.registros.push(r)
  if (mexe) db.frentes = db.frentes.map((f) => frenteAposAvanco(f, r))
  for (const foto of fotos) {
    const fotoId = crypto.randomUUID()
    db.fotos.push({
      id: fotoId, obra_id: r.obra_id, registro_id: r.id, frente_id: r.frente_id, ambiente, data: r.data,
      caminho: caminhoFoto(r.obra_id, r.data, fotoId), url: foto.previa ?? null, autor_id: quem.id,
    })
  }
  return r
})

export const excluirRegistro = (quem, id) => responder(() => {
  const r = registroDaObra(id)
  if (!podeEditarRegistro(quem, r, hoje())) throw new Error('Este registro não pode mais ser apagado por você.')
  db.registros = db.registros.filter((x) => x.id !== id)
  db.fotos = db.fotos.filter((f) => f.registro_id !== id)
  return { id }
})

// ---------- materiais ----------
export const listarMateriais = () => responder(() => daObra(db.materiais, exigirObra()))

function materialDaObra(id) {
  const m = daObra(db.materiais, exigirObra()).find((x) => x.id === id)
  if (!m) throw new Error('Este material não é da obra escolhida.')
  return m
}

export const salvarMaterial = (quem, id, valores) => responder(() => {
  if (id) exigirEngenheiro(quem, 'edita materiais')
  const atual = id ? materialDaObra(id) : null
  const { campos, erro } = camposDoMaterial(quem, valores, atual)
  if (erro) throw new Error(erro)
  // Espelho da chave dupla do banco (frente_id, obra_id).
  if (campos.frente_id && !daObra(db.frentes, exigirObra()).some((f) => f.id === campos.frente_id)) throw new Error(MSG_FRENTE_DE_OUTRA_OBRA)
  if (atual) return Object.assign(atual, campos)
  const m = { id: crypto.randomUUID(), obra_id: exigirObra(), ...campos }
  db.materiais.push(m)
  return m
})

export const excluirMaterial = (quem, id) => responder(() => {
  exigirEngenheiro(quem, 'exclui materiais')
  materialDaObra(id)
  if (materialTemNota(id, db.lancamentos)) throw new Error(MSG_MATERIAL_COM_NOTA)
  db.materiais = db.materiais.filter((m) => m.id !== id)
  return { id }
})

export const mudarSituacaoMaterial = (quem, id, situacao) => responder(() => {
  const m = materialDaObra(id)
  const erro = erroAoMudarSituacao(quem, m, situacao)
  if (erro) throw new Error(erro)
  m.situacao = situacao
  return m
})

// ---------- dinheiro (Engenheiro e Financeiro gravam, o Contador só lê) ----------
export const listarContratos = () => responder(() => daObra(db.contratos, exigirObra()))
export const listarLancamentos = () => responder(() => daObra(db.lancamentos, exigirObra()))

// Um contrato por frente (é dele que sai o "falta pagar" do empreiteiro). Com `id`, edita.
function contratoDaObra(id) {
  const c = daObra(db.contratos, exigirObra()).find((x) => x.id === id)
  if (!c) throw new Error('Este contrato não é da obra escolhida.')
  return c
}

export const salvarContrato = (quem, frenteId, valores, id) => responder(() => {
  exigirDinheiro(quem, 'cadastra contratos')
  if (Object.keys(validar(CAMPOS_CONTRATO, valores)).length) throw new Error('Confira os campos marcados.')
  const campos = {
    empreiteiro: valores.empreiteiro.trim(), valor_contratado: paraDinheiro(valores.valor_contratado),
    observacao: String(valores.observacao ?? '').trim() || null,
  }
  if (id) {
    const c = contratoDaObra(id)
    const erro = erroValorDoContrato(campos.valor_contratado, pagoDoContrato(id, db.lancamentos))
    if (erro) throw new Error(erro)
    return Object.assign(c, campos)
  }
  const f = frenteDaObra(frenteId)
  if (db.contratos.some((c) => c.frente_id === f.id)) throw new Error('Esta frente já tem contrato.')
  const c = { id: crypto.randomUUID(), obra_id: f.obra_id, frente_id: f.id, ...campos }
  db.contratos.push(c)
  return c
})

export const excluirContrato = (quem, id) => responder(() => {
  exigirDinheiro(quem, 'exclui contratos')
  contratoDaObra(id)
  // No banco, a chave estrangeira das notas recusa do mesmo jeito.
  if (db.lancamentos.some((l) => l.contrato_empreiteiro_id === id)) throw new Error(MSG_CONTRATO_COM_PAGAMENTO)
  db.contratos = db.contratos.filter((c) => c.id !== id)
  return { id }
})

export const marcarParcelaRecebida = (quem, id, valores) => responder(() => {
  exigirDinheiro(quem, 'marca parcelas como recebidas')
  const l = daObra(db.lancamentos, exigirObra()).find((x) => x.id === id)
  if (!l) throw new Error('Esta parcela não é da obra escolhida.')
  const { campos, erro } = camposDoRecebimento(valores)
  if (erro) throw new Error(erro)
  return Object.assign(l, campos)
})

// Lançamento da obra do seletor ou da "Empresa (sem obra)": a Empresa não entra no seletor,
// então a nota dela abre de qualquer obra. Só ela; outra obra de cliente continua fechada.
function lancamentoDaObra(id) {
  const empresa = db.obras.find((o) => o.interna).id
  const l = [...daObra(db.lancamentos, exigirObra()), ...daObra(db.lancamentos, empresa)].find((x) => x.id === id)
  if (!l) throw new Error('Este lançamento não existe mais nesta obra.')
  return l
}

export const obterLancamento = (id) => responder(() => lancamentoDaObra(id))

// Mesmo contrato do banco. No mock a foto não sobe: o caminho guarda o link de prévia ({ previa }).
export const salvarLancamento = (quem, id, valores, foto = null) => responder(() => {
  exigirDinheiro(quem, 'lança notas')
  const anterior = id ? lancamentoDaObra(id) : null
  const { campos, erro } = camposDaNota(valores, exigirObra(), anterior, db.obras.find((o) => o.interna).id)
  if (erro) throw new Error(erro)
  const obraId = anterior?.obra_id ?? valores.obra_id
  if (!db.obras.some((o) => o.id === obraId)) throw new Error('Escolha a obra.')
  // Espelho da chave dupla do banco: frente, material e contrato da mesma obra.
  if (campos.frente_id && !daObra(db.frentes, obraId).some((f) => f.id === campos.frente_id)) throw new Error(MSG_FRENTE_DE_OUTRA_OBRA)
  if (campos.material_id && !daObra(db.materiais, obraId).some((m) => m.id === campos.material_id)) throw new Error('O material escolhido não é desta obra.')
  if (campos.contrato_empreiteiro_id && !daObra(db.contratos, obraId).some((c) => c.id === campos.contrato_empreiteiro_id)) throw new Error('O contrato escolhido não é desta obra.')
  const linha = foto ? { ...campos, comprovante_caminho: foto.previa ?? 'mock' } : campos
  if (anterior) return Object.assign(anterior, linha)
  const l = { id: crypto.randomUUID(), obra_id: obraId, autor_id: quem.id, vencimento: null, comprovante_caminho: null, ...linha }
  db.lancamentos.push(l)
  return l
})

export const salvarParcela = (quem, valores) => responder(() => {
  exigirDinheiro(quem, 'cadastra parcelas')
  const { campos, erro } = camposDaParcela(valores)
  if (erro) throw new Error(erro)
  const l = {
    id: crypto.randomUUID(), obra_id: exigirObra(), autor_id: quem.id, fornecedor: null, frente_id: null, material_id: null,
    contrato_empreiteiro_id: null, pago_por: null, forma_pagamento: null, comprovante_caminho: null, ...campos,
  }
  db.lancamentos.push(l)
  return l
})

export const excluirLancamento = (quem, id) => responder(() => {
  exigirDinheiro(quem, 'exclui lançamentos')
  lancamentoDaObra(id)
  db.lancamentos = db.lancamentos.filter((l) => l.id !== id)
  return { id }
})

// As notas de exemplo não têm arquivo ('mock'): a tela diz isso.
export const linkComprovante = (caminho) => responder(() => (caminho?.startsWith('blob:') ? caminho : null))

// COMPARATIVO entre obras (só nomes): o cadastro mais os nomes já usados em notas e materiais de TODAS as obras.
// Junta obras de propósito, mas só nomes e quantidade de notas, sem valor.
export const listarFornecedores = () => responder(() => juntarFornecedores(db.fornecedores,
  fornecedoresDe([...db.lancamentos, ...db.materiais.map(({ fornecedor }) => ({ fornecedor }))])))

export const salvarFornecedor = (quem, id, valores) => responder(() => {
  exigirDinheiro(quem, 'cadastra fornecedores')
  const { campos, erro } = camposDoFornecedor(valores)
  if (erro) throw new Error(erro)
  if (nomeEmUso(db.fornecedores, campos.nome, id)) throw new Error(MSG_NOME_EM_USO)
  if (!id) {
    const f = { id: crypto.randomUUID(), ...campos }
    db.fornecedores.push(f)
    return f
  }
  const f = db.fornecedores.find((x) => x.id === id)
  if (!f) throw new Error('Este fornecedor não existe mais.')
  return Object.assign(f, campos)
})

// Nota antiga guarda o nome em texto: excluir o cadastro não mexe nela.
export const excluirFornecedor = (quem, id) => responder(() => {
  exigirDinheiro(quem, 'cadastra fornecedores')
  db.fornecedores = db.fornecedores.filter((f) => f.id !== id)
  return { id }
})

// ---------- comparativo entre obras ----------
// As buscas que juntam obras, de propósito: esta (Caixa geral, com o saldo por banco)
// e listarFornecedores (só nomes). Nenhuma outra função daqui pode devolver duas obras.
export const listarCaixaGeral = () => responder(() => ({ obras: db.obras, lancamentos: db.lancamentos, movimentos: db.movimentos }))

// Saldo inicial e transferência entre bancos: da empresa, não de obra (vão na obra interna).
export const salvarMovimentoBanco = (quem, tipo, valores) => responder(() => {
  exigirDinheiro(quem, 'mexe no saldo dos bancos')
  const { campos, erro } = camposDoMovimento(tipo, valores)
  if (erro) throw new Error(erro)
  const m = { id: crypto.randomUUID(), obra_id: db.obras.find((o) => o.interna).id, autor_id: quem.id, ...campos }
  db.movimentos.push(m)
  return m
})

export const excluirMovimentoBanco = (quem, id) => responder(() => {
  exigirDinheiro(quem, 'mexe no saldo dos bancos')
  db.movimentos = db.movimentos.filter((m) => m.id !== id)
  return { id }
})

// ---------- pessoas ----------
// No banco isto é a função admin-usuarios; aqui imita o que ela devolve e recusa.
const ULTIMO_ACESSO = { p1: '2026-11-23T11:20:00Z', p2: '2026-11-22T21:40:00Z', p4: '2026-11-20T13:00:00Z' }
export const listarPessoas = () => responder(() => db.profiles.map((p) => {
  const obraIds = db.membros.filter((m) => m.profile_id === p.id).map((m) => m.obra_id)
  return {
    ...p, obra_ids: obraIds, ultimo_acesso: ULTIMO_ACESSO[p.id] ?? null,
    obras: obraIds.map((id) => db.obras.find((o) => o.id === id)?.nome).filter(Boolean),
  }
}))

const senhaDeExemplo = () => `teste-${Math.random().toString(36).slice(2, 8)}`

export const criarPessoa = (quem, valores) => responder(() => {
  exigirEngenheiro(quem, 'cria contas')
  const nome = String(valores.nome ?? '').trim()
  if (!nome) throw new Error('Preencha o nome.')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizarEmail(valores.email))) throw new Error('Confira o email.')
  if (emailEmUso(db.profiles, valores.email)) throw new Error(MSG_EMAIL_EM_USO)
  const abertas = obrasDoSeletor(db.obras).map((o) => o.id)
  const novo = obrasDoAcesso([], valores.role, valores.obraIds ?? [], abertas)
  const falta = erroDeAcesso(valores.role, novo.obraIds) ?? novo.erro
  if (falta) throw new Error(falta)
  const p = { id: crypto.randomUUID(), nome, email: normalizarEmail(valores.email), role: valores.role, ativo: true }
  db.profiles.push(p)
  novo.obraIds.forEach((obra_id) => db.membros.push({ id: crypto.randomUUID(), obra_id, profile_id: p.id }))
  db.senhas[p.id] = senhaDeExemplo()
  return { id: p.id, senha: db.senhas[p.id] }
})

export const redefinirSenha = (quem, id) => responder(() => {
  pessoaGerenciavel(quem, id)
  db.senhas[id] = senhaDeExemplo()
  return { senha: db.senhas[id] }
})

function pessoaGerenciavel(quem, id) {
  const p = db.profiles.find((x) => x.id === id)
  if (!podeGerenciar(quem, p)) throw new Error('Você não pode mudar o acesso desta pessoa.')
  return p
}

// Liberar e Editar são a mesma coisa: perfil + obras (o Mestre só vê as obras marcadas).
export const salvarAcesso = (quem, id, { role, obraIds }) => responder(() => {
  const p = pessoaGerenciavel(quem, id)
  const atuais = db.membros.filter((m) => m.profile_id === id).map((m) => m.obra_id)
  const abertas = obrasDoSeletor(db.obras).map((o) => o.id)
  const novo = obrasDoAcesso(atuais, role, obraIds, abertas)
  if (novo.erro) throw new Error(novo.erro)
  p.role = role
  db.membros = db.membros.filter((m) => m.profile_id !== id || novo.obraIds.includes(m.obra_id))
  novo.obraIds.filter((oid) => !atuais.includes(oid)).forEach((obra_id) => db.membros.push({ id: crypto.randomUUID(), obra_id, profile_id: id }))
  return p
})

// Bloquear não apaga: o que a pessoa lançou continua com o nome dela.
export const definirAtivo = (quem, id, ativo) => responder(() => {
  const p = pessoaGerenciavel(quem, id)
  p.ativo = !!ativo
  return p
})

// Excluir: só conta sem nada lançado; com registro, devolve temRegistros (a tela oferece bloquear).
export const excluirPessoa = async (quem, id, confirmacao) => {
  let temRegistros = false
  const r = await responder(() => {
    const p = pessoaGerenciavel(quem, id)
    if (!confirmaExclusao(confirmacao, p.nome)) throw new Error('Digite o nome da pessoa exatamente como aparece.')
    const total = lancamentosDaPessoa(id, db)
    if (total) { temRegistros = true; throw new Error(msgTemLancamentos(p.nome, total)) }
    db.profiles = db.profiles.filter((x) => x.id !== id)
    db.membros = db.membros.filter((m) => m.profile_id !== id)
    delete db.senhas[id]
    return { id }
  })
  return { ...r, temRegistros }
}

export const salvarMeuNome = (quem, nome) => responder(() => {
  if (!nome?.trim()) throw new Error('Preencha o nome.')
  const p = db.profiles.find((x) => x.id === quem.id)
  p.nome = nome.trim()
  return p
})
