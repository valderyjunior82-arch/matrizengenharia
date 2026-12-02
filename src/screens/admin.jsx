// Painel de admin — quem usa o app, quem aguarda liberação e as seis ações:
// novo usuário, redefinir senha, perfil, obras liberadas, bloquear/desbloquear e excluir.
// Só administrador (= Engenheiro); abre pelo menu do ícone com a inicial, no topo (Shell).
// Tudo grava pela função admin-usuarios no servidor (lib/dadosBanco.js); a tela só pergunta.
import { useState } from 'react'
import { useObra } from '../lib/ObraContext.jsx'
import { criarPessoa, definirAtivo, excluirPessoa, listarPessoas, redefinirSenha, salvarAcesso } from '../lib/dados.js'
import { useCarregar } from '../lib/usarDados.js'
import { hoje } from '../lib/config.js'
import {
  confirmaExclusao, DESCRICAO_DO_PAPEL, erroDeAcesso, obrasDaPessoa, podeGerenciar, precisaDeObra,
  situacaoDaPessoa, ultimoAcessoTexto,
} from '../lib/pessoas.js'
import { obrasDoSeletor } from '../lib/escopo.js'
import { PAPEIS_DE_ACESSO } from '../lib/vocabulario.js'
import { avisar, Cartao, Carregando, Chip, ErroCarga, Folha, Icon, Vazio } from '../components/index.jsx'

export default function PainelAdmin({ profile }) {
  const { todas } = useObra()
  const obras = obrasDoSeletor(todas)
  const [aberta, setAberta] = useState(null)
  const [nova, setNova] = useState(false)
  const [senha, setSenha] = useState(null) // { nome, email, senha } — aparece uma vez e some
  const { carregando, erro, data: pessoas, recarregar } = useCarregar(listarPessoas)

  if (carregando && !pessoas) return <Carregando />
  if (erro) return <ErroCarga mensagem={erro} onTentar={recarregar} />

  const pendentes = pessoas.filter((p) => situacaoDaPessoa(p).texto === 'Pendente')
  const equipe = pessoas.filter((p) => situacaoDaPessoa(p).texto !== 'Pendente')
  const pronto = (msg) => { setAberta(null); setNova(false); if (msg) avisar(msg); recarregar() }
  const mostrarSenha = (s) => { setAberta(null); setNova(false); setSenha(s); recarregar() }

  const linha = (p) => {
    const sit = situacaoDaPessoa(p)
    const miolo = (
      <>
        <div className="b">
          <div className="t">{p.nome}{p.id === profile.id && ' (você)'}</div>
          <div className="m">{p.email}</div>
          <div className="m">{obrasDaPessoa(p)} · último acesso: {ultimoAcessoTexto(p.ultimo_acesso, hoje())}</div>
        </div>
        <div className="r" style={{ display: 'grid', gap: 4, justifyItems: 'end' }}>
          {p.role !== 'Aguardando' && <Chip nivel={p.role === 'Engenheiro' ? 'info' : 'neutro'}>{p.role}</Chip>}
          <Chip nivel={sit.nivel}>{sit.texto}</Chip>
        </div>
      </>
    )
    return podeGerenciar(profile, p)
      ? <button key={p.id} className={`li ${sit.texto === 'Pendente' ? 'atencao' : ''}`} onClick={() => setAberta(p)}>{miolo}</button>
      : <div key={p.id} className="li">{miolo}</div>
  }

  return (
    <>
      <div className="titulo-tela">
        <div><div className="mono">Administração</div><h2>Painel de admin</h2></div>
        <button className="btn pri" onClick={() => setNova(true)}><Icon nome="mais_um" tamanho={20} />Novo usuário</button>
      </div>

      {pendentes.length > 0 && (
        <Cartao titulo={`Aguardando liberação · ${pendentes.length}`}>
          <div className="aviso">Cadastros feitos antes do painel. Toque para liberar ou excluir.</div>
          {pendentes.map(linha)}
        </Cartao>
      )}

      <Cartao titulo={`Equipe · ${equipe.length}`}>
        {equipe.length > 1 ? equipe.map(linha)
          : <Vazio icone="pessoas" titulo="Só você por enquanto." texto="Toque em Novo usuário para cadastrar quem vai usar o app." />}
      </Cartao>

      {nova && <FolhaNovo profile={profile} obras={obras} onFechar={() => setNova(false)} onCriado={mostrarSenha} />}
      {aberta && <FolhaPessoa pessoa={aberta} profile={profile} obras={obras} onFechar={() => setAberta(null)} onPronto={pronto} onSenha={mostrarSenha} />}
      {senha && <FolhaSenha {...senha} onFechar={() => setSenha(null)} />}
    </>
  )
}

// Perfil + obras liberadas: o mesmo bloco no Novo usuário e na ficha da pessoa.
function CamposAcesso({ papel, setPapel, obraIds, setObraIds, obras }) {
  const marcar = (id) => setObraIds((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]))
  return (
    <>
      <div className="campo">
        <label htmlFor="papel">Perfil<span className="obr">*</span></label>
        <select id="papel" value={papel} onChange={(e) => setPapel(e.target.value)}>
          {PAPEIS_DE_ACESSO.map((p) => <option key={p}>{p}</option>)}
        </select>
        <div className="ajuda">{DESCRICAO_DO_PAPEL[papel]}</div>
      </div>
      {precisaDeObra(papel) && (
        <fieldset className="campo" style={{ border: 0 }}>
          <legend style={{ fontWeight: 600, marginBottom: 6 }}>Obras liberadas</legend>
          {obras.map((o) => (
            <label key={o.id} className="opt" style={{ cursor: 'pointer' }}>
              <input type="checkbox" aria-label={o.nome} checked={obraIds.includes(o.id)} onChange={() => marcar(o.id)} style={{ width: 22, height: 22, minHeight: 0 }} />
              <span><b>{o.nome}</b><div className="mono muted" style={{ fontSize: 11, marginTop: 3 }}>{o.codigo}</div></span>
            </label>
          ))}
        </fieldset>
      )}
    </>
  )
}

function FolhaNovo({ profile, obras, onFechar, onCriado }) {
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [papel, setPapel] = useState('Mestre')
  const [obraIds, setObraIds] = useState([])
  const [enviando, setEnviando] = useState(false)
  const falta = !nome.trim() ? 'Preencha o nome.' : !email.trim() ? 'Preencha o email.' : erroDeAcesso(papel, obraIds)

  const criar = async () => {
    setEnviando(true)
    const r = await criarPessoa(profile, { nome, email, role: papel, obraIds: precisaDeObra(papel) ? obraIds : [] })
    setEnviando(false)
    if (r.erro) avisar(r.erro)
    else onCriado({ nome: nome.trim(), email: email.trim().toLowerCase(), senha: r.data.senha, nova: true })
  }

  return (
    <Folha titulo="Novo usuário" onFechar={onFechar}>
      <div className="form">
        <div className="campo">
          <label htmlFor="novo-nome">Nome<span className="obr">*</span></label>
          <input id="novo-nome" value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="off" />
        </div>
        <div className="campo">
          <label htmlFor="novo-email">Email<span className="obr">*</span></label>
          <input id="novo-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
          <div className="ajuda">É o login da pessoa. Ela entra com uma senha provisória que aparece depois de criar.</div>
        </div>
        <CamposAcesso papel={papel} setPapel={setPapel} obraIds={obraIds} setObraIds={setObraIds} obras={obras} />
        {falta && <div className="ajuda" role="status">{falta}</div>}
        <div className="acoes" style={{ padding: 0 }}>
          <button className="btn sec" onClick={onFechar}>Cancelar</button>
          <button className="btn pri" disabled={!!falta || enviando} onClick={criar}>{enviando ? 'Criando…' : 'Criar usuário'}</button>
        </div>
      </div>
    </Folha>
  )
}

// A ficha de uma pessoa: perfil e obras, senha, bloquear e excluir.
// Pendente (cadastrou antes do painel): Liberar ou Excluir.
function FolhaPessoa({ pessoa, profile, obras, onFechar, onPronto, onSenha }) {
  const pendente = pessoa.role === 'Aguardando'
  const [papel, setPapel] = useState(pendente ? 'Mestre' : pessoa.role)
  // Só as obras que aparecem para marcar: a concluída fica guardada sem contar (lib/pessoas.js).
  const [obraIds, setObraIds] = useState(() => pessoa.obra_ids.filter((id) => obras.some((o) => o.id === id)))
  const [enviando, setEnviando] = useState(false)
  const [excluindo, setExcluindo] = useState(false)
  const falta = erroDeAcesso(papel, obraIds)

  const enviar = async (pedido, aoTerminar) => {
    setEnviando(true)
    const r = await pedido
    setEnviando(false)
    if (r.erro) avisar(r.erro)
    else aoTerminar(r.data)
  }

  if (excluindo) return <FolhaExcluir pessoa={pessoa} profile={profile} onFechar={onFechar} onPronto={onPronto} />

  return (
    <Folha titulo={`${pendente ? 'Liberar' : 'Editar'} · ${pessoa.nome}`} onFechar={onFechar}>
      <div className="form">
        <div className="m" style={{ marginBottom: 4 }}>{pessoa.email}</div>
        <CamposAcesso papel={papel} setPapel={setPapel} obraIds={obraIds} setObraIds={setObraIds} obras={obras} />
        {falta && <div className="ajuda" role="status">{falta}</div>}
        <div className="acoes" style={{ padding: 0 }}>
          <button className="btn sec" onClick={onFechar}>Cancelar</button>
          <button className="btn pri" disabled={!!falta || enviando}
            onClick={() => enviar(salvarAcesso(profile, pessoa.id, { role: papel, obraIds }), () => onPronto(pendente ? `${pessoa.nome} liberado.` : 'Salvo.'))}>
            {enviando ? 'Salvando…' : pendente ? 'Liberar' : 'Salvar'}
          </button>
        </div>

        {(!pendente || !pessoa.ativo) && (
          <div className="acoes um" style={{ padding: 0, borderTop: '1px solid var(--line2)', paddingTop: 16 }}>
            {!pendente && <button className="btn sec" disabled={enviando}
              onClick={() => enviar(redefinirSenha(profile, pessoa.id), (d) => onSenha({ nome: pessoa.nome, email: pessoa.email, senha: d.senha }))}>
              Redefinir senha
            </button>}
            {!pendente && <div className="ajuda">Cria uma senha provisória nova. A antiga para de funcionar e quem estava logado com ela sai.</div>}
            <button className={`btn ${pessoa.ativo ? 'perigo' : 'sec'}`} disabled={enviando}
              onClick={() => enviar(definirAtivo(profile, pessoa.id, !pessoa.ativo), () => onPronto(pessoa.ativo ? `${pessoa.nome} bloqueado.` : `${pessoa.nome} desbloqueado.`))}>
              {pessoa.ativo ? 'Bloquear' : 'Desbloquear'}
            </button>
            {pessoa.ativo && <div className="ajuda">Bloqueado não entra e não vê nada, mas o que lançou continua no app. É o caminho para quem saiu da equipe.</div>}
          </div>
        )}
        <div className="acoes um" style={{ padding: 0, borderTop: '1px solid var(--line2)', paddingTop: 16 }}>
          <button className="btn perigo" disabled={enviando} onClick={() => setExcluindo(true)}>Excluir</button>
          <div className="ajuda">Só para cadastro feito errado: apaga o login de vez.</div>
        </div>
      </div>
    </Folha>
  )
}

function FolhaExcluir({ pessoa, profile, onFechar, onPronto }) {
  const [digitado, setDigitado] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [comRegistros, setComRegistros] = useState(null) // a frase do servidor, quando a pessoa tem lançamentos

  const excluir = async () => {
    setEnviando(true)
    const r = await excluirPessoa(profile, pessoa.id, digitado)
    setEnviando(false)
    if (r.temRegistros) setComRegistros(r.erro)
    else if (r.erro) avisar(r.erro)
    else onPronto(`${pessoa.nome} foi excluído.`)
  }
  const bloquear = async () => {
    setEnviando(true)
    const r = await definirAtivo(profile, pessoa.id, false)
    setEnviando(false)
    if (r.erro) avisar(r.erro)
    else onPronto(`${pessoa.nome} bloqueado.`)
  }

  return (
    <Folha titulo={`Excluir · ${pessoa.nome}`} onFechar={onFechar}>
      <div className="form">
        {comRegistros ? (
          <>
            <div className="faixa" role="alert">{comRegistros}</div>
            <div className="acoes" style={{ padding: 0 }}>
              <button className="btn sec" onClick={onFechar}>Cancelar</button>
              {pessoa.ativo
                ? <button className="btn perigo" disabled={enviando} onClick={bloquear}>{enviando ? 'Bloqueando…' : 'Bloquear no lugar'}</button>
                : <button className="btn sec" onClick={onFechar}>Já está bloqueado</button>}
            </div>
          </>
        ) : (
          <>
            <div className="campo">
              <label htmlFor="confirma">Para confirmar, digite o nome: <b>{pessoa.nome}</b></label>
              <input id="confirma" value={digitado} onChange={(e) => setDigitado(e.target.value)} autoComplete="off" />
              <div className="ajuda">Apaga o login de vez. Não dá para desfazer.</div>
            </div>
            <div className="acoes" style={{ padding: 0 }}>
              <button className="btn sec" onClick={onFechar}>Cancelar</button>
              <button className="btn perigo" disabled={!confirmaExclusao(digitado, pessoa.nome) || enviando} onClick={excluir}>
                {enviando ? 'Excluindo…' : 'Excluir de vez'}
              </button>
            </div>
          </>
        )}
      </div>
    </Folha>
  )
}

// A senha provisória aparece uma vez: fechou, não volta (o servidor não guarda em texto).
function FolhaSenha({ nome, email, senha, nova, onFechar }) {
  const [copiada, setCopiada] = useState(false)
  const copiar = async () => {
    try { await navigator.clipboard.writeText(senha); setCopiada(true) } catch (_e) { avisar('Não deu para copiar. Selecione a senha e copie à mão.') }
  }
  return (
    <Folha titulo={nova ? 'Usuário criado' : 'Senha nova'} onFechar={onFechar}>
      <div className="form">
        <div>Mande para <b>{nome}</b>:</div>
        <div className="kv">
          <div><div className="rotulo">Email</div><div className="v">{email}</div></div>
          <div><div className="rotulo">Senha provisória</div><div className="v" style={{ fontFamily: 'var(--mono)', fontSize: 22, userSelect: 'all' }}>{senha}</div></div>
        </div>
        <div className="faixa">Esta senha só aparece agora. Copie antes de fechar.</div>
        <div className="acoes" style={{ padding: 0 }}>
          <button className="btn pri" onClick={copiar}>{copiada ? 'Copiada ✓' : 'Copiar senha'}</button>
          <button className="btn sec" onClick={onFechar}>Fechar</button>
        </div>
      </div>
    </Folha>
  )
}
