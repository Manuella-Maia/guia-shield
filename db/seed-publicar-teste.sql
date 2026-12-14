USE ecocaixas_test;

UPDATE produtos
SET status_guia = 'PUBLICADO'
WHERE slug IN (
    'caixa-40',
    'caixa-31',
    'caixa-90',
    'caixa-124',
    'caixa-216'
);