-- 20 · Painel de admin (decisão do engenheiro em 01/12/2026).
-- Perfil (role) e situação (ativo) passam a mudar SÓ pela Edge Function admin-usuarios,
-- que usa a chave de serviço: o pedido dela chega sem usuário (auth.uid() nulo) e passa.
-- Pelo navegador ninguém muda, nem o Engenheiro: antes ele mudava direto na tabela;
-- agora o Painel chama a função, que confere o administrador no banco, barra a própria
-- conta e o último administrador, e bloqueia também o login do Supabase.
-- Desfazer: supabase/desfazer/20261201-20-desfazer.sql.

create or replace function public.proteger_profiles() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then return new; end if;
  if new.role is distinct from old.role or new.ativo is distinct from old.ativo then
    raise exception 'Perfil e acesso só mudam pelo Painel de admin.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function public.proteger_profiles() from public, anon, authenticated;
