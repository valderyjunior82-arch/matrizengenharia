// A função admin-usuarios (Deno, no servidor) não importa src/: tem cópia das listas de
// perfis. Este teste pega a cópia que ficou para trás e as travas que sumirem do arquivo.
import { readFileSync } from 'node:fs'
import { PAPEIS_COM_OBRA, PAPEIS_DE_ACESSO } from '../src/lib/vocabulario.js'
import { lancamentosDaPessoa, MSG_EMAIL_EM_USO, msgTemLancamentos } from '../src/lib/pessoas.js'

const fonte = readFileSync(new URL('../supabase/functions/admin-usuarios/index.ts', import.meta.url), 'utf8')
const lista = (nome) => JSON.parse(fonte.match(new RegExp(String.raw`const ${nome} = (\[[^\]]*\])`))[1].replace(/'/g, '"'))

const erros = []
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b)
if (!igual(lista('PAPEIS_DE_ACESSO'), PAPEIS_DE_ACESSO)) erros.push('PAPEIS_DE_ACESSO da função difere de vocabulario.js')
if (!igual(lista('PAPEIS_COM_OBRA'), PAPEIS_COM_OBRA)) erros.push('PAPEIS_COM_OBRA da função difere de vocabulario.js')
if (!fonte.includes(`'${MSG_EMAIL_EM_USO}'`)) erros.push('MSG_EMAIL_EM_USO da função difere de pessoas.js')
// a frase da função é um template com nome e total: confere o trecho fixo
if (!fonte.includes(msgTemLancamentos('X', 2).split('lançados no app. ')[1])) erros.push('frase de "bloqueie em vez de excluir" difere de pessoas.js')
// as tabelas que contam lançamento: as mesmas nas duas (lib usa nomes curtos)
const TABELA = { registros: 'registros_diario', fotos: 'fotos', lancamentos: 'lancamentos', movimentos: 'movimentos_banco', frentes: 'frentes' }
const naFuncao = [...fonte.match(/const LANCAMENTOS = \[([\s\S]*?)\n\]/)[1].matchAll(/\['(\w+)'/g)].map((m) => m[1]).sort()
const noLib = Object.keys(TABELA).filter((k) => lancamentosDaPessoa('x', { [k]: [{ autor_id: 'x', marcada_pronta_por: 'x' }] }) === 1).map((k) => TABELA[k]).sort()
if (!igual(naFuncao, noLib)) erros.push(`tabelas de lançamento diferem: função ${naFuncao} × lib ${noLib}`)
const travas = {
  'administrador conferido no banco': "p.role !== 'Engenheiro'",
  'ninguém mexe na própria conta': 'id === quem.id',
  'último administrador não sai': 'naoTiraOUltimoAdmin',
  'chave de serviço só do ambiente': "Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')",
}
for (const [o, trecho] of Object.entries(travas)) if (!fonte.includes(trecho)) erros.push(`trava sumiu: ${o}`)
if (/sb_secret_|service_role\s*[:=]\s*['"]ey/.test(fonte)) erros.push('chave escrita no código da função')

erros.forEach((e) => console.log(`✗ ${e}`))
console.log(`${erros.length ? 'FALHOU' : 'ok'} — função admin-usuarios bate com o app`)
process.exit(erros.length ? 1 : 0)
