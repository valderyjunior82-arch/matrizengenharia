# Relatório de segurança: "O teste do estranho"

**Data do teste:** 01/12/2026 · **Banco:** Supabase `matriz-engenharia` (produção) · **Resultado:** 100% 🔒, nenhuma porta aberta · **Corrigido:** nada; não houve o que corrigir.

## 1. Raio-X das trancas

As 11 tabelas do app têm RLS ligada (a regra que filtra linha por pessoa). O visitante sem login (`anon`) não tem permissão em nenhuma delas, nem em nenhuma função. Não sobrou nenhuma política provisória "liberada" (`using (true)` ou parecida): toda política passa por `obras_visiveis()`, `eh_engenheiro()`, `ve_dinheiro()`, `mexe_dinheiro()`, `lanca_no_canteiro()` ou pelo próprio `auth.uid()`.

| Tabela | RLS | Ler | Gravar / alterar / apagar |
|---|---|---|---|
| obras | ligada | quem vê dinheiro, ou membro | só Engenheiro |
| membros | ligada | Engenheiro; a pessoa vê as próprias | só Engenheiro |
| profiles | ligada | o próprio; Engenheiro todos | o próprio (o gatilho `proteger_profiles` recusa papel e status); sem apagar |
| frentes | ligada | Engenheiro/Financeiro, ou Mestre na obra dele | só Engenheiro (Mestre só pela função `marcar_frente_pronta`) |
| materiais | ligada | Engenheiro/Financeiro, ou Mestre na obra dele | Mestre só pede ("Aguardando aprovação"); o resto, Engenheiro |
| registros_diario | ligada | membro da obra (Cliente sem Ocorrência) | quem lança no canteiro; Mestre só o dele, no dia |
| fotos | ligada | membro da obra (Cliente sem foto de Ocorrência) | idem diário |
| lancamentos | ligada | quem vê dinheiro | quem mexe em dinheiro |
| contratos_empreiteiros | ligada | quem vê dinheiro | quem mexe em dinheiro |
| movimentos_banco | ligada | quem vê dinheiro | quem mexe em dinheiro, só na obra interna |
| fornecedores | ligada | quem vê dinheiro | quem mexe em dinheiro |

Arquivos: os dois depósitos (`fotos-obra` e `comprovantes`) são privados e só abrem para quem está logado e pode ver aquela obra.

## 2. Teste do estranho (sem login): `node teste-do-estranho.mjs`

Usa só o endereço e a chave publicável do `.env.local`. Tentou ler, inserir e apagar nas 11 tabelas, chamar as 13 funções, listar e enviar arquivo nos 2 depósitos, criar conta e chamar a função do Painel de admin.
**Resultado: 52 de 52 tentativas 🔒.** Criar conta: recusado ("Signups not allowed"). Painel de admin: recusado (401).

## 3. Teste do intruso logado: `supabase/tests/teste-do-intruso.sql`

Roda dentro do banco, simulando o login de cada pessoa (o banco aplica as mesmas regras do login de verdade), e desfaz tudo no fim. Nenhuma conta foi criada de verdade, então não sobrou usuário de teste para apagar (conferido: 0 contas, 0 obras, 0 arquivos de teste no banco).

- **Mestre (o "usuario" comum), 29 tentativas, todas 🔒:** não lê nem mexe em nota, contrato, banco ou fornecedor; não aprova frente nem pedido de material; não apaga obra, frente, material, membro nem o diário dos outros; não lê nem altera o perfil dos outros; não muda o próprio papel, status nem entra em outra obra; não vê a obra vizinha.
- **Cliente, 34 tentativas, todas 🔒:** as mesmas 29, mais: não lança diário, não lê material nem Ocorrência, não pede material, não marca frente pronta.
- **Aguardando (o "pendente"), 18 tentativas, todas 🔒:** lê zero linhas em todas as tabelas e funções; não se aprova (nem para Mestre nem para Engenheiro); não entra em obra; não lança diário.

**Contraprova:** as mesmas pessoas fazendo o que podem (Mestre lê a obra dele, pede material e lança diário; Engenheiro lê perfis e lança nota) conseguiram. Ou seja, o teste enxerga porta aberta quando ela existe.

**Diferença do pedido para o quadro de permissões:** o pedido dizia que o usuário comum "não pode excluir registros". Pelo quadro (`docs/permissoes/QUEM-PODE-O-QUE.md`), o Mestre **pode** apagar o diário que ele mesmo lançou, no mesmo dia. Vale o quadro; o teste confere que ele não apaga o dos outros nem nada além disso.

## 4. Correções

Nenhuma. Não apareceu nenhum 🚨.

## 5. Avisos de segurança do Supabase (os 9 de sempre, nenhum novo)

- **8 × "função SECURITY DEFINER executável por quem está logado"** (`obras_visiveis`, `eh_engenheiro`, `nomes_visiveis`, `colegas_visiveis`, `nomes_das_frentes`, `frentes_da_obra`, `marcar_frente_pronta`, `marcar_material_entregue`). **Intencional.** Em português: são funções que olham uma informação protegida para responder uma pergunta pequena ("quais obras eu vejo?", "qual o nome de quem lançou?"). Cada uma só devolve o que a pessoa já pode ver, e o visitante sem login não consegue chamar nenhuma (teste do estranho).
- **1 × "Proteção contra senha vazada desligada".** É um recurso do plano pago do Supabase (confere a senha numa lista de senhas vazadas na internet). Já explicado; nada a fazer agora.

## Lembrete

**Tabela nova = rodar esta auditoria de novo:** `node teste-do-estranho.mjs` (acrescentar a tabela na lista `TABELAS`), o `supabase/tests/teste-do-intruso.sql` e o `supabase/tests/permissoes.sql` pelo `execute_sql`.
