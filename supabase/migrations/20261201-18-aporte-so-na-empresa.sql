-- 18: Aporte de sócio só se lança na Empresa (sem obra), agora também no banco.
-- Decisão do engenheiro em 27/11 (numa obra de cliente o aporte viraria "Recebido" no painel),
-- confirmada no quadro em 01/12 (docs/permissoes/QUEM-PODE-O-QUE.md, notas.aporte_socio).
-- Até aqui só a tela recusava (camposDaNota em financeiro.js); quem gravasse por fora passava.
-- A frase é a mesma de MSG_APORTE_SO_NA_EMPRESA: o P0001 chega à tela sem tradução (errosBanco.js).
-- SECURITY INVOKER: quem grava dinheiro já lê todas as obras, inclusive a interna.
-- Vale também para o script da planilha (que já põe os aportes na Empresa).
-- Desfazer: supabase/desfazer/20261201-18-desfazer.sql.
create function public.aporte_so_na_empresa() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (select 1 from public.obras o where o.id = new.obra_id and o.interna) then
    raise exception 'Aporte de sócio só se lança na Empresa (sem obra).' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.aporte_so_na_empresa() from public, anon, authenticated;

create trigger aporte_so_na_empresa before insert or update of categoria, obra_id on public.lancamentos
  for each row when (new.categoria = 'Aporte de sócio')
  execute function public.aporte_so_na_empresa();
