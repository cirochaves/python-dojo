-- Gerado por tools/validar_conteudo.py — nao edite a mao.
-- Cadastra/atualiza as quests no banco. Pode rodar quantas vezes quiser.

insert into public.quests (slug, module, title, rarity, xp, sort_order)
values
  ('m01-q01-o-primeiro-feitico', 'modulo-01', 'O Primeiro Feitiço', 'comum', 60, 1),
  ('m01-q02-nomes-de-poder', 'modulo-01', 'Nomes de Poder', 'comum', 60, 2),
  ('m01-q03-tipos-de-essencia', 'modulo-01', 'Os Tipos de Essência', 'comum', 70, 3),
  ('m01-q04-palavras-vivas', 'modulo-01', 'Palavras Vivas', 'incomum', 80, 4),
  ('m01-q05-aritmetica-arcana', 'modulo-01', 'A Aritmética Arcana', 'incomum', 80, 5),
  ('m01-q06-a-voz-do-invocador', 'modulo-01', 'A Voz do Invocador', 'incomum', 90, 6),
  ('m01-q07-quando-o-feitico-falha', 'modulo-01', 'Quando o Feitiço Falha', 'raro', 110, 7),
  ('m02-q01-a-arca-do-aventureiro', 'modulo-02', 'A Arca do Aventureiro', 'comum', 70, 1),
  ('m02-q02-forjar-e-descartar', 'modulo-02', 'Forjar e Descartar', 'comum', 80, 2)
on conflict (slug) do update set
  module     = excluded.module,
  title      = excluded.title,
  rarity     = excluded.rarity,
  xp         = excluded.xp,
  sort_order = excluded.sort_order;
