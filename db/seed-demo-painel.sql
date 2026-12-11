-- =====================================================================
-- db/seed-demo-painel.sql — OPCIONAL: dados FICTÍCIOS para o painel de
-- indicadores mostrar números na demonstração. Rodar depois do
-- seed-exemplo.sql. Não use em ambiente com dados reais.
--
-- Resultado esperado no painel (produto 1):
--   instalações iniciadas: 6 | concluídas: 2
--   abandono (sem concluida_em) por etapa: etapa 2 = 1, etapa 3 = 2, etapa 5 = 1
--   perguntas: PADRAO 2, FAQ 2, IA 1, ENCAMINHADA 2
--   pergunta mais frequente: "Posso instalar em área de carro?" (3x)
-- =====================================================================

SET NAMES utf8mb4;

INSERT INTO instalacoes
 (id, produto_id, etapa_atual, etapas_confirmadas, iniciada_em, atualizada_em, concluida_em)
VALUES
('a1000000-0000-4000-8000-000000000001', 1, 6,
 '[{"ordem":1,"em":"2026-12-08 09:00:00"},{"ordem":2,"em":"2026-12-08 09:15:00"},{"ordem":3,"em":"2026-12-08 09:40:00"},{"ordem":4,"em":"2026-12-08 10:05:00"},{"ordem":5,"em":"2026-12-08 10:30:00"},{"ordem":6,"em":"2026-12-08 10:45:00"}]',
 '2026-12-08 08:55:00', '2026-12-08 10:45:00', '2026-12-08 10:45:00'),
('a1000000-0000-4000-8000-000000000002', 1, 6,
 '[{"ordem":1,"em":"2026-12-09 14:00:00"},{"ordem":2,"em":"2026-12-09 14:20:00"},{"ordem":3,"em":"2026-12-09 14:50:00"},{"ordem":4,"em":"2026-12-09 15:20:00"},{"ordem":5,"em":"2026-12-09 15:50:00"},{"ordem":6,"em":"2026-12-09 16:05:00"}]',
 '2026-12-09 13:55:00', '2026-12-09 16:05:00', '2026-12-09 16:05:00'),
('a1000000-0000-4000-8000-000000000003', 1, 2,
 '[{"ordem":1,"em":"2026-12-09 08:30:00"}]',
 '2026-12-09 08:20:00', '2026-12-09 08:30:00', NULL),
('a1000000-0000-4000-8000-000000000004', 1, 3,
 '[{"ordem":1,"em":"2026-12-09 10:00:00"},{"ordem":2,"em":"2026-12-09 10:25:00"}]',
 '2026-12-09 09:50:00', '2026-12-09 10:25:00', NULL),
('a1000000-0000-4000-8000-000000000005', 1, 3,
 '[{"ordem":1,"em":"2026-12-09 11:00:00"},{"ordem":2,"em":"2026-12-09 11:30:00"}]',
 '2026-12-09 10:50:00', '2026-12-09 11:30:00', NULL),
('a1000000-0000-4000-8000-000000000006', 1, 5,
 '[{"ordem":1,"em":"2026-12-10 08:00:00"},{"ordem":2,"em":"2026-12-10 08:20:00"},{"ordem":3,"em":"2026-12-10 08:45:00"},{"ordem":4,"em":"2026-12-10 09:10:00"}]',
 '2026-12-10 07:55:00', '2026-12-10 09:10:00', NULL);

INSERT INTO perguntas_assistente
 (produto_id, instalacao_id, faq_id, pergunta, resposta, origem, criada_em)
VALUES
(1, 'a1000000-0000-4000-8000-000000000001', 1, 'Posso instalar em área de carro?',
 'Não. Este modelo é indicado para áreas de pedestres. Para tráfego de veículos, consulte a Ecocaixas sobre um modelo reforçado.',
 'PADRAO', '2026-12-08 09:05:00'),
(1, 'a1000000-0000-4000-8000-000000000003', 1, 'Posso instalar em área de carro?',
 'Não. Este modelo é indicado para áreas de pedestres. Para tráfego de veículos, consulte a Ecocaixas sobre um modelo reforçado.',
 'PADRAO', '2026-12-09 08:25:00'),
(1, 'a1000000-0000-4000-8000-000000000004', 2, 'como sei se esta nivelada',
 'Apoie o nível de bolha sobre a borda da caixa e confira nos dois sentidos, frente-fundo e lateral, antes de conectar os tubos.',
 'FAQ', '2026-12-09 10:15:00'),
(1, 'a1000000-0000-4000-8000-000000000005', 3, 'que diametro de cano eu ligo',
 'A caixa aceita um tubo de entrada com diâmetro entre 50 e 100 mm.',
 'FAQ', '2026-12-09 11:20:00'),
(1, 'a1000000-0000-4000-8000-000000000006', NULL, 'a caixa aguenta a roda do carrinho de mão?',
 'O manual indica o uso em áreas de pedestres e não detalha carrinhos de mão. Em caso de dúvida, consulte a Ecocaixas.',
 'IA', '2026-12-10 08:30:00'),
(1, 'a1000000-0000-4000-8000-000000000006', NULL, 'posso usar cola em vez da borracha de vedação?',
 'Não encontrei essa informação no manual deste produto. Encaminhe a dúvida à equipe técnica da Ecocaixas.',
 'ENCAMINHADA', '2026-12-10 08:50:00'),
(1, NULL, NULL, 'Posso instalar em área de carro?',
 'Não encontrei essa informação com certeza. Encaminhe a dúvida à equipe técnica da Ecocaixas.',
 'ENCAMINHADA', '2026-12-10 09:30:00');
