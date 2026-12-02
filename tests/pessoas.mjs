// Login e pessoas: regras puras (lib/pessoas.js) e o fluxo pela camada de dados (mock).
import {
  confirmaExclusao, DESCRICAO_DO_PAPEL, emailEmUso, erroDeAcesso, lancamentosDaPessoa, obrasDaPessoa, obrasDoAcesso,
  MSG_CONTA_BLOQUEADA, MSG_EMAIL_EM_USO, podeGerenciar, situacaoDaPessoa, ultimoAcessoTexto,
} from '../src/lib/pessoas.js'
import { PAPEIS_DE_ACESSO } from '../src/lib/vocabulario.js'
import * as dados from '../src/lib/dadosMock.js'
import { SENHA_DE_TESTE } from '../src/lib/mockData.js'

let ok = 0
let tot = 0
function conferir(descricao, real, esperado) {
  tot++
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++
  else console.log(`  ✗ ${descricao}\n     esperado: ${JSON.stringify(esperado)}\n     veio:     ${JSON.stringify(real)}`)
}

const eng = { id: 'p1', role: 'Engenheiro', ativo: true }
const mestre = { id: 'p2', role: 'Mestre', ativo: true }

// Regras puras
conferir('email repetido ignora maiúscula e espaço', emailEmUso([{ email: 'a@b.com' }], ' A@B.com '), true)
conferir('Engenheiro gerencia outra pessoa', podeGerenciar(eng, mestre), true)
conferir('ninguém mexe no próprio acesso', podeGerenciar(eng, eng), false)
conferir('Mestre não gerencia ninguém', podeGerenciar(mestre, eng), false)
conferir('Engenheiro desativado não gerencia', podeGerenciar({ ...eng, ativo: false }, mestre), false)
conferir('Mestre sem obra é recusado', !!erroDeAcesso('Mestre', []), true)
conferir('Mestre com obra passa', erroDeAcesso('Mestre', ['o1']), null)
conferir('Engenheiro não precisa de obra', erroDeAcesso('Engenheiro', []), null)
conferir('perfil fora da lista é recusado', !!erroDeAcesso('Dono', ['o1']), true)
conferir('Aguardando não é perfil de acesso', !!erroDeAcesso('Aguardando', []), true)
conferir('Cliente sem obra é recusado, com o nome dele', erroDeAcesso('Cliente', []), 'Marque pelo menos uma obra para o Cliente.')
conferir('Cliente com obra passa', erroDeAcesso('Cliente', ['o1']), null)
conferir('Financeiro e Contador não precisam de obra', [erroDeAcesso('Financeiro', []), erroDeAcesso('Contador', [])], [null, null])
conferir('todo perfil de acesso tem descrição', PAPEIS_DE_ACESSO.every((r) => !!DESCRICAO_DO_PAPEL[r]), true)
conferir('Contador aparece com todas as obras', obrasDaPessoa({ role: 'Contador', obras: [] }), 'todas as obras')
conferir('Cliente aparece com as obras dele', obrasDaPessoa({ role: 'Cliente', obras: ['Apto 501'] }), 'Apto 501')
conferir('Cliente sem obra aparece assim', obrasDaPessoa({ role: 'Cliente', obras: [] }), 'nenhuma obra')

// Obras ao salvar o acesso (abertas = as que a tela oferece para marcar)
conferir('Engenheiro mantém as obras que já tinha', obrasDoAcesso(['o1', 'o2'], 'Engenheiro', [], ['o1', 'o2']), { erro: null, obraIds: ['o1', 'o2'] })
conferir('obra concluída escondida não conta como obra do Mestre', !!obrasDoAcesso(['o1', 'o2'], 'Mestre', ['o1'], ['o2']).erro, true)
conferir('vínculo com obra concluída fica guardado', obrasDoAcesso(['o1', 'o2'], 'Mestre', ['o2'], ['o2']).obraIds, ['o1', 'o2'])
conferir('Financeiro mantém os vínculos que tinha (vê todas)', obrasDoAcesso(['o1'], 'Financeiro', ['o2'], ['o1', 'o2']), { erro: null, obraIds: ['o1'] })
conferir('Cliente fica só com a obra marcada', obrasDoAcesso([], 'Cliente', ['o2', 'o2'], ['o1', 'o2']).obraIds, ['o2'])
conferir('Mestre troca de obra aberta', obrasDoAcesso(['o2'], 'Mestre', ['o3'], ['o2', 'o3']).obraIds, ['o3'])

// Fluxo pela camada de dados
conferir('senha errada não entra', (await dados.entrar({ email: 'engenheiro@exemplo.com', senha: 'errada00' })).erro, 'Email ou senha errados.')
conferir('email com maiúscula entra', (await dados.entrar({ email: 'Engenheiro@Exemplo.com', senha: SENHA_DE_TESTE })).data?.role, 'Engenheiro')

// Lucas (p3) cadastrou antes do painel e aguarda liberação
conferir('não existe mais cadastro público', typeof dados.criarConta, 'undefined')
const id = 'p3'
conferir('Mestre não consegue liberar', !!(await dados.salvarAcesso(mestre, id, { role: 'Mestre', obraIds: ['o1'] })).erro, true)
conferir('obra interna não conta como obra do Mestre', !!(await dados.salvarAcesso(eng, id, { role: 'Mestre', obraIds: ['o-empresa'] })).erro, true)
await dados.salvarAcesso(eng, id, { role: 'Mestre', obraIds: ['o2', 'o2'] })
const lucas = (await dados.listarPessoas()).data.find((p) => p.id === id)
conferir('liberado como Mestre só na obra 2, sem duplicar', [lucas.role, lucas.obra_ids], ['Mestre', ['o2']])
const obrasLucas = (await dados.listarObras(lucas)).data.map((o) => o.id)
conferir('Mestre liberado vê só a obra marcada', obrasLucas, ['o2'])

await dados.definirAtivo(eng, id, false)
conferir('bloqueado não entra', (await dados.entrar({ email: 'lucas@exemplo.com', senha: SENHA_DE_TESTE })).erro, MSG_CONTA_BLOQUEADA)
conferir('sessão lembrada de bloqueado volta ao login', await dados.obterPerfil(id), null)
conferir('Engenheiro não se desativa', !!(await dados.definirAtivo(eng, 'p1', false)).erro, true)

await dados.salvarAcesso(eng, 'p2', { role: 'Engenheiro', obraIds: [] })
const antonio = (await dados.listarPessoas()).data.find((p) => p.id === 'p2')
conferir('virar Engenheiro não apaga as obras da pessoa', [antonio.role, antonio.obra_ids], ['Engenheiro', ['o1', 'o2']])

// ---------- Painel de admin ----------
conferir('pendente não vê obra nenhuma', obrasDaPessoa({ role: 'Aguardando', obras: [] }), 'nenhuma obra')
conferir('situação: Aguardando é Pendente', situacaoDaPessoa({ role: 'Aguardando', ativo: true }).texto, 'Pendente')
conferir('situação: inativo é Bloqueado (mesmo pendente)', situacaoDaPessoa({ role: 'Aguardando', ativo: false }).texto, 'Bloqueado')
conferir('situação: liberado e ativo é Ativo', situacaoDaPessoa({ role: 'Mestre', ativo: true }).texto, 'Ativo')
conferir('último acesso: nunca', ultimoAcessoTexto(null, '2026-11-23'), 'nunca entrou')
conferir('último acesso: hoje', ultimoAcessoTexto('2026-11-23T11:00:00Z', '2026-11-23'), 'hoje')
conferir('último acesso: 02h UTC ainda é ontem no fuso −4', ultimoAcessoTexto('2026-11-23T02:00:00Z', '2026-11-23'), 'ontem')
conferir('último acesso: data curta', ultimoAcessoTexto('2026-11-10T15:00:00Z', '2026-11-23'), '10/11')
conferir('excluir: nome com espaço e caixa diferente confirma', confirmaExclusao('  seu  antônio ', 'Seu Antônio'), true)
conferir('excluir: pedaço do nome não confirma', confirmaExclusao('Seu', 'Seu Antônio'), false)
conferir('excluir: vazio não confirma', confirmaExclusao('', ''), false)
conferir('lançamentos: conta autor e quem marcou pronta', lancamentosDaPessoa('x', {
  registros: [{ autor_id: 'x' }, { autor_id: 'y' }], fotos: [{ autor_id: 'x' }], frentes: [{ marcada_pronta_por: 'x' }],
}), 3)

const criada = await dados.criarPessoa(eng, { nome: 'Bia Teste', email: 'Bia@Exemplo.com ', role: 'Cliente', obraIds: ['o2'] })
conferir('novo usuário nasce com senha provisória de 8+', criada.data?.senha?.length >= 8, true)
const bia = (await dados.listarPessoas()).data.find((p) => p.id === criada.data.id)
conferir('novo usuário nasce ativo, com perfil e obra', [bia.role, bia.ativo, bia.obra_ids, bia.email], ['Cliente', true, ['o2'], 'bia@exemplo.com'])
conferir('novo usuário entra com a senha provisória', (await dados.entrar({ email: 'bia@exemplo.com', senha: criada.data.senha })).data?.id, bia.id)
conferir('email repetido é recusado', (await dados.criarPessoa(eng, { nome: 'X', email: 'bia@exemplo.com', role: 'Financeiro' })).erro, MSG_EMAIL_EM_USO)
conferir('Cliente sem obra é recusado', (await dados.criarPessoa(eng, { nome: 'X', email: 'x@exemplo.com', role: 'Cliente', obraIds: [] })).erro, 'Marque pelo menos uma obra para o Cliente.')
conferir('quem não é administrador não cria', !!(await dados.criarPessoa(mestre, { nome: 'X', email: 'y@exemplo.com', role: 'Engenheiro' })).erro, true)

const outra = await dados.redefinirSenha(eng, bia.id)
conferir('senha antiga para de funcionar', !!(await dados.entrar({ email: 'bia@exemplo.com', senha: criada.data.senha })).erro, true)
conferir('senha nova entra', (await dados.entrar({ email: 'bia@exemplo.com', senha: outra.data.senha })).data?.id, bia.id)
conferir('ninguém redefine a própria senha pelo painel', !!(await dados.redefinirSenha(eng, 'p1')).erro, true)

const comRegistro = await dados.excluirPessoa(eng, 'p2', 'Seu Antônio')
conferir('quem lançou não se exclui: oferece bloquear', [comRegistro.temRegistros, (await dados.listarPessoas()).data.some((p) => p.id === 'p2')], [true, true])
conferir('excluir com nome errado é recusado', !!(await dados.excluirPessoa(eng, bia.id, 'Bia')).erro, true)
conferir('ninguém se exclui', !!(await dados.excluirPessoa(eng, 'p1', 'Eng. Júnior')).erro, true)
const fora = await dados.excluirPessoa(eng, bia.id, 'bia teste')
conferir('cadastro sem lançamento sai de vez', [fora.erro, (await dados.listarPessoas()).data.some((p) => p.id === bia.id)], [null, false])

console.log(`pessoas: ${ok}/${tot}`)
process.exit(ok === tot ? 0 : 1)
