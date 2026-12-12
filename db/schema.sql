-- As 8 tabelas serao definidas na proxima etapa.
-- A estrutura de dados ainda sera ajustada pela equipe.

-- =============================================================================
-- ECOCAIXAS MVP
-- Arquivo: db/schema.sql
-- Descrição: estrutura relacional do banco de dados
-- Compatibilidade: MySQL 8 / InnoDB / utf8mb4
--
-- IMPORTANTE:
-- 1. Execute db/criar-banco.sql antes deste arquivo.
-- 2. Selecione o banco correto antes de executar este script (USE ...).
-- 3. Os campos pecas, ferramentas e etapas_confirmadas armazenam JSON em TEXT
--    para manter compatibilidade com MariaDB.
-- 4. Arquivos de imagem e PDF ficam no servidor; o banco armazena somente
--    seus caminhos.
-- =============================================================================

-- Selecione aqui o banco criado por db/criar-banco.sql:
-- USE nome_do_banco;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- =============================================================================
-- 1. USUARIOS
-- Administradores autorizados a acessar a Central Administrativa.
-- =============================================================================

CREATE TABLE IF NOT EXISTS usuarios (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    nome VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL,
    senha_hash VARCHAR(255) NOT NULL,
    perfil VARCHAR(20) NOT NULL DEFAULT 'admin',
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT pk_usuarios PRIMARY KEY (id),
    CONSTRAINT uq_usuarios_email UNIQUE (email)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;


-- =============================================================================
-- 2. PRODUTOS
-- Entidade central: alimenta o Guia de Escolha e o Guia de Montagem.
-- O slug não deve ser alterado após a criação, pois pode estar associado
-- a QR Codes já impressos.
-- =============================================================================

CREATE TABLE IF NOT EXISTS produtos (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    slug VARCHAR(80) NOT NULL,
    nome VARCHAR(120) NOT NULL,
    categoria VARCHAR(30) NOT NULL,
    sistema ENUM('ESGOTO', 'GORDURA', 'PLUVIAL', 'ELETRICO') NOT NULL,
    carga ENUM('PEDESTRE', 'VEICULAR') NOT NULL,
    dn_min SMALLINT UNSIGNED NOT NULL,
    dn_max SMALLINT UNSIGNED NOT NULL,
    entradas_max TINYINT UNSIGNED NOT NULL,
    medida_interna VARCHAR(40) NOT NULL,
    peso_kg DECIMAL(6,2) NOT NULL,
    norma VARCHAR(80) NULL,
    tempo_estimado_min SMALLINT UNSIGNED NULL,
    motivo_recomendacao VARCHAR(300) NULL,
    imagem VARCHAR(255) NULL,
    imagem_mapa VARCHAR(255) NULL,
    pecas TEXT NULL COMMENT 'Texto contendo JSON',
    ferramentas TEXT NULL COMMENT 'Texto contendo JSON',
    manual_arquivo VARCHAR(255) NULL,
    manual_texto LONGTEXT NULL,
    status_guia ENUM('RASCUNHO', 'PUBLICADO') NOT NULL DEFAULT 'RASCUNHO',
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT pk_produtos PRIMARY KEY (id),
    CONSTRAINT uq_produtos_slug UNIQUE (slug),
    CONSTRAINT chk_produtos_dn CHECK (dn_min <= dn_max),
    CONSTRAINT chk_produtos_peso CHECK (peso_kg > 0),

    INDEX idx_produtos_status_guia (status_guia)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;


-- =============================================================================
-- 3. MAPA_PONTOS
-- Pontos interativos posicionados sobre o mapa de conexões do produto.
-- As coordenadas x e y representam porcentagens entre 0 e 100.
-- =============================================================================

CREATE TABLE IF NOT EXISTS mapa_pontos (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    produto_id INT UNSIGNED NOT NULL,
    numero TINYINT UNSIGNED NOT NULL,
    x DECIMAL(5,2) NOT NULL,
    y DECIMAL(5,2) NOT NULL,
    nome VARCHAR(80) NOT NULL,
    medida VARCHAR(80) NOT NULL,
    encaixe VARCHAR(300) NOT NULL,
    dica VARCHAR(300) NULL,

    CONSTRAINT pk_mapa_pontos PRIMARY KEY (id),
    CONSTRAINT uq_mapa_pontos_produto_numero UNIQUE (produto_id, numero),
    CONSTRAINT chk_mapa_pontos_x CHECK (x >= 0 AND x <= 100),
    CONSTRAINT chk_mapa_pontos_y CHECK (y >= 0 AND y <= 100),

    CONSTRAINT fk_mapa_pontos_produto
        FOREIGN KEY (produto_id)
        REFERENCES produtos (id)
        ON DELETE CASCADE
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;


-- =============================================================================
-- 4. ETAPAS
-- Passos do Guia de Montagem, ordenados dentro de cada produto.
-- Titulo e texto aceitam string vazia durante a edição em rascunho.
-- A validação de preenchimento ocorre na publicação.
-- =============================================================================

CREATE TABLE IF NOT EXISTS etapas (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    produto_id INT UNSIGNED NOT NULL,
    ordem TINYINT UNSIGNED NOT NULL,
    titulo VARCHAR(120) NOT NULL,
    texto TEXT NOT NULL,
    alerta VARCHAR(300) NULL,
    critica TINYINT(1) NOT NULL DEFAULT 0,
    imagem VARCHAR(255) NULL,

    CONSTRAINT pk_etapas PRIMARY KEY (id),
    CONSTRAINT uq_etapas_produto_ordem UNIQUE (produto_id, ordem),

    CONSTRAINT fk_etapas_produto
        FOREIGN KEY (produto_id)
        REFERENCES produtos (id)
        ON DELETE CASCADE
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;


-- =============================================================================
-- 5. CHECKLIST_ITENS
-- Itens de conferência vinculados a cada etapa.
-- =============================================================================

CREATE TABLE IF NOT EXISTS checklist_itens (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    etapa_id INT UNSIGNED NOT NULL,
    ordem TINYINT UNSIGNED NOT NULL,
    texto VARCHAR(200) NOT NULL,

    CONSTRAINT pk_checklist_itens PRIMARY KEY (id),
    CONSTRAINT uq_checklist_itens_etapa_ordem UNIQUE (etapa_id, ordem),

    CONSTRAINT fk_checklist_itens_etapa
        FOREIGN KEY (etapa_id)
        REFERENCES etapas (id)
        ON DELETE CASCADE
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;


-- =============================================================================
-- 6. FAQ
-- Perguntas padrão e respostas fixas do assistente para cada produto.
-- etapa_ordem guarda a ordem da etapa, não uma FK, pois as etapas podem
-- ser recriadas durante a edição do guia.
-- =============================================================================

CREATE TABLE IF NOT EXISTS faq (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    produto_id INT UNSIGNED NOT NULL,
    etapa_ordem TINYINT UNSIGNED NULL,
    pergunta VARCHAR(200) NOT NULL,
    palavras_chave VARCHAR(300) NOT NULL
        COMMENT 'Termos sem acento separados por espaço',
    resposta TEXT NOT NULL,
    fonte VARCHAR(100) NULL,

    CONSTRAINT pk_faq PRIMARY KEY (id),

    INDEX idx_faq_produto_id (produto_id),

    CONSTRAINT fk_faq_produto
        FOREIGN KEY (produto_id)
        REFERENCES produtos (id)
        ON DELETE CASCADE
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;


-- =============================================================================
-- 7. INSTALACOES
-- Registro anônimo do progresso de uma instalação.
-- etapas_confirmadas armazena texto contendo JSON e usa a ordem das etapas,
-- não seus IDs, para preservar o histórico quando o guia é editado.
-- =============================================================================

CREATE TABLE IF NOT EXISTS instalacoes (
    id CHAR(36) NOT NULL COMMENT 'UUID gerado pela aplicação',
    produto_id INT UNSIGNED NOT NULL,
    etapa_atual TINYINT UNSIGNED NOT NULL DEFAULT 1,
    etapas_confirmadas TEXT NOT NULL COMMENT 'Texto contendo JSON',
    iniciada_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizada_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    concluida_em DATETIME NULL,

    CONSTRAINT pk_instalacoes PRIMARY KEY (id),

    INDEX idx_instalacoes_produto_id (produto_id),

    CONSTRAINT fk_instalacoes_produto
        FOREIGN KEY (produto_id)
        REFERENCES produtos (id)
        ON DELETE RESTRICT
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;


-- =============================================================================
-- 8. PERGUNTAS_ASSISTENTE
-- Histórico de perguntas, respostas e camada responsável pela resposta.
-- =============================================================================

CREATE TABLE IF NOT EXISTS perguntas_assistente (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    produto_id INT UNSIGNED NOT NULL,
    instalacao_id CHAR(36) NULL,
    faq_id INT UNSIGNED NULL,
    pergunta VARCHAR(300) NOT NULL,
    resposta TEXT NOT NULL,
    origem ENUM('PADRAO', 'FAQ', 'IA', 'ENCAMINHADA') NOT NULL,
    criada_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT pk_perguntas_assistente PRIMARY KEY (id),

    INDEX idx_perguntas_assistente_produto_id (produto_id),
    INDEX idx_perguntas_assistente_origem (origem),

    CONSTRAINT fk_perguntas_assistente_produto
        FOREIGN KEY (produto_id)
        REFERENCES produtos (id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_perguntas_assistente_instalacao
        FOREIGN KEY (instalacao_id)
        REFERENCES instalacoes (id)
        ON DELETE SET NULL,

    CONSTRAINT fk_perguntas_assistente_faq
        FOREIGN KEY (faq_id)
        REFERENCES faq (id)
        ON DELETE SET NULL
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;


-- =============================================================================
-- FINALIZACAO
-- =============================================================================

SET FOREIGN_KEY_CHECKS = 1;

-- Conferência das tabelas criadas:
-- SHOW TABLES;
--
-- Conferência da estrutura:
-- DESCRIBE produtos;
-- SHOW CREATE TABLE perguntas_assistente;