-- DESFAZER a migration 20: o Engenheiro volta a mudar perfil e situação direto pelo navegador.
-- Rodar pelo apply_migration só se o engenheiro pedir (e o Painel de admin deixa de ser o único caminho).
create or replace function public.proteger_profiles() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then return new; end if;
  if new.role is distinct from old.role or new.ativo is distinct from old.ativo then
    if not public.eh_engenheiro() then
      raise exception 'Só o Engenheiro muda o perfil ou o acesso de alguém.' using errcode = '42501';
    end if;
    if old.id = (select auth.uid()) then
      raise exception 'Ninguém muda o próprio acesso.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.proteger_profiles() from public, anon, authenticated;
