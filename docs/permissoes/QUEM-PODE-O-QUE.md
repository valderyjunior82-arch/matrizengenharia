# Quem pode o quê: Matriz Engenharia

Última atualização: 01/12/2026 · Decidido por: Valdery (engenheiro, dono da Matriz Engenharia)

Este arquivo manda nas permissões do app. O quadro da seção 4 está também em `quadro.json` (uma entrada por ação, chave `assunto.acao`). Ele substitui a "Matriz de permissões" do `PLANO-DO-PROJETO.md` e a seção "Permissões" do `PRD-BACKEND.md`, que ficaram velhas (não têm Financeiro, Contador nem o pedido de material).

## 1. Os perfis

| Perfil (valor gravado) | No modelo do curso | Quem é | Pessoas hoje | Usa mais no | Vê quais obras |
|---|---|---|---|---|---|
| Engenheiro | admin_master | o dono: toca as obras, decide e paga | 1 | computador e celular | todas |
| Financeiro | gerente, só do dinheiro | lança notas, parcelas e contratos | 0 (1 de teste) | computador | todas, para o dinheiro (o Caixa geral junta todas) |
| Contador | gerente, só leitura | confere o dinheiro | 0 (1 de teste) | computador | todas, só o dinheiro |
| Mestre | usuario | o canteiro: diário, fotos, pedido de material | 0 (1 de teste) | celular | só as marcadas em `membros` |
| Cliente | perfil a mais | dono do apartamento, acompanha | 0 (1 de teste) | celular | só a dele, marcada em `membros` |

Por que o Cliente existe: o plano previu desde o começo a "Visão do cliente" (avanço e fotos da obra dele). Por que não há gerente de obra: ninguém além do Engenheiro libera conta ou abre obra.

Situações: **pendente** = perfil `Aguardando` (não vê nada até ser liberado); **ativo** = `ativo = true`; **bloqueado** = `ativo = false` (perde o acesso na hora; o que lançou continua com o nome dele).

Regras que valem sempre:
- Ninguém escolhe o próprio perfil. Conta nova é criada pelo Engenheiro no Painel de admin, já com perfil e obras; `Aguardando` sobra só para quem se cadastrou antes de 01/12.
- Saiu da equipe é bloqueado, não excluído. Excluir é só para cadastro feito errado, sem nada lançado.
- O cadastro público está **fechado** (decisão de 01/12, pergunta L revista): quem cria conta é o Engenheiro, pelo Painel de admin, com senha provisória.
- Ninguém muda o próprio perfil nem o próprio acesso, e o último Engenheiro ativo não sai (função `admin-usuarios`; o gatilho `proteger_profiles` recusa qualquer mudança de perfil ou situação vinda do navegador). Por isso o app nunca fica sem Engenheiro ativo.

## 2. As duas perguntas de cada célula

1. **O perfil:** o que a pessoa pode fazer.
2. **As obras:** em quais. Mestre e Cliente só nas obras de `membros`. Engenheiro, Financeiro e Contador veem todas, porque o dinheiro é da empresa e o Caixa geral compara as obras; Financeiro e Contador não veem o canteiro (diário, fotos) de obra nenhuma.

O app não liga e desliga módulos por pessoa: o módulo vem do perfil.

## 3. Os valores de uma célula

| Na célula | Quer dizer | O que exige do banco |
|---|---|---|
| pode | pode, em toda linha das obras dele | nada além da obra |
| só os dele | só no que ele mesmo criou | a tabela guarda quem criou (`autor_id`), e ninguém troca o dono depois |
| só da equipe dele | só no que é das pessoas abaixo dele | cada pessoa guarda quem é o gerente dela (não usado hoje) |
| só ver | lê, não mexe | nada |
| · | não pode, e não vê o botão | nada |
| ninguém | nem o Engenheiro: o banco escreve sozinho | um gatilho ou uma função do banco |

💰 = dinheiro · ⚖ = dado pessoal de terceiro (decisões do dono, item por item) · ⚠ = o app fazia diferente em 01/12 (ver "Em aberto").

## 4. O quadro

| Assunto | Ação | Engenheiro | Financeiro | Contador | Mestre | Cliente |
|---|---|---|---|---|---|---|
| Obra | Ver nome e situação `obra.ver` | pode | só ver | só ver | só ver | só ver |
| Obra | Ver endereço e nome do cliente ⚖ · O Cliente vê só a obra dele `obra.ver_endereco_cliente` | pode | só ver | só ver | só ver | só ver |
| Obra | Criar `obra.criar` | pode | · | · | · | · |
| Obra | Editar `obra.editar` | pode | · | · | · | · |
| Obra | Apagar · Só a obra sem nada lançado `obra.apagar` | pode | · | · | · | · |
| Obra | Parar ou concluir · A concluída sai do seletor e continua no Caixa geral `obra.parar_concluir` | pode | · | · | · | · |
| Pessoas | Ver a lista de pessoas, com o email `pessoas.ver_lista` | pode | · | · | · | · |
| Pessoas | Ver o nome de quem lançou · No diário e nas fotos `pessoas.ver_nome_autor` | pode | · | · | pode | pode |
| Pessoas | Criar conta, redefinir senha, mudar perfil e obras, bloquear · Só pelo Painel de admin; ninguém muda o próprio acesso; o último Engenheiro ativo não sai `pessoas.liberar` | pode | · | · | · | · |
| Pessoas | Editar o próprio nome `pessoas.editar_proprio_nome` | só os dele | só os dele | só os dele | só os dele | só os dele |
| Pessoas | Excluir conta · Só conta sem nada lançado (cadastro feito errado); quem saiu da equipe se bloqueia `pessoas.apagar` | pode | · | · | · | · |
| Frentes | Ver · Contador: só o nome do serviço, dentro da nota `frentes.ver` | pode | só ver | · | só ver | só ver |
| Frentes | Ver o responsável (empreiteiro) ⚖ · O Cliente não vê desde a migration 17 `frentes.ver_responsavel` | pode | só ver | · | só ver | · |
| Frentes | Ver o comentário de devolução · Só quem lança no canteiro `frentes.ver_comentario_devolucao` | pode | · | · | só ver | · |
| Frentes | Criar `frentes.criar` | pode | · | · | · | · |
| Frentes | Editar `frentes.editar` | pode | · | · | · | · |
| Frentes | Apagar · Só sem nada ligado `frentes.apagar` | pode | · | · | · | · |
| Frentes | Marcar pronta · Vai para aprovação `frentes.marcar_pronta` | pode | · | · | pode | · |
| Frentes | Aprovar ou devolver · Devolver pede comentário `frentes.aprovar_devolver` | pode | · | · | · | · |
| Frentes | % e último avanço · O diário atualiza sozinho `frentes.avanco_automatico` | ninguém | ninguém | ninguém | ninguém | ninguém |
| Diário | Ver Avanço e Equipe `diario.ver` | pode | · | · | pode | só ver |
| Diário | Ver Ocorrência `diario.ver_ocorrencia` | pode | · | · | pode | · |
| Diário | Criar · Mestre só com a data de hoje `diario.criar` | pode | · | · | pode | · |
| Diário | Editar · Mestre só no mesmo dia `diario.editar` | pode | · | · | só os dele | · |
| Diário | Apagar · Mestre só no mesmo dia `diario.apagar` | pode | · | · | só os dele | · |
| Fotos | Ver · Cliente sem as fotos de Ocorrência `fotos.ver` | pode | · | · | pode | só ver |
| Fotos | Criar · Mestre só no dia de hoje `fotos.criar` | pode | · | · | pode | · |
| Fotos | Apagar · Mestre só no mesmo dia `fotos.apagar` | pode | · | · | só os dele | · |
| Materiais | Ver, com o fornecedor · Financeiro: só para ligar a nota `materiais.ver` | pode | só ver | · | pode | · |
| Materiais | Pedir · Nasce “Aguardando aprovação” `materiais.pedir` | pode | · | · | pode | · |
| Materiais | Criar já como compra `materiais.criar_compra` | pode | · | · | · | · |
| Materiais | Aprovar pedido `materiais.aprovar` | pode | · | · | · | · |
| Materiais | Recusar pedido · Apaga o pedido `materiais.recusar` | pode | · | · | · | · |
| Materiais | Cancelar o próprio pedido · Pergunta G `materiais.cancelar_proprio_pedido` | pode | · | · | · | · |
| Materiais | Editar `materiais.editar` | pode | · | · | · | · |
| Materiais | Apagar · Só sem nota ligada `materiais.apagar` | pode | · | · | · | · |
| Materiais | Marcar entregue · Só depois de aprovado `materiais.marcar_entregue` | pode | · | · | pode | · |
| Notas e parcelas 💰 | Ver, com o valor `notas.ver` | pode | pode | só ver | · | · |
| Notas e parcelas 💰 | Criar, com a foto da nota `notas.criar` | pode | pode | · | · | · |
| Notas e parcelas 💰 | Editar · Pergunta B `notas.editar` | pode | pode | · | · | · |
| Notas e parcelas 💰 | Apagar · Pergunta B `notas.apagar` | pode | pode | · | · | · |
| Notas e parcelas 💰 | Lançar Aporte de sócio · Só na Empresa (sem obra) `notas.aporte_socio` | pode | pode | · | · | · |
| Notas e parcelas 💰 | Importar a planilha · Só pelo script, nunca pelo app `notas.importar_planilha` | ninguém | ninguém | ninguém | ninguém | ninguém |
| Contrato do empreiteiro 💰 | Ver, com o valor `contrato.ver` | pode | pode | só ver | · | · |
| Contrato do empreiteiro 💰 | Criar `contrato.criar` | pode | pode | · | · | · |
| Contrato do empreiteiro 💰 | Editar · Nunca abaixo do já pago `contrato.editar` | pode | pode | · | · | · |
| Contrato do empreiteiro 💰 | Apagar · Só sem nota ligada `contrato.apagar` | pode | pode | · | · | · |
| Bancos 💰 | Ver o saldo `bancos.ver` | pode | pode | só ver | · | · |
| Bancos 💰 | Criar, editar, apagar saldo inicial e transferência `bancos.mexer` | pode | pode | · | · | · |
| Fornecedores (Cadastros) | Ver `fornecedores.ver` | pode | pode | só ver | · | · |
| Fornecedores (Cadastros) | Criar, editar, apagar · A nota antiga guarda o nome `fornecedores.mexer` | pode | pode | · | · | · |
| Caixa geral 💰 | Ver todas as obras juntas · É comparativo entre obras `caixa.ver` | pode | pode | só ver | · | · |
| Painel Hoje | Ver `hoje.ver` | pode | · | · | · | · |
| Histórico de mudanças | Ver · Não existe hoje (pergunta F) `historico.ver` | · | · | · | · | · |
| Histórico de mudanças | Criar, editar, apagar · Só o banco escreve `historico.mexer` | ninguém | ninguém | ninguém | ninguém | ninguém |

## 5. O menu de cada perfil

- **Engenheiro:** Hoje · Frentes · Diário · Materiais · Financeiro · Caixa geral · Cadastros · Obras · Pessoas · Perfil, e o botão Lançar nota.
- **Financeiro:** Financeiro · Caixa geral · Cadastros · Perfil, e o botão Lançar nota.
- **Contador:** Financeiro · Caixa geral · Perfil.
- **Mestre:** Diário · Frentes · Materiais · Perfil.
- **Cliente:** Andamento · Diário · Perfil.

## 6. As perguntas que pegam (respondidas em 01/12/2026)

Dinheiro e dado de terceiro (decididas pelo dono):
- [x] **A. Quem vê valor?** Engenheiro, Financeiro e Contador. Mestre e Cliente nunca.
- [x] **B. O Financeiro edita e apaga qualquer nota**, inclusive as do Engenheiro e as da planilha. Sim.
- [x] **C. O Mestre vê o endereço da obra e o nome do cliente.** Sim.
- [x] **D. O Cliente não vê o nome do responsável da frente** (o empreiteiro). Corrigido em 01/12 (migration 17).
- [x] **E. O Mestre vê o nome do fornecedor do material.** Sim.
- [x] **F. Histórico de quem mudou ou apagou nota:** sim, mas depois, só para o dinheiro. Até lá, nota editada não deixa rastro: **risco aceito pelo Valdery em 01/12/2026**.
- [x] **Email das pessoas:** só o Engenheiro vê (tela Pessoas). Os outros leem só o nome, por `nomes_visiveis()`.

Rascunho:
- [x] **H. Não há rascunho.** "Previsto" numa nota é conta a pagar, visível a quem vê dinheiro.

Apagar:
- [x] **I.** Apagar é de vez, só o que não tem nada ligado: o banco recusa e a tela diz o que está ligado. Pessoa só se exclui sem nada lançado; com lançamento, se bloqueia. Nada sai em cascata, a não ser a foto do registro (abaixo).
- [x] O que outro módulo lê (obra, frente, material, contrato) só o Engenheiro apaga, e o banco trava se houver algo ligado. Fornecedor é exceção: a nota guarda o nome em texto.
- [x] **J.** A foto sai junto com o registro do diário. O arquivo fica órfão no Storage (limite aceito).

Assinar e travar:
- [x] **K.** Nada se assina por enquanto. O diário trava sozinho para o Mestre na virada do dia; só o Engenheiro edita dia anterior, sem pedir o porquê.

Quem dá poder a quem:
- [x] Só o Engenheiro cria conta, redefine senha, muda perfil, muda as obras de alguém, bloqueia e exclui (Painel de admin, função `admin-usuarios`).
- [x] **L (revista em 01/12).** Cadastro público fechado: ninguém cria conta sozinho.
- [x] "Só os dele" funciona em diário, fotos e notas (`autor_id`). Material e frente não guardam quem criou.
- [x] **G.** O Mestre não cancela o próprio pedido de material: pede para o Engenheiro recusar.

Obra:
- [x] Veem todas: Engenheiro, Financeiro e Contador (dinheiro e Caixa geral).
- [x] **M.** A obra concluída sai do seletor, continua no Caixa geral e não trava: o Engenheiro ainda corrige.
- [x] Obra nova: só o Engenheiro, pelo app.

Histórico:
- [x] Não existe hoje. Risco aceito (pergunta F).

Telas:
- [x] Botão que a pessoa não pode usar não aparece; o menu bate com o "Ver". Conferido em 01/12 (Fase 4): as telas perguntam a `permissoes.js` e o menu de cada app segue a seção 5.

## 7. Como o quadro vira app

1. `docs/permissoes/quadro.json`: o quadro inteiro, uma entrada por ação.
2. `src/lib/permissoes.js`: o único lugar do código que responde "pode?". Hoje responde por grupo (`veDinheiro`, `mexeDinheiro`, `lancaNoCanteiro`, `podeEditarRegistro`), não por chave do quadro.
3. Um teste que confere o código contra o JSON dentro do `npm run check`. **Ainda não existe** (ver "Em aberto").
4. A barreira é o banco (RLS). Perfil e situação de pessoa só mudam pela função `admin-usuarios` (migration 20). As políticas passam por `obras_visiveis()`, `ve_dinheiro()`, `mexe_dinheiro()` e `lanca_no_canteiro()`; nenhuma usa `using (true)`.
5. `supabase/tests/permissoes.sql`: cada perfil tenta ler e gravar na obra dele e na do vizinho.
6. Antes de abrir para gente de verdade: o teste do estranho, com cada conta de teste.

## 8. Mudar depois

Mudar uma permissão é mudar, de uma vez: o quadro deste arquivo, o `quadro.json`, o `src/lib/permissoes.js`, a regra do banco (migration) e o `permissoes.sql`. E uma linha aqui embaixo com a data, quem decidiu e por quê.

- 01/12/2026 · Valdery · Quadro aprovado como proposto, sem mudanças; perguntas A a M com a recomendação.
- 01/12/2026 · Valdery · Fase 4, item 1: o Cliente deixa de ver o nome do responsável da frente (migration 17; `frentes_da_obra()` devolve vazio para ele). Desfazer: `supabase/desfazer/20261201-17-desfazer.sql`. `permissoes.sql`: TUDO CERTO.
- 01/12/2026 · Valdery · Fase 4, item 2: Aporte de sócio só na Empresa passa a valer também no banco (migration 18, gatilho `aporte_so_na_empresa`, mesma frase da tela). Antes só a tela recusava. Desfazer: `supabase/desfazer/20261201-18-desfazer.sql`. `permissoes.sql`: TUDO CERTO.
- 01/12/2026 · Valdery · Fase 4, item 3: o valor do contrato do empreiteiro não fica abaixo do já pago, também no banco (migration 19, gatilho `contrato_nao_abaixo_do_pago`; "pago" = Saída Realizada ligada ao contrato, a mesma regra de `pagamentosDoContrato`). Antes só a tela recusava. Desfazer: `supabase/desfazer/20261201-19-desfazer.sql`. `permissoes.sql`: TUDO CERTO.
- 01/12/2026 · Valdery · O Financeiro **não** vê o comentário de devolução da frente (era "só ver" na proposta). É conversa do canteiro entre Engenheiro e Mestre, e ele não precisa dela para lançar nota. O app já fazia assim (migration 15); só o quadro mudou. `permissoes.sql` já confere.
- 01/12/2026 · Valdery · Painel de admin: o cadastro público **fecha** (revê a pergunta L, decidida no mesmo dia) e o Engenheiro passa a **excluir** conta sem nada lançado (`pessoas.apagar`, antes "ninguém"). Por quê: ninguém de fora cria conta no app no ar, e cadastro feito errado precisa sair. Quem saiu da equipe continua sendo bloqueado. Feito pela Edge Function `admin-usuarios` (chave de serviço só no servidor; confere no banco, a cada pedido, se quem chama é Engenheiro ativo; ninguém mexe na própria conta; o último Engenheiro ativo não sai). Migration 20: pelo navegador ninguém muda perfil nem situação, nem o Engenheiro; só a função. Desfazer: `supabase/desfazer/20261201-20-desfazer.sql`. `permissoes.sql`: TUDO CERTO.

## Em aberto

Achados da conferência de 01/12 (Fase 4), ainda sem correção:
- [PENDENTE] O Cliente consegue ler o nome (só o nome) de outro Cliente da mesma obra por `nomes_visiveis()`. Risco muito baixo.
- [ok, sem risco] Contador: o banco deixa ler fornecedores e bancos, mas ele não tem a tela Cadastros (vê menos que o quadro; o menu aprovado é assim).

Outros:
- [PENDENTE] Teste que confere `src/lib/permissoes.js` contra o `quadro.json` (seção 7, item 3).
- [PENDENTE] A lista de perfis está copiada em `permissoes.js`, `vocabulario.js` e `App.jsx` (achado de 27/11): deveria ter um dono só.
- [DESCOBRIR NO USO] Histórico de mudanças do dinheiro (pergunta F).
- [DESCOBRIR NO USO] Assinar o dia ou a medição, e quem reabre (pergunta K).
- [DESCOBRIR NO USO] O Mestre cancelar o próprio pedido (pergunta G): exige guardar quem pediu.
