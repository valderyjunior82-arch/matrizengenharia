// Entrar. Não há cadastro público: quem cria a conta é o administrador, no Painel de admin,
// com uma senha provisória (decisão do engenheiro em 01/12/2026). Esqueceu a senha: pede outra a ele.
import { useState } from 'react'
import { useSessao } from '../lib/SessaoContext.jsx'
import { contasDeExemplo } from '../lib/dados.js'
import { CAMPOS_ENTRAR } from '../lib/formularios.js'
import { Formulario, MarcaM } from '../components/index.jsx'

export default function Login() {
  const { entrar } = useSessao()
  const [erro, setErro] = useState(null)
  const [esqueci, setEsqueci] = useState(false)
  const exemplo = contasDeExemplo()

  const enviar = async (valores) => {
    setErro(null)
    const r = await entrar(valores)
    if (r.erro) setErro(r.erro)
  }

  return (
    <div className="entrada">
      <div style={{ width: '100%', maxWidth: 420 }}>
        <div className="marca"><MarcaM tamanho={64} rotulo="Matriz Engenharia" /><span>MATRIZ<br />ENGENHARIA</span></div>
        <div className="card">
          <div className="ch"><span className="mono">Entrar</span></div>
          {erro && <div className="aviso erro" role="alert" style={{ color: 'var(--red-ink)', fontWeight: 600 }}>{erro}</div>}
          <Formulario campos={CAMPOS_ENTRAR} rotuloSalvar="Entrar" onSalvar={enviar} />
          <div className="aviso" style={{ borderTop: '1px solid var(--line2)' }}>
            {esqueci
              ? <span role="status">Peça uma senha nova ao administrador.</span>
              : <button className="texto-link" onClick={() => setEsqueci(true)}>Esqueci minha senha</button>}
          </div>
          {exemplo && (
            <div className="aviso" style={{ borderTop: '1px solid var(--line2)', fontSize: 14 }}>
              Dados de exemplo (nada sai deste computador). Senha de teste de todas: <b>{exemplo.senha}</b>
              {exemplo.contas.map((c) => <div key={c.email}>{c.email} · {c.role}</div>)}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
