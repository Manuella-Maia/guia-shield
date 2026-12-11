-- =====================================================================
-- db/seed-exemplo.sql — Registros de EXEMPLO do catálogo (dados FICTÍCIOS)
--
-- Todos os valores técnicos (medidas, pesos, normas, textos das etapas)
-- são de exemplo e PRECISAM ser validados com a Ecocaixas.
--
-- Uso (depois do schema.sql):
--   mysql -u ecocaixas_app -p --default-character-set=utf8mb4 ecocaixas < db/seed-exemplo.sql
--
-- O administrador NÃO está aqui: o hash da senha é gerado pelo bcryptjs,
-- então o db/seed.ts cria o usuário a partir de ADMIN_EMAIL e ADMIN_SENHA.
--
-- Imagens: os campos guardam só o NOME do arquivo, que fica em
-- uploads/imagens/ (copiado de db/seed-imagens/ pelo seed.ts).
--
-- Cenários cobertos (para testar as regras):
--   1) caixa-sifonada-40      PUBLICADO, guia completo (6 etapas, 3 críticas,
--                             a etapa 6 sem imagem -> aviso), mapa e FAQ.
--   2) caixa-passagem-40      RASCUNHO, sem etapas, com mapa: demonstra o
--                             administrador montando o guia de um produto novo.
--   3) caixa-passagem-60-...  RASCUNHO, VEICULAR e pesada (peça pesada),
--                             sem mapa ("mapa indisponível").
-- =====================================================================

SET NAMES utf8mb4;

-- ---------------------------- PRODUTOS --------------------------------
INSERT INTO produtos
 (id, slug, nome, categoria, sistema, carga, dn_min, dn_max, entradas_max,
  medida_interna, peso_kg, norma, tempo_estimado_min, motivo_recomendacao,
  imagem, imagem_mapa, pecas, ferramentas, manual_arquivo, manual_texto, status_guia)
VALUES
(1, 'caixa-sifonada-40', 'Caixa Sifonada 40', 'sifonada', 'GORDURA', 'PEDESTRE',
 50, 100, 1, '40x40x40 cm', 60.00, 'NBR 8160 (exemplo)', 90,
 'Retém a gordura da pia da cozinha antes de o esgoto seguir para a rede. Indicada para áreas de pedestres.',
 'caixa-sifonada-40.webp', 'caixa-sifonada-40-mapa.webp',
 '["Caixa sifonada 40x40x40 cm","Sifão","Anel de borracha de vedação","Tampa 40x40 cm"]',
 '["Pá e enxada","Nível de bolha","Trena","Pedaço de madeira para compactar","Mangueira com água"]',
 'manual-caixa-sifonada-40.pdf',
 'MANUAL DE EXEMPLO - CAIXA SIFONADA 40 (texto fictício para testes). 1. Indicação: esta caixa é indicada para áreas de pedestres e não deve receber tráfego de veículos. 2. Tubos: aceita um tubo de entrada com diâmetro entre 50 e 100 mm. 3. Instalação: nivele a base nos dois sentidos antes de conectar os tubos. Encaixe os tubos até o fim nas borrachas de vedação. 4. Teste: antes de aterrar, faça o teste com água e confirme que não há vazamento. 5. Manutenção: limpe a caixa periodicamente para retirar a gordura acumulada.',
 'PUBLICADO'),

(2, 'caixa-passagem-40', 'Caixa de Passagem 40', 'passagem', 'ESGOTO', 'PEDESTRE',
 50, 100, 3, '40x40x40 cm', 45.00, 'NBR 8160 (exemplo)', 60,
 'Reúne e direciona até 3 tubos de esgoto em um único ponto de inspeção.',
 'caixa-passagem-40.webp', 'caixa-passagem-40-mapa.webp',
 '["Caixa de passagem 40x40x40 cm","Tampa 40x40 cm"]',
 '["Pá e enxada","Nível de bolha","Trena"]',
 NULL, NULL, 'RASCUNHO'),

(3, 'caixa-passagem-60-reforcada', 'Caixa de Passagem 60 Reforçada', 'passagem', 'ESGOTO', 'VEICULAR',
 100, 150, 4, '60x60x60 cm', 120.00, NULL, 120,
 'Indicada para pontos sujeitos a tráfego de veículos.',
 'caixa-passagem-60-reforcada.webp', NULL,
 '["Caixa de passagem 60x60x60 cm","Tampa reforçada 60x60 cm"]',
 '["Pá e enxada","Nível de bolha","Trena","Equipamento de içamento"]',
 NULL, NULL, 'RASCUNHO');

-- --------------------------- MAPA DE CONEXÕES -------------------------
-- x e y em % da largura/altura da imagem. {tubo} = DN informado no filtro.
INSERT INTO mapa_pontos (produto_id, numero, x, y, nome, medida, encaixe, dica) VALUES
(1, 1, 18.00, 38.00, 'Tubo de entrada', '{tubo}',
 'Encaixa na borracha de vedação da parede da caixa.', 'Limpe a ponta do tubo antes de encaixar.'),
(1, 2, 50.00, 55.00, 'Sifão', 'Ø 100 mm',
 'Apoia no fundo e separa a gordura da água.', 'Confira se está assentado e sem folga.'),
(1, 3, 82.00, 45.00, 'Tubo de saída', '{tubo}',
 'Encaixa na borracha de vedação da parede oposta.', 'Mantenha o caimento em direção à rede.'),
(1, 4, 50.00, 12.00, 'Tampa', '40x40 cm',
 'Assenta sobre o aro da caixa.', 'Verifique se a tampa fecha sem balançar.'),
(1, 5, 50.00, 88.00, 'Base de apoio', 'Lastro de brita',
 'A caixa apoia diretamente sobre o lastro nivelado.', 'Compacte o lastro antes de posicionar a caixa.'),
(2, 1, 15.00, 35.00, 'Entrada 1', '{tubo}',
 'Encaixa na borracha de vedação.', 'Limpe a ponta do tubo antes de encaixar.'),
(2, 2, 15.00, 65.00, 'Entrada 2', '{tubo}',
 'Encaixa na borracha de vedação.', 'Use a entrada livre mais próxima do tubo.'),
(2, 3, 85.00, 50.00, 'Saída', '{tubo}',
 'Encaixa na borracha de vedação da parede oposta.', 'Mantenha o caimento em direção à rede.'),
(2, 4, 50.00, 12.00, 'Tampa', '40x40 cm',
 'Assenta sobre o aro da caixa.', 'Verifique se a tampa fecha sem balançar.');

-- ------------------------------- ETAPAS -------------------------------
-- Só o produto 1 tem guia. critica = 1 exige o checklist completo.
INSERT INTO etapas (id, produto_id, ordem, titulo, texto, alerta, critica, imagem) VALUES
(1, 1, 1, 'Preparar a vala',
 'Escave a vala com folga de pelo menos 10 cm ao redor da caixa e compacte o fundo. Aplique uma camada de brita como lastro.',
 NULL, 0, 'sifonada-etapa-1.webp'),
(2, 1, 2, 'Nivelar a base',
 'Posicione a caixa sobre o lastro e confira o nível nos dois sentidos antes de continuar.',
 'Peça pesada: use pelo menos duas pessoas para posicionar a caixa.', 1, 'sifonada-etapa-2.webp'),
(3, 1, 3, 'Conectar os tubos de entrada e saída',
 'Encaixe o tubo de entrada e o de saída nas borrachas de vedação, com a ponta limpa, até o fim do encaixe.',
 NULL, 1, 'sifonada-etapa-3.webp'),
(4, 1, 4, 'Vedar e conferir os encaixes',
 'Confira o assentamento do sifão e as borrachas de vedação. Faça o teste com água antes de cobrir.',
 'Não cubra a caixa antes de concluir o teste com água.', 1, 'sifonada-etapa-4.webp'),
(5, 1, 5, 'Aterrar e compactar',
 'Preencha as laterais com material fino, em camadas, e compacte sem bater diretamente na caixa.',
 NULL, 0, 'sifonada-etapa-5.webp'),
(6, 1, 6, 'Instalar a tampa e fazer a verificação final',
 'Assente a tampa, faça a verificação final e oriente o cliente sobre a limpeza periódica.',
 NULL, 0, NULL);

-- ---------------------------- CHECKLIST -------------------------------
INSERT INTO checklist_itens (etapa_id, ordem, texto) VALUES
(1, 1, 'Vala com folga ao redor da caixa'),
(1, 2, 'Fundo compactado e lastro de brita aplicado'),
(2, 1, 'Caixa apoiada de forma estável'),
(2, 2, 'Nível conferido no sentido frente-fundo'),
(2, 3, 'Nível conferido no sentido lateral'),
(3, 1, 'Pontas dos tubos limpas'),
(3, 2, 'Tubos encaixados até o fim'),
(3, 3, 'Caimento do tubo de saída conferido'),
(4, 1, 'Sifão assentado, sem folga'),
(4, 2, 'Borrachas de vedação no lugar'),
(4, 3, 'Teste com água sem vazamento'),
(5, 1, 'Aterro feito em camadas'),
(5, 2, 'Nenhuma pedra grande encostada na caixa'),
(6, 1, 'Tampa assentada e nivelada'),
(6, 2, 'Cliente orientado sobre a limpeza periódica');

-- ------------------------------- FAQ ----------------------------------
INSERT INTO faq (id, produto_id, etapa_ordem, pergunta, palavras_chave, resposta, fonte) VALUES
(1, 1, NULL, 'Posso instalar em área de carro?',
 'carro garagem veicular transito veiculo passar',
 'Não. Este modelo é indicado para áreas de pedestres. Para tráfego de veículos, consulte a Ecocaixas sobre um modelo reforçado.',
 'Manual, seção 1 (exemplo)'),
(2, 1, 2, 'Como saber se a caixa está nivelada?',
 'nivel nivelar nivelada nivelamento prumo bolha',
 'Apoie o nível de bolha sobre a borda da caixa e confira nos dois sentidos, frente-fundo e lateral, antes de conectar os tubos.',
 'Manual, seção 3 (exemplo)'),
(3, 1, 3, 'Qual diâmetro de tubo posso ligar?',
 'diametro tubo cano dn mm grossura bitola',
 'A caixa aceita um tubo de entrada com diâmetro entre 50 e 100 mm.',
 'Manual, seção 2 (exemplo)'),
(4, 1, 4, 'Como fazer o teste com água?',
 'teste agua vazamento vazando conferir',
 'Antes de aterrar, encha a caixa com água e observe os encaixes por alguns minutos. Se houver vazamento, refaça a vedação antes de cobrir.',
 'Manual, seção 4 (exemplo)');
