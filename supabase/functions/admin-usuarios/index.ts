// admin-usuarios — o Painel de admin fala só com esta função.
// Criar login, trocar senha, bloquear e excluir exigem a chave de serviço (service_role),
// que existe só aqui dentro, como segredo do próprio Supabase. Nunca vai para o navegador.
//
// A cada pedido: quem chama vem do token da sessão, e o perfil é lido NO BANCO
// (Engenheiro ativo = administrador). Nada escrito no pedido decide quem pode.
// Publicada com verify_jwt ligado. Erro interno vai para o log; a tela recebe uma frase.
import { createClient } from 'npm:@supabase/supabase-js@2'

// Cópia de PAPEIS_DE_ACESSO e PAPEIS_COM_OBRA (src/lib/vocabulario.js).
// tests/admin-usuarios.mjs confere que as duas continuam iguais.
const PAPEIS_DE_ACESSO = ['Engenheiro', 'Mestre', 'Financeiro', 'Contador', 'Cliente']
const PAPEIS_COM_OBRA = ['Mestre', 'Cliente']

// Cópia de MSG_EMAIL_EM_USO e msgTemLancamentos (src/lib/pessoas.js); o teste confere.
const MSG_EMAIL_EM_USO = 'Já existe uma conta com este email. Se a criação caiu no meio, abra a pessoa na lista e use Redefinir senha.'

// Tabelas que guardam quem lançou. Com linha aqui, a pessoa não se exclui: se bloqueia.
const LANCAMENTOS = [
  ['registros_diario', 'autor_id'], ['fotos', 'autor_id'], ['lancamentos', 'autor_id'],
  ['movimentos_banco', 'autor_id'], ['frentes', 'marcada_pronta_por'],
]

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

class Recusa extends Error {
  constructor(public status: number, msg: string, public extra: Record<string, unknown> = {}) { super(msg) }
}

const responder = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { autoRefreshToken: false, persistSession: false },
})

function ok<T>({ data, error }: { data: T; error: unknown }, onde: string): T {
  if (error) { console.error(onde, error); throw new Recusa(500, 'Não deu para concluir agora. Tente de novo em alguns minutos.') }
  return data
}

// Senha provisória: 10 caracteres, sem os que se confundem (0/O, 1/l/I).
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
function senhaProvisoria(tamanho = 10) {
  const out: string[] = []
  const buf = new Uint8Array(1)
  while (out.length < tamanho) {
    crypto.getRandomValues(buf)
    if (buf[0] < 256 - (256 % LETRAS.length)) out.push(LETRAS[buf[0] % LETRAS.length])
  }
  return out.join('')
}

const normalizarEmail = (e: unknown) => String(e ?? '').trim().toLowerCase()
const mesmoNome = (a: unknown, b: unknown) =>
  String(a ?? '').trim().replace(/\s+/g, ' ').toLowerCase() === String(b ?? '').trim().replace(/\s+/g, ' ').toLowerCase()

async function quemChama(req: Request) {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data, error } = await admin.auth.getUser(token)
  if (error || !data?.user) throw new Recusa(401, 'Sua sessão expirou. Saia e entre de novo.')
  const p = ok(await admin.from('profiles').select('id, role, ativo').eq('id', data.user.id).maybeSingle(), 'perfil de quem chama')
  if (!p || !p.ativo || p.role !== 'Engenheiro') throw new Recusa(403, 'Só o administrador mexe nas contas.')
  return p
}

async function alvo(id: unknown, quem: { id: string }) {
  if (typeof id !== 'string' || !id) throw new Recusa(400, 'Pessoa não encontrada.')
  if (id === quem.id) throw new Recusa(403, 'Ninguém muda a própria conta pelo painel.')
  const p = ok(await admin.from('profiles').select('*').eq('id', id).maybeSingle(), 'perfil do alvo')
  if (!p) throw new Recusa(404, 'Pessoa não encontrada. Atualize a lista.')
  return p
}

// O último administrador ativo não sai: nem bloqueado, nem rebaixado, nem excluído.
async function naoTiraOUltimoAdmin(p: { id: string; role: string; ativo: boolean }) {
  if (p.role !== 'Engenheiro' || !p.ativo) return
  const { count, error } = await admin.from('profiles').select('id', { count: 'exact', head: true })
    .eq('role', 'Engenheiro').eq('ativo', true).neq('id', p.id)
  if (error) ok({ data: null, error }, 'contar administradores')
  if (!count) throw new Recusa(409, 'Este é o último administrador ativo. Crie outro antes.')
}

// Perfil e obras válidos. As obras têm de existir e não ser a Empresa (interna).
async function conferirAcesso(role: unknown, obraIds: unknown) {
  if (typeof role !== 'string' || !PAPEIS_DE_ACESSO.includes(role)) throw new Recusa(400, 'Escolha o perfil.')
  const ids = Array.isArray(obraIds) ? [...new Set(obraIds.filter((x) => typeof x === 'string'))] : []
  if (PAPEIS_COM_OBRA.includes(role) && !ids.length) throw new Recusa(400, `Marque pelo menos uma obra para o ${role}.`)
  if (ids.length) {
    const obras = ok(await admin.from('obras').select('id').in('id', ids).eq('interna', false), 'obras do acesso')
    if (obras.length !== ids.length) throw new Recusa(400, 'Alguma obra marcada não existe mais. Atualize a lista.')
  }
  return { role, ids }
}

async function trocarObras(profileId: string, ids: string[]) {
  const atuais = ok(await admin.from('membros').select('obra_id').eq('profile_id', profileId), 'obras atuais').map((m) => m.obra_id)
  const sair = atuais.filter((o) => !ids.includes(o))
  const entrar = ids.filter((o) => !atuais.includes(o))
  if (sair.length) ok(await admin.from('membros').delete().eq('profile_id', profileId).in('obra_id', sair), 'tirar obras')
  if (entrar.length) ok(await admin.from('membros').insert(entrar.map((obra_id) => ({ obra_id, profile_id: profileId }))), 'pôr obras')
}

async function listar() {
  const [profiles, membros, obras] = await Promise.all([
    admin.from('profiles').select('*').order('created_at'),
    admin.from('membros').select('obra_id, profile_id'),
    admin.from('obras').select('id, nome'),
  ]).then((rs) => rs.map((r, i) => ok(r, `listar ${i}`)))
  const ultimo = new Map<string, string | null>()
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) ok({ data: null, error }, 'listar logins')
    data.users.forEach((u) => ultimo.set(u.id, u.last_sign_in_at ?? null))
    if (data.users.length < 1000) break
  }
  return profiles.map((p: { id: string }) => {
    const obraIds = membros.filter((m: { profile_id: string }) => m.profile_id === p.id).map((m: { obra_id: string }) => m.obra_id)
    return {
      ...p, obra_ids: obraIds, ultimo_acesso: ultimo.get(p.id) ?? null,
      obras: obraIds.map((id: string) => obras.find((o: { id: string }) => o.id === id)?.nome).filter(Boolean),
    }
  })
}

async function criar(b: Record<string, unknown>) {
  const nome = String(b.nome ?? '').trim()
  const email = normalizarEmail(b.email)
  if (!nome) throw new Recusa(400, 'Preencha o nome.')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Recusa(400, 'Confira o email.')
  const { role, ids } = await conferirAcesso(b.role, b.obraIds)
  const senha = senhaProvisoria()
  const { data, error } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { nome } })
  if (error) {
    if ((error as { code?: string }).code === 'email_exists' || /already/i.test(error.message)) throw new Recusa(409, MSG_EMAIL_EM_USO)
    ok({ data: null, error }, 'criar login')
  }
  const id = data.user!.id
  try {
    // O gatilho ao_criar_conta já criou o perfil como Aguardando; aqui ele ganha o perfil escolhido.
    ok(await admin.from('profiles').update({ nome, role, ativo: true }).eq('id', id), 'perfil do novo')
    await trocarObras(id, ids)
  } catch (e) {
    await admin.auth.admin.deleteUser(id) // desfaz: login sem perfil certo não fica para trás
    throw e
  }
  return { id, senha }
}

// Trocar a senha não derruba quem já está logado: as sessões abertas saem junto (migration 21).
// Falhar aqui não desfaz a senha nova nem o bloqueio (que já valem): só fica no log.
const encerrarSessoes = async (id: string) => {
  const { error } = await admin.rpc('encerrar_sessoes', { p_user: id })
  if (error) console.error('encerrar sessões', error)
}

async function redefinirSenha(p: { id: string }) {
  const senha = senhaProvisoria()
  ok(await admin.auth.admin.updateUserById(p.id, { password: senha }), 'trocar senha')
  await encerrarSessoes(p.id)
  return { senha }
}

async function salvarAcesso(p: { id: string; role: string; ativo: boolean }, b: Record<string, unknown>) {
  const { role, ids } = await conferirAcesso(b.role, b.obraIds)
  if (role !== 'Engenheiro') await naoTiraOUltimoAdmin(p)
  ok(await admin.from('profiles').update({ role }).eq('id', p.id), 'trocar perfil')
  await trocarObras(p.id, ids)
  return { id: p.id }
}

// Bloquear: some do app (ativo = false, a RLS para de mostrar tudo) e o login do Supabase recusa.
async function bloquear(p: { id: string; role: string; ativo: boolean }, bloqueado: boolean) {
  if (bloqueado) await naoTiraOUltimoAdmin(p)
  ok(await admin.from('profiles').update({ ativo: !bloqueado }).eq('id', p.id), 'situação')
  const { error } = await admin.auth.admin.updateUserById(p.id, { ban_duration: bloqueado ? '876000h' : 'none' })
  if (error) {
    await admin.from('profiles').update({ ativo: p.ativo }).eq('id', p.id) // volta como estava
    ok({ data: null, error }, 'bloquear login')
  }
  if (bloqueado) await encerrarSessoes(p.id)
  return { id: p.id }
}

async function excluir(p: { id: string; nome: string; role: string; ativo: boolean }, confirmacao: unknown) {
  if (!mesmoNome(confirmacao, p.nome)) throw new Recusa(400, 'Digite o nome da pessoa exatamente como aparece.')
  await naoTiraOUltimoAdmin(p)
  let total = 0
  for (const [tabela, coluna] of LANCAMENTOS) {
    const { count, error } = await admin.from(tabela).select('*', { count: 'exact', head: true }).eq(coluna, p.id)
    if (error) ok({ data: null, error }, `contar ${tabela}`)
    total += count ?? 0
  }
  if (total) {
    throw new Recusa(409, `${p.nome} tem ${total} ${total === 1 ? 'registro lançado' : 'registros lançados'} no app. Para não perder o histórico, bloqueie em vez de excluir.`, { temRegistros: true })
  }
  // Apaga o login; o perfil e as obras dele saem junto. Se algo lançado escapou da conta acima,
  // a chave estrangeira do banco recusa (nada sai em cascata).
  const { error } = await admin.auth.admin.deleteUser(p.id)
  if (error) {
    console.error('excluir login', error)
    throw new Recusa(409, `${p.nome} tem registros ligados no app. Bloqueie em vez de excluir.`, { temRegistros: true })
  }
  return { id: p.id }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return responder(405, { erro: 'Pedido inválido.' })
  try {
    const quem = await quemChama(req)
    const b = await req.json().catch(() => ({})) as Record<string, unknown>
    switch (b.acao) {
      case 'listar': return responder(200, { data: await listar() })
      case 'criar': return responder(200, { data: await criar(b) })
      case 'senha': return responder(200, { data: await redefinirSenha(await alvo(b.id, quem)) })
      case 'acesso': return responder(200, { data: await salvarAcesso(await alvo(b.id, quem), b) })
      case 'bloquear': return responder(200, { data: await bloquear(await alvo(b.id, quem), !!b.bloqueado) })
      case 'excluir': return responder(200, { data: await excluir(await alvo(b.id, quem), b.confirmacao) })
      default: return responder(400, { erro: 'Pedido inválido.' })
    }
  } catch (e) {
    if (e instanceof Recusa) return responder(e.status, { erro: e.message, ...e.extra })
    console.error('admin-usuarios', e)
    return responder(500, { erro: 'Não deu para concluir agora. Tente de novo em alguns minutos.' })
  }
})
