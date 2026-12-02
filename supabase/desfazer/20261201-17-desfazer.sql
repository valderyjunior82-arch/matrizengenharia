-- DESFAZER a migration 17: volta frentes_da_obra exatamente como a 16 deixou (o Cliente volta a ver o responsável).
-- Rodar pelo apply_migration só se o engenheiro pedir.
create or replace function public.frentes_da_obra(p_obra uuid) returns setof public.frentes
language sql stable security definer set search_path = '' as $$
  select f.id, f.obra_id, f.servico, f.ambiente, f.responsavel, f.data_inicio_prevista, f.data_termino_prevista,
    f.data_limite_decisao, f.situacao, f.percentual, f.ultimo_avanco_em, f.marcada_pronta_por, f.marcada_pronta_em,
    case when public.lanca_no_canteiro() then f.comentario_devolucao end,
    f.data_conclusao, f.created_at
  from public.frentes f
  where f.obra_id = p_obra
    and (public.mexe_dinheiro() or f.obra_id in (select public.obras_visiveis()))
$$;
