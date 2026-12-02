-- 19: o valor do contrato do empreiteiro não fica abaixo do que já foi pago, agora também no banco.
-- Decisão do engenheiro em 25/11, confirmada no quadro em 01/12 (docs/permissoes/QUEM-PODE-O-QUE.md,
-- contrato.editar). Até aqui só a tela recusava (erroValorDoContrato em financeiro.js).
-- "Pago" é a mesma regra de pagamentosDoContrato: Saída Realizada ligada ao contrato.
-- Só olha quando o valor muda: contrato antigo e edição de outro campo passam como antes.
-- A frase segue a de erroValorDoContrato; o P0001 chega à tela sem tradução (errosBanco.js).
-- SECURITY INVOKER: quem edita contrato (mexe_dinheiro) já lê todos os lançamentos.
-- Desfazer: supabase/desfazer/20261201-19-desfazer.sql.
create function public.contrato_nao_abaixo_do_pago() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  v_pago numeric;
begin
  select coalesce(sum(l.valor), 0) into v_pago from public.lancamentos l
  where l.contrato_empreiteiro_id = new.id and l.tipo = 'Saída' and l.situacao = 'Realizado';
  if new.valor_contratado < v_pago then
    raise exception 'O valor não pode ser menor que o já pago (R$ %).',
      replace(replace(replace(to_char(v_pago, 'FM999,999,999,990.00'), ',', '#'), '.', ','), '#', '.')
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.contrato_nao_abaixo_do_pago() from public, anon, authenticated;

create trigger contrato_nao_abaixo_do_pago before update of valor_contratado on public.contratos_empreiteiros
  for each row when (new.valor_contratado is distinct from old.valor_contratado)
  execute function public.contrato_nao_abaixo_do_pago();
