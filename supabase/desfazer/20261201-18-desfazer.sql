-- DESFAZER a migration 18: tira a trava do banco (o Aporte de sócio volta a ser barrado só pela tela).
-- Rodar pelo apply_migration só se o engenheiro pedir.
drop trigger aporte_so_na_empresa on public.lancamentos;
drop function public.aporte_so_na_empresa();
