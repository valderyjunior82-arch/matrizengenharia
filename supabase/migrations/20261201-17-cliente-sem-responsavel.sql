-- 17: o Cliente não vê o nome do responsável da frente (o empreiteiro).
-- Decisão do engenheiro em 01/12/2026 (docs/permissoes/QUEM-PODE-O-QUE.md, pergunta D;
-- já estava no PLANO: "nome de responsável: não, nunca"). Até aqui a função devolvia o nome
-- para todo mundo que lê a frente. Agora só para quem lança no canteiro (Engenheiro, Mestre)
-- ou grava dinheiro (Financeiro, que liga a nota e o contrato à frente). A tela não muda:
-- ela já esconde o nome quando vem vazio. Desfazer: supabase/desfazer/20261201-17-desfazer.sql.
create or replace function public.frentes_da_obra(p_obra uuid) returns setof public.frentes
language sql stable security definer set search_path = '' as $$
  select f.id, f.obra_id, f.servico, f.ambiente,
    case when public.lanca_no_canteiro() or public.mexe_dinheiro() then f.responsavel end,
    f.data_inicio_prevista, f.data_termino_prevista,
    f.data_limite_decisao, f.situacao, f.percentual, f.ultimo_avanco_em, f.marcada_pronta_por, f.marcada_pronta_em,
    case when public.lanca_no_canteiro() then f.comentario_devolucao end,
    f.data_conclusao, f.created_at
  from public.frentes f
  where f.obra_id = p_obra
    and (public.mexe_dinheiro() or f.obra_id in (select public.obras_visiveis()))
$$;
