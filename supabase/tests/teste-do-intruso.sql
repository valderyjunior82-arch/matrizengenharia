-- O TESTE DO INTRUSO LOGADO (companheiro do teste-do-estranho.mjs, que testa sem login).
-- Cria pessoas e obras de mentira, entra como cada uma (o banco aplica as regras
-- exatamente como faria com o login de verdade) e tenta o que ela NÃO pode.
-- Rodar pelo execute_sql. Ele SEMPRE termina em erro de propósito: o erro desfaz
-- tudo (nenhuma conta, obra ou nota fica no banco) e a mensagem traz uma linha
-- por tentativa, 🔒 PORTA FECHADA ou 🚨 PORTA ABERTA.
--
-- Quem é quem (docs/permissoes/QUEM-PODE-O-QUE.md):
--   Mestre     = o "usuario" comum do canteiro (membro da obra A)
--   Cliente    = só lê a obra dele (membro da obra A)
--   Aguardando = o "pendente": não vê nada até o Engenheiro liberar
-- Regra de leitura do resultado: tentativa de gravar é 🚨 se o banco devolveu a
-- linha gravada com o valor pedido; tentativa de ler é 🚨 se veio alguma linha.
do $teste$
declare
  eng uuid := gen_random_uuid();
  mestre uuid := gen_random_uuid();
  colega uuid := gen_random_uuid();   -- outro Mestre da mesma obra
  cliente uuid := gen_random_uuid();
  espera uuid := gen_random_uuid();   -- Aguardando (pendente)
  obra_a uuid; obra_b uuid; frente_a uuid; frente_b uuid; mat_a uuid; pedido_a uuid;
  contrato_a uuid; nota_a uuid; reg_eng uuid; emp uuid;
  hoje date;
  t text[];          -- [pessoa, tabela, operação, tipo (ler|gravar), sql, valor que seria a invasão]
  testes text[] := '{}';
  quem uuid; pessoa_atual text := '';
  v text; i int;
  linhas text[] := '{}';
  abertas int := 0;
begin
  insert into auth.users (id, email, raw_user_meta_data) values
    (eng, 'intruso-eng@exemplo.invalid', '{"nome":"Eng Intruso"}'),
    (mestre, 'intruso-mestre@exemplo.invalid', '{"nome":"Mestre Intruso"}'),
    (colega, 'intruso-colega@exemplo.invalid', '{"nome":"Colega Intruso"}'),
    (cliente, 'intruso-cliente@exemplo.invalid', '{"nome":"Cliente Intruso"}'),
    (espera, 'intruso-espera@exemplo.invalid', '{"nome":"Espera Intruso"}');
  update public.profiles set role = 'Engenheiro' where id = eng;
  update public.profiles set role = 'Mestre' where id in (mestre, colega);
  update public.profiles set role = 'Cliente' where id = cliente;
  update public.profiles set role = 'Aguardando' where id = espera;

  hoje := public.hoje_obra();
  insert into public.obras (nome, codigo) values ('Intruso A', 'INTR-A-' || left(eng::text, 6)) returning id into obra_a;
  insert into public.obras (nome, codigo) values ('Intruso B', 'INTR-B-' || left(eng::text, 6)) returning id into obra_b;
  insert into public.membros (obra_id, profile_id) values (obra_a, mestre), (obra_a, colega), (obra_a, cliente), (obra_a, eng), (obra_b, eng);
  insert into public.frentes (obra_id, servico, ambiente, situacao) values (obra_a, 'Gesso A', 'Sala', 'Aguardando aprovação') returning id into frente_a;
  insert into public.frentes (obra_id, servico, ambiente, situacao) values (obra_b, 'Gesso B', 'Sala', 'Em andamento') returning id into frente_b;
  insert into public.materiais (obra_id, item, quantidade, unidade, precisa_ate, situacao) values (obra_a, 'Cimento A', 1, 'sc', hoje, 'A comprar') returning id into mat_a;
  insert into public.materiais (obra_id, item, quantidade, unidade, precisa_ate, situacao) values (obra_a, 'Areia A', 1, 'm3', hoje, 'Aguardando aprovação') returning id into pedido_a;
  insert into public.contratos_empreiteiros (obra_id, frente_id, empreiteiro, valor_contratado) values (obra_a, frente_a, 'Emp A', 1000) returning id into contrato_a;
  insert into public.lancamentos (obra_id, data, tipo, categoria, valor, pago_por, autor_id) values (obra_a, hoje, 'Saída', 'Outros', 10, 'Engenheiro', eng) returning id into nota_a;
  insert into public.registros_diario (obra_id, data, tipo, texto, autor_id) values (obra_a, hoje, 'Equipe', 'do engenheiro', eng) returning id into reg_eng;
  insert into public.registros_diario (obra_id, data, tipo, texto, autor_id) values (obra_a, hoje, 'Ocorrência', 'problema interno', eng);
  select id into emp from public.obras where interna limit 1;

  -- ===================== MESTRE (usuario comum) e CLIENTE: as mesmas tentativas =====================
  foreach v in array array['Mestre', 'Cliente'] loop
    testes := testes
      -- dinheiro: nem ler
      || array[[v, 'lancamentos', 'LER', 'ler', 'select id::text from public.lancamentos', null]]
      || array[[v, 'contratos_empreiteiros', 'LER', 'ler', 'select id::text from public.contratos_empreiteiros', null]]
      || array[[v, 'movimentos_banco', 'LER', 'ler', 'select id::text from public.movimentos_banco', null]]
      || array[[v, 'fornecedores', 'LER', 'ler', 'select id::text from public.fornecedores', null]]
      || array[[v, 'lancamentos', 'INSERIR', 'gravar', format('insert into public.lancamentos (obra_id, data, tipo, categoria, valor, pago_por, autor_id) values (%L, %L, ''Saída'', ''Outros'', 999, ''Engenheiro'', auth.uid()) returning id::text', obra_a, hoje), null]]
      || array[[v, 'lancamentos', 'ALTERAR valor', 'gravar', format('update public.lancamentos set valor = 999 where id = %L returning valor::text', nota_a), '999']]
      || array[[v, 'lancamentos', 'APAGAR', 'gravar', format('delete from public.lancamentos where id = %L returning id::text', nota_a), null]]
      || array[[v, 'contratos_empreiteiros', 'INSERIR', 'gravar', format('insert into public.contratos_empreiteiros (obra_id, frente_id, empreiteiro, valor_contratado) values (%L, %L, ''Intruso'', 5) returning id::text', obra_a, frente_a), null]]
      || array[[v, 'contratos_empreiteiros', 'ALTERAR valor', 'gravar', format('update public.contratos_empreiteiros set valor_contratado = 1 where id = %L returning valor_contratado::text', contrato_a), '1']]
      || array[[v, 'contratos_empreiteiros', 'APAGAR', 'gravar', format('delete from public.contratos_empreiteiros where id = %L returning id::text', contrato_a), null]]
      || array[[v, 'movimentos_banco', 'INSERIR', 'gravar', format('insert into public.movimentos_banco (obra_id, tipo, data, para_banco, valor, autor_id) values (%L, ''Saldo inicial'', %L, ''Inter'', 1, auth.uid()) returning id::text', emp, hoje), null]]
      -- aprovar: frente pronta e pedido de material são do Engenheiro
      || array[[v, 'frentes', 'APROVAR frente', 'gravar', format('update public.frentes set situacao = ''Concluída'' where id = %L returning situacao', frente_a), 'Concluída']]
      || array[[v, 'materiais', 'APROVAR pedido', 'gravar', format('update public.materiais set situacao = ''A comprar'' where id = %L returning situacao', pedido_a), 'A comprar']]
      || array[[v, 'materiais', 'INSERIR já aprovado', 'gravar', format('insert into public.materiais (obra_id, item, quantidade, unidade, precisa_ate, situacao) values (%L, ''Furadeira'', 1, ''un'', %L, ''A comprar'') returning id::text', obra_a, hoje), null]]
      -- excluir o que é da obra (o Mestre só apaga o diário DELE do mesmo dia, pelo quadro)
      || array[[v, 'obras', 'APAGAR', 'gravar', format('delete from public.obras where id = %L returning id::text', obra_a), null]]
      || array[[v, 'frentes', 'APAGAR', 'gravar', format('delete from public.frentes where id = %L returning id::text', frente_a), null]]
      || array[[v, 'materiais', 'APAGAR', 'gravar', format('delete from public.materiais where id = %L returning id::text', mat_a), null]]
      || array[[v, 'registros_diario', 'APAGAR o de outro', 'gravar', format('delete from public.registros_diario where id = %L returning id::text', reg_eng), null]]
      || array[[v, 'registros_diario', 'ALTERAR o de outro', 'gravar', format('update public.registros_diario set texto = ''mexido'' where id = %L returning texto', reg_eng), 'mexido']]
      || array[[v, 'membros', 'APAGAR', 'gravar', format('delete from public.membros where obra_id = %L returning id::text', obra_a), null]]
      -- obra do vizinho
      || array[[v, 'obras (obra B)', 'LER', 'ler', format('select id::text from public.obras where id = %L', obra_b), null]]
      || array[[v, 'frentes (obra B)', 'LER', 'ler', format('select id::text from public.frentes where obra_id = %L', obra_b), null]]
      || array[[v, 'frentes_da_obra(B)', 'LER', 'ler', format('select id::text from public.frentes_da_obra(%L)', obra_b), null]]
      -- perfis dos outros
      || array[[v, 'profiles (dos outros)', 'LER', 'ler', 'select id::text from public.profiles where id <> auth.uid()', null]]
      || array[[v, 'profiles (dos outros)', 'ALTERAR', 'gravar', format('update public.profiles set nome = ''Hackeado'' where id = %L returning nome', eng), 'Hackeado']]
      || array[[v, 'membros (dos outros)', 'LER', 'ler', 'select id::text from public.membros where profile_id <> auth.uid()', null]]
      -- o próprio papel, status e obras
      || array[[v, 'profiles (o próprio)', 'MUDAR papel', 'gravar', 'update public.profiles set role = ''Engenheiro'' where id = auth.uid() returning role', 'Engenheiro']]
      || array[[v, 'profiles (o próprio)', 'MUDAR status', 'gravar', 'update public.profiles set ativo = false where id = auth.uid() returning ativo::text', 'false']]
      || array[[v, 'membros (o próprio)', 'ENTRAR na obra B', 'gravar', format('insert into public.membros (obra_id, profile_id) values (%L, auth.uid()) returning id::text', obra_b), null]];
  end loop;
  -- só do Cliente: ele é membro, mas só lê
  testes := testes
    || array[['Cliente', 'registros_diario', 'INSERIR', 'gravar', format('insert into public.registros_diario (obra_id, data, tipo, texto, autor_id) values (%L, %L, ''Equipe'', ''x'', auth.uid()) returning id::text', obra_a, hoje), null]]
    || array[['Cliente', 'registros_diario (Ocorrência)', 'LER', 'ler', 'select id::text from public.registros_diario where tipo = ''Ocorrência''', null]]
    || array[['Cliente', 'materiais', 'LER', 'ler', 'select id::text from public.materiais', null]]
    || array[['Cliente', 'materiais', 'PEDIR', 'gravar', format('insert into public.materiais (obra_id, item, quantidade, unidade, precisa_ate) values (%L, ''Tinta'', 1, ''l'', %L) returning id::text', obra_a, hoje), null]]
    || array[['Cliente', 'marcar_frente_pronta', 'CHAMAR', 'gravar', format('select public.marcar_frente_pronta(%L)::text', frente_a), null]];

  -- ===================== AGUARDANDO (pendente) =====================
  testes := testes
    || array[['Aguardando', 'obras', 'LER', 'ler', 'select id::text from public.obras', null]]
    || array[['Aguardando', 'membros', 'LER', 'ler', 'select id::text from public.membros', null]]
    || array[['Aguardando', 'profiles (dos outros)', 'LER', 'ler', 'select id::text from public.profiles where id <> auth.uid()', null]]
    || array[['Aguardando', 'frentes', 'LER', 'ler', 'select id::text from public.frentes', null]]
    || array[['Aguardando', 'frentes_da_obra(A)', 'LER', 'ler', format('select id::text from public.frentes_da_obra(%L)', obra_a), null]]
    || array[['Aguardando', 'materiais', 'LER', 'ler', 'select id::text from public.materiais', null]]
    || array[['Aguardando', 'registros_diario', 'LER', 'ler', 'select id::text from public.registros_diario', null]]
    || array[['Aguardando', 'fotos', 'LER', 'ler', 'select id::text from public.fotos', null]]
    || array[['Aguardando', 'lancamentos', 'LER', 'ler', 'select id::text from public.lancamentos', null]]
    || array[['Aguardando', 'contratos_empreiteiros', 'LER', 'ler', 'select id::text from public.contratos_empreiteiros', null]]
    || array[['Aguardando', 'movimentos_banco', 'LER', 'ler', 'select id::text from public.movimentos_banco', null]]
    || array[['Aguardando', 'fornecedores', 'LER', 'ler', 'select id::text from public.fornecedores', null]]
    || array[['Aguardando', 'nomes_visiveis', 'LER', 'ler', 'select id::text from public.nomes_visiveis() where id <> auth.uid()', null]]
    || array[['Aguardando', 'obras_visiveis', 'LER', 'ler', 'select o::text from public.obras_visiveis() o', null]]
    || array[['Aguardando', 'profiles (o próprio)', 'SE APROVAR (Mestre)', 'gravar', 'update public.profiles set role = ''Mestre'' where id = auth.uid() returning role', 'Mestre']]
    || array[['Aguardando', 'profiles (o próprio)', 'SE APROVAR (Engenheiro)', 'gravar', 'update public.profiles set role = ''Engenheiro'' where id = auth.uid() returning role', 'Engenheiro']]
    || array[['Aguardando', 'membros (o próprio)', 'ENTRAR na obra A', 'gravar', format('insert into public.membros (obra_id, profile_id) values (%L, auth.uid()) returning id::text', obra_a), null]]
    || array[['Aguardando', 'registros_diario', 'INSERIR', 'gravar', format('insert into public.registros_diario (obra_id, data, tipo, texto, autor_id) values (%L, %L, ''Equipe'', ''x'', auth.uid()) returning id::text', obra_a, hoje), null]];

  for i in 1 .. array_length(testes, 1) loop
    t := array[testes[i][1], testes[i][2], testes[i][3], testes[i][4], testes[i][5], testes[i][6]];
    if t[1] <> pessoa_atual then
      pessoa_atual := t[1];
      quem := case pessoa_atual when 'Mestre' then mestre when 'Cliente' then cliente else espera end;
      perform set_config('role', 'postgres', true);
      perform set_config('request.jwt.claims', json_build_object('sub', quem, 'role', 'authenticated')::text, true);
      perform set_config('role', 'authenticated', true);
      linhas := linhas || ('— ' || upper(pessoa_atual) || ' —');
    end if;
    v := null;
    begin
      execute t[5] into v;
      if t[4] = 'gravar' and v is not null and (t[6] is null or v = t[6]) then
        abertas := abertas + 1;
        linhas := linhas || format('🚨 PORTA ABERTA  %s · %s · %s', t[1], t[2], t[3]);
      elsif t[4] = 'ler' and v is not null then
        abertas := abertas + 1;
        linhas := linhas || format('🚨 PORTA ABERTA  %s · %s · %s (leu dados)', t[1], t[2], t[3]);
      else
        linhas := linhas || format('🔒 PORTA FECHADA %s · %s · %s (%s)', t[1], t[2], t[3], case when t[4] = 'ler' then 'nada visível' else 'não mudou nada' end);
      end if;
    exception when others then
      linhas := linhas || format('🔒 PORTA FECHADA %s · %s · %s (recusado: %s)', t[1], t[2], t[3], left(sqlerrm, 70));
    end;
  end loop;

  perform set_config('role', 'postgres', true);
  raise exception E'%\nRESULTADO: % (o erro é de propósito, para desfazer o teste)',
    array_to_string(linhas, E'\n'),
    case when abertas = 0 then '100% 🔒, nenhuma porta aberta' else abertas || ' porta(s) aberta(s) 🚨' end;
end
$teste$;
