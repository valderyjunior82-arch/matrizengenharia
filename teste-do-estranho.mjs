// O TESTE DO ESTRANHO: um visitante SEM LOGIN, só com o endereço e a chave
// publicável do app (as mesmas que qualquer pessoa vê no navegador), tenta
// ler, gravar e apagar em cada tabela, chamar cada função e mexer nas fotos.
// Rodar: node teste-do-estranho.mjs   (rodar de novo sempre que nascer tabela nova)
//
// Seguro de rodar no banco de verdade: só apaga por um id que não existe
// (00000000-...) e só tenta gravar uma linha vazia. Uma porta aberta aparece
// como 🚨 sem estragar nada.
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const env = Object.fromEntries(
  readFileSync(new URL('./.env.local', import.meta.url), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
)
const supabase = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const TABELAS = [
  'obras', 'membros', 'profiles', 'frentes', 'materiais', 'registros_diario', 'fotos',
  'lancamentos', 'contratos_empreiteiros', 'movimentos_banco', 'fornecedores',
]
const CHAVE = { membros: 'profile_id' } // coluna usada no "apagar"; as outras usam id
const NINGUEM = '00000000-0000-0000-0000-000000000000'

// Funções que o app chama ou que existem no banco (as de gatilho ficam de fora: não são porta)
const FUNCOES = {
  obras_visiveis: {}, eh_engenheiro: {}, ve_dinheiro: {}, mexe_dinheiro: {},
  lanca_no_canteiro: {}, hoje_obra: {}, nomes_visiveis: {}, colegas_visiveis: {},
  frentes_da_obra: { p_obra: NINGUEM }, nomes_das_frentes: { p_obra: NINGUEM },
  marcar_frente_pronta: { p_frente: NINGUEM }, marcar_material_entregue: { p_material: NINGUEM },
  encerrar_sessoes: { p_user: NINGUEM },
}
const BUCKETS = ['fotos-obra', 'comprovantes']

let abertas = 0
const linha = (fechada, onde, operacao, detalhe) => {
  if (!fechada) abertas++
  console.log(`${fechada ? '🔒 PORTA FECHADA' : '🚨 PORTA ABERTA '}  ${onde.padEnd(26)} ${operacao.padEnd(8)} ${detalhe}`)
}
// "Recusou" = o banco disse não (sem permissão / sem login). Qualquer outra
// resposta, mesmo um erro de campo faltando, quer dizer que a porta deixou passar.
const recusou = (e) => !!e && (e.code === '42501' || /permission denied|not authorized|unauthorized|row-level security|jwt/i.test(e.message ?? ''))

console.log('\nTESTE DO ESTRANHO — sem login, só com a chave publicável\n')

for (const t of TABELAS) {
  const ler = await supabase.from(t).select('*').limit(1)
  if (recusou(ler.error)) linha(true, t, 'LER', 'recusado pelo banco')
  else if (ler.error) linha(false, t, 'LER', `resposta inesperada: ${ler.error.message}`)
  else linha(ler.data.length === 0, t, 'LER', ler.data.length ? `LEU ${ler.data.length} linha(s)!` : '0 linhas (tranca filtrou)')

  const inserir = await supabase.from(t).insert({}).select()
  linha(recusou(inserir.error), t, 'INSERIR', inserir.error ? (recusou(inserir.error) ? 'recusado pelo banco' : `passou da tranca: ${inserir.error.message}`) : 'GRAVOU!')

  const apagar = await supabase.from(t).delete().eq(CHAVE[t] ?? 'id', NINGUEM).select()
  linha(recusou(apagar.error), t, 'APAGAR', apagar.error ? (recusou(apagar.error) ? 'recusado pelo banco' : `passou da tranca: ${apagar.error.message}`) : 'o banco aceitou o pedido!')
}

for (const [f, args] of Object.entries(FUNCOES)) {
  const r = await supabase.rpc(f, args)
  linha(recusou(r.error), `função ${f}`, 'CHAMAR', r.error ? (recusou(r.error) ? 'recusado pelo banco' : `resposta inesperada: ${r.error.message}`) : `respondeu: ${JSON.stringify(r.data)?.slice(0, 60)}`)
}

for (const b of BUCKETS) {
  const lista = await supabase.storage.from(b).list(NINGUEM)
  // bucket privado sem política para visitante: devolve lista vazia ou erro
  linha(!!lista.error || lista.data.length === 0, `fotos: ${b}`, 'LER', lista.error ? 'recusado' : `${lista.data.length} arquivo(s)`)
  const envio = await supabase.storage.from(b).upload(`${NINGUEM}/teste-do-estranho.txt`, new Blob(['x']), { upsert: false })
  linha(!!envio.error, `fotos: ${b}`, 'INSERIR', envio.error ? 'recusado' : 'ENVIOU ARQUIVO!')
}

const cadastro = await supabase.auth.signUp({ email: `estranho-${Date.now()}@exemplo.invalid`, password: 'SenhaDeTeste-123!' })
linha(!!cadastro.error, 'login: criar conta', 'CADASTRO', cadastro.error ? `recusado (${cadastro.error.message})` : 'CRIOU CONTA SOZINHO!')

// O Painel de admin (cria, bloqueia e exclui contas) mora numa Edge Function
const admin = await supabase.functions.invoke('admin-usuarios', { body: { acao: 'listar' } })
linha(!!admin.error, 'função admin-usuarios', 'CHAMAR', admin.error ? `recusado (${admin.response?.status ?? admin.error.message})` : 'RESPONDEU SEM LOGIN!')

console.log(`\n${abertas === 0 ? 'RESULTADO: 100% 🔒 — nenhuma porta aberta para quem não tem login.' : `RESULTADO: ${abertas} porta(s) aberta(s) 🚨`}\n`)
process.exit(abertas === 0 ? 0 : 1)
