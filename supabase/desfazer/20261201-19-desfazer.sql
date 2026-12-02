-- DESFAZER a migration 19: tira a trava do banco (o valor do contrato volta a ser barrado só pela tela).
-- Rodar pelo apply_migration só se o engenheiro pedir.
drop trigger contrato_nao_abaixo_do_pago on public.contratos_empreiteiros;
drop function public.contrato_nao_abaixo_do_pago();
