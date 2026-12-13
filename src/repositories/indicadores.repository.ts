// Consultas de LEITURA para o painel da Central (indicadores agregados). Frente: C.
// SOMENTE SELECT: nada aqui grava no banco.
// Devolve só números e textos do próprio sistema (nomes de produto, títulos de etapa e
// perguntas do FAQ). O texto digitado pelo usuário no assistente NUNCA é lido por aqui.
import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../db/conexao';
import type { OrigemResposta } from '../models/instalacao.model';

export interface ContagensGerais {
  produtos: number;
  guiasPublicados: number;
  instalacoesIniciadas: number;
  instalacoesConcluidas: number;
  perguntas: number;
  perguntasSemEncaminhamento: number;
}

export interface LinhaPorProduto {
  produtoId: number;
  slug: string;
  nome: string;
  iniciadas: number;
  concluidas: number;
}

export interface LinhaParada {
  produtoId: number;
  slug: string;
  nome: string;
  etapa: number;
  titulo: string | null; // null quando a etapa não existe (todas confirmadas, falta concluir)
  quantidade: number;
}

export interface LinhaOrigem {
  origem: OrigemResposta;
  quantidade: number;
}

export interface LinhaDuvida {
  faqId: number;
  pergunta: string; // texto do FAQ, e não o que o usuário digitou
  produtoSlug: string;
  produtoNome: string;
  quantidade: number;
}

export interface LinhaTempo {
  produtoId: number;
  slug: string;
  nome: string;
  concluidas: number;
  mediaMin: number; // sem arredondar: o serviço arredonda
  estimadoMin: number | null;
}

// COUNT chega como número, mas SUM e AVG chegam como texto (DECIMAL): por isso o Number() em tudo
interface LinhaContagens extends RowDataPacket {
  produtos: number | string;
  guias_publicados: number | string;
  iniciadas: number | string;
  concluidas: number | string;
  perguntas: number | string;
  sem_encaminhamento: number | string;
}

interface LinhaProdutoBruta extends RowDataPacket {
  produto_id: number;
  slug: string;
  nome: string;
  iniciadas: number | string;
  concluidas: number | string;
}

interface LinhaParadaBruta extends RowDataPacket {
  produto_id: number;
  slug: string;
  nome: string;
  etapa: number;
  titulo: string | null;
  quantidade: number | string;
}

interface LinhaOrigemBruta extends RowDataPacket {
  origem: OrigemResposta;
  quantidade: number | string;
}

interface LinhaDuvidaBruta extends RowDataPacket {
  faq_id: number;
  pergunta: string;
  produto_slug: string;
  produto_nome: string;
  quantidade: number | string;
}

interface LinhaTempoBruta extends RowDataPacket {
  produto_id: number;
  slug: string;
  nome: string;
  concluidas: number | string;
  media_min: number | string;
  estimado: number | null;
}

export async function contarGeral(): Promise<ContagensGerais> {
  const [linhas] = await pool.query<LinhaContagens[]>(
    `SELECT
       (SELECT COUNT(*) FROM produtos) AS produtos,
       (SELECT COUNT(*) FROM produtos WHERE status_guia = 'PUBLICADO') AS guias_publicados,
       (SELECT COUNT(*) FROM instalacoes) AS iniciadas,
       (SELECT COUNT(*) FROM instalacoes WHERE concluida_em IS NOT NULL) AS concluidas,
       (SELECT COUNT(*) FROM perguntas_assistente) AS perguntas,
       (SELECT COUNT(*) FROM perguntas_assistente WHERE origem <> 'ENCAMINHADA') AS sem_encaminhamento`,
  );
  const l = linhas[0];
  return {
    produtos: Number(l.produtos),
    guiasPublicados: Number(l.guias_publicados),
    instalacoesIniciadas: Number(l.iniciadas),
    instalacoesConcluidas: Number(l.concluidas),
    perguntas: Number(l.perguntas),
    perguntasSemEncaminhamento: Number(l.sem_encaminhamento),
  };
}

// Todos os produtos, mesmo os sem nenhuma instalação (aparecem com zeros)
export async function contarPorProduto(): Promise<LinhaPorProduto[]> {
  const [linhas] = await pool.query<LinhaProdutoBruta[]>(
    `SELECT p.id AS produto_id, p.slug, p.nome,
            COUNT(i.id) AS iniciadas,
            COALESCE(SUM(i.concluida_em IS NOT NULL), 0) AS concluidas
       FROM produtos p
       LEFT JOIN instalacoes i ON i.produto_id = p.id
      GROUP BY p.id, p.slug, p.nome
      ORDER BY iniciadas DESC, p.nome`,
  );
  return linhas.map((l) => ({
    produtoId: l.produto_id,
    slug: l.slug,
    nome: l.nome,
    iniciadas: Number(l.iniciadas),
    concluidas: Number(l.concluidas),
  }));
}

// Instalações NÃO concluídas, agrupadas pela etapa em que estão (a próxima a confirmar)
export async function listarParadasPorEtapa(): Promise<LinhaParada[]> {
  const [linhas] = await pool.query<LinhaParadaBruta[]>(
    `SELECT p.id AS produto_id, p.slug, p.nome, i.etapa_atual AS etapa, e.titulo,
            COUNT(*) AS quantidade
       FROM instalacoes i
       INNER JOIN produtos p ON p.id = i.produto_id
       LEFT JOIN etapas e ON e.produto_id = i.produto_id AND e.ordem = i.etapa_atual
      WHERE i.concluida_em IS NULL
      GROUP BY p.id, p.slug, p.nome, i.etapa_atual, e.titulo
      ORDER BY quantidade DESC, p.nome, i.etapa_atual`,
  );
  return linhas.map((l) => ({
    produtoId: l.produto_id,
    slug: l.slug,
    nome: l.nome,
    etapa: l.etapa,
    titulo: l.titulo ?? null,
    quantidade: Number(l.quantidade),
  }));
}

export async function contarPerguntasPorOrigem(): Promise<LinhaOrigem[]> {
  const [linhas] = await pool.query<LinhaOrigemBruta[]>(
    'SELECT origem, COUNT(*) AS quantidade FROM perguntas_assistente GROUP BY origem',
  );
  return linhas.map((l) => ({ origem: l.origem, quantidade: Number(l.quantidade) }));
}

// Usa o texto do FAQ (f.pergunta), nunca o texto digitado (q.pergunta).
// Só entram perguntas ligadas a um item do FAQ; as encaminhadas ficam de fora de propósito.
export async function listarDuvidasFrequentes(limite = 5): Promise<LinhaDuvida[]> {
  const limiteSeguro = Math.min(Math.max(Math.trunc(limite) || 5, 1), 20);
  const [linhas] = await pool.query<LinhaDuvidaBruta[]>(
    `SELECT f.id AS faq_id, f.pergunta, p.slug AS produto_slug, p.nome AS produto_nome,
            COUNT(*) AS quantidade
       FROM perguntas_assistente q
       INNER JOIN faq f ON f.id = q.faq_id
       INNER JOIN produtos p ON p.id = f.produto_id
      WHERE q.origem <> 'ENCAMINHADA'
      GROUP BY f.id, f.pergunta, p.slug, p.nome
      ORDER BY quantidade DESC, f.pergunta
      LIMIT ?`,
    [limiteSeguro],
  );
  return linhas.map((l) => ({
    faqId: l.faq_id,
    pergunta: l.pergunta,
    produtoSlug: l.produto_slug,
    produtoNome: l.produto_nome,
    quantidade: Number(l.quantidade),
  }));
}

// Só produtos com pelo menos uma instalação concluída. Ignora datas incoerentes (fim antes do início).
export async function calcularTempoMedio(): Promise<LinhaTempo[]> {
  const [linhas] = await pool.query<LinhaTempoBruta[]>(
    `SELECT p.id AS produto_id, p.slug, p.nome, p.tempo_estimado_min AS estimado,
            COUNT(*) AS concluidas,
            AVG(TIMESTAMPDIFF(SECOND, i.iniciada_em, i.concluida_em)) / 60 AS media_min
       FROM instalacoes i
       INNER JOIN produtos p ON p.id = i.produto_id
      WHERE i.concluida_em IS NOT NULL AND i.concluida_em >= i.iniciada_em
      GROUP BY p.id, p.slug, p.nome, p.tempo_estimado_min
      ORDER BY p.nome`,
  );
  return linhas.map((l) => ({
    produtoId: l.produto_id,
    slug: l.slug,
    nome: l.nome,
    concluidas: Number(l.concluidas),
    mediaMin: Number(l.media_min),
    estimadoMin: l.estimado,
  }));
}