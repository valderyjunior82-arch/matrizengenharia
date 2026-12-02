-- DESFAZER a migration 21: redefinir senha e bloquear voltam a não derrubar sessões abertas.
-- Rodar pelo apply_migration só se o engenheiro pedir (e tirar a chamada em admin-usuarios antes).
drop function public.encerrar_sessoes(uuid);
