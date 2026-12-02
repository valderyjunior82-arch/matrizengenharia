-- 21 · Encerrar as sessões abertas de uma pessoa (revisão de código do Painel de admin, 01/12/2026).
-- Trocar a senha pelo Auth não derruba quem já está logado: a sessão antiga continua renovando.
-- A função admin-usuarios chama esta depois de redefinir a senha e de bloquear.
-- Só a chave de serviço executa (nunca o navegador): por isso não entra nos avisos do painel.
-- Desfazer: supabase/desfazer/20261201-21-desfazer.sql.

create function public.encerrar_sessoes(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  delete from auth.sessions where user_id = p_user;
$$;
revoke execute on function public.encerrar_sessoes(uuid) from public, anon, authenticated;
grant execute on function public.encerrar_sessoes(uuid) to service_role;
