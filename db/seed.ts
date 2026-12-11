// Carga inicial do banco de DESENVOLVIMENTO. Frente: D / equipe.
// Repetível: rodar de novo não duplica nada.
//  - Produto novo: insere o produto e o guia completo (mapa, etapas, checklist, FAQ).
//  - Produto existente: atualiza só os DADOS TÉCNICOS; o guia nunca é alterado.
//  - Administrador: criado se o e-mail não existir; se existir, a senha é mantida.

import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { env } from '../src/config/env';
import { emTransacao, encerrarPool } from '../src/db/conexao';

// ---------------------------------------------------------------------------
// Tipos dos dados do seed
// ---------------------------------------------------------------------------

interface ChecklistSeed {
  texto: string; // até 200 caracteres
}

interface EtapaSeed {
  titulo: string; // até 120 caracteres
  texto: string;
  alerta?: string; // até 300
  critica?: boolean;
  imagem?: string; // caminho/nome da imagem (formato a definir pela equipe)
  checklist: ChecklistSeed[];
}

interface MapaPontoSeed {
  x: number; // 0 a 100
  y: number; // 0 a 100
  nome: string;
  medida: string;
  encaixe: string;
  dica?: string;
}

interface FaqSeed {
  etapaOrdem?: number; // ordem da etapa (1, 2...), opcional
  pergunta: string; // até 200
  palavrasChave: string; // sem acento, separadas por espaço
  resposta: string;
  fonte?: string;
}

interface ProdutoSeed {
  // Dados técnicos: o seed atualiza sempre
  slug: string; // minúsculas, números e hífen. NUNCA mudar depois de criado
  nome: string;
  categoria: string;
  sistema: 'ESGOTO' | 'GORDURA' | 'PLUVIAL' | 'ELETRICO';
  carga: 'PEDESTRE' | 'VEICULAR';
  dnMin: number;
  dnMax: number;
  entradasMax: number;
  medidaInterna: string;
  pesoKg: number;
  norma?: string;
  // Dados do guia: só usados quando o produto ainda não existe
  tempoEstimadoMin?: number;
  motivoRecomendacao?: string;
  imagem?: string;
  imagemMapa?: string;
  pecas?: unknown; // vira JSON (formato a definir pela equipe)
  ferramentas?: unknown; // vira JSON (formato a definir pela equipe)
  statusGuia: 'RASCUNHO' | 'PUBLICADO';
  mapa: MapaPontoSeed[];
  etapas: EtapaSeed[];
  faq: FaqSeed[];
}

// ---------------------------------------------------------------------------
// DADOS: preencher com os produtos reais (não inventar valores técnicos)
// ---------------------------------------------------------------------------
// Modelo de um item (use valores reais, os abaixo são só o formato):
//
// {
//   slug: 'slug-do-produto', nome: 'Nome', categoria: 'Categoria',
//   sistema: 'ESGOTO', carga: 'PEDESTRE',
//   dnMin: 0, dnMax: 0, entradasMax: 0, medidaInterna: '...', pesoKg: 0,
//   norma: '...', tempoEstimadoMin: 0, motivoRecomendacao: '...',
//   pecas: [...], ferramentas: [...], statusGuia: 'RASCUNHO',
//   mapa: [ { x: 50, y: 50, nome: '...', medida: '...', encaixe: '...' } ],
//   etapas: [ { titulo: '...', texto: '...', checklist: [ { texto: '...' } ] } ],
//   faq: [ { pergunta: '...', palavrasChave: 'palavra1 palavra2', resposta: '...' } ],
// }
const PRODUTOS: ProdutoSeed[] = [];

// ---------------------------------------------------------------------------
// Validação (falha antes de gravar qualquer coisa)
// ---------------------------------------------------------------------------

function validar(produtos: ProdutoSeed[]): string[] {
  const erros: string[] = [];
  const slugs = new Set<string>();

  for (const p of produtos) {
    const id = `produto "${p.slug}"`;
    if (!/^[a-z0-9-]+$/.test(p.slug)) erros.push(`${id}: slug inválido (use minúsculas, números e hífen)`);
    if (slugs.has(p.slug)) erros.push(`${id}: slug repetido`);
    slugs.add(p.slug);
    if (p.slug.length > 80) erros.push(`${id}: slug com mais de 80 caracteres`);
    if (!p.nome) erros.push(`${id}: nome vazio`);
    if (p.dnMin > p.dnMax) erros.push(`${id}: dnMin maior que dnMax`);
    if (!(p.pesoKg > 0)) erros.push(`${id}: pesoKg precisa ser maior que 0`);

    p.mapa.forEach((m, i) => {
      if (m.x < 0 || m.x > 100 || m.y < 0 || m.y > 100) erros.push(`${id}: ponto ${i + 1} do mapa fora de 0 a 100`);
    });
    p.etapas.forEach((e, i) => {
      if (e.titulo.length > 120) erros.push(`${id}: título da etapa ${i + 1} com mais de 120 caracteres`);
      if ((e.alerta ?? '').length > 300) erros.push(`${id}: alerta da etapa ${i + 1} com mais de 300 caracteres`);
      e.checklist.forEach((c, j) => {
        if (c.texto.length > 200) erros.push(`${id}: item ${j + 1} do checklist da etapa ${i + 1} com mais de 200 caracteres`);
      });
    });
    p.faq.forEach((f, i) => {
      if (!/^[a-z0-9 ]+$/.test(f.palavrasChave)) erros.push(`${id}: FAQ ${i + 1} com palavrasChave fora do padrão (sem acento, minúsculas)`);
      if (f.pergunta.length > 200) erros.push(`${id}: pergunta ${i + 1} do FAQ com mais de 200 caracteres`);
      if (f.etapaOrdem !== undefined && (f.etapaOrdem < 1 || f.etapaOrdem > p.etapas.length)) {
        erros.push(`${id}: FAQ ${i + 1} aponta para etapa inexistente`);
      }
    });
  }
  return erros;
}

// ---------------------------------------------------------------------------
// Gravação
// ---------------------------------------------------------------------------

type Valor = string | number | null;

const contagem = {
  produtosCriados: 0,
  produtosAtualizados: 0,
  pontos: 0,
  etapas: 0,
  itensChecklist: 0,
  faq: 0,
  adminCriado: false,
};

async function garantirAdmin(conexao: PoolConnection): Promise<void> {
  const [existe] = await conexao.query<RowDataPacket[]>('SELECT id FROM usuarios WHERE email = ?', [env.ADMIN_EMAIL]);
  if (existe.length > 0) return; // mantém a senha atual
  const hash = await bcrypt.hash(env.ADMIN_SENHA, 10);
  await conexao.query('INSERT INTO usuarios (nome, email, senha_hash, perfil) VALUES (?, ?, ?, ?)', [
    'Administrador',
    env.ADMIN_EMAIL,
    hash,
    'admin',
  ]);
  contagem.adminCriado = true;
}

async function atualizarTecnicos(conexao: PoolConnection, id: number, p: ProdutoSeed): Promise<void> {
  const valores: Valor[] = [
    p.nome, p.categoria, p.sistema, p.carga, p.dnMin, p.dnMax,
    p.entradasMax, p.medidaInterna, p.pesoKg, p.norma ?? null, id,
  ];
  await conexao.query(
    `UPDATE produtos SET nome = ?, categoria = ?, sistema = ?, carga = ?, dn_min = ?, dn_max = ?,
       entradas_max = ?, medida_interna = ?, peso_kg = ?, norma = ? WHERE id = ?`,
    valores,
  );
  contagem.produtosAtualizados++;
}

async function criarProdutoComGuia(conexao: PoolConnection, p: ProdutoSeed): Promise<void> {
  const valores: Valor[] = [
    p.slug, p.nome, p.categoria, p.sistema, p.carga, p.dnMin, p.dnMax, p.entradasMax,
    p.medidaInterna, p.pesoKg, p.norma ?? null, p.tempoEstimadoMin ?? null,
    p.motivoRecomendacao ?? null, p.imagem ?? null, p.imagemMapa ?? null,
    p.pecas === undefined ? null : JSON.stringify(p.pecas),
    p.ferramentas === undefined ? null : JSON.stringify(p.ferramentas),
    p.statusGuia,
  ];
  const [res] = await conexao.query<ResultSetHeader>(
    `INSERT INTO produtos (slug, nome, categoria, sistema, carga, dn_min, dn_max, entradas_max,
       medida_interna, peso_kg, norma, tempo_estimado_min, motivo_recomendacao, imagem, imagem_mapa,
       pecas, ferramentas, status_guia)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    valores,
  );
  const produtoId = res.insertId;
  contagem.produtosCriados++;

  for (const [i, m] of p.mapa.entries()) {
    await conexao.query(
      `INSERT INTO mapa_pontos (produto_id, numero, x, y, nome, medida, encaixe, dica)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [produtoId, i + 1, m.x, m.y, m.nome, m.medida, m.encaixe, m.dica ?? null],
    );
    contagem.pontos++;
  }

  for (const [i, e] of p.etapas.entries()) {
    const [resEtapa] = await conexao.query<ResultSetHeader>(
      `INSERT INTO etapas (produto_id, ordem, titulo, texto, alerta, critica, imagem)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [produtoId, i + 1, e.titulo, e.texto, e.alerta ?? null, e.critica ? 1 : 0, e.imagem ?? null],
    );
    contagem.etapas++;
    for (const [j, c] of e.checklist.entries()) {
      await conexao.query('INSERT INTO checklist_itens (etapa_id, ordem, texto) VALUES (?, ?, ?)', [
        resEtapa.insertId,
        j + 1,
        c.texto,
      ]);
      contagem.itensChecklist++;
    }
  }

  for (const f of p.faq) {
    await conexao.query(
      `INSERT INTO faq (produto_id, etapa_ordem, pergunta, palavras_chave, resposta, fonte)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [produtoId, f.etapaOrdem ?? null, f.pergunta, f.palavrasChave, f.resposta, f.fonte ?? null],
    );
    contagem.faq++;
  }
}

async function gravarProduto(conexao: PoolConnection, p: ProdutoSeed): Promise<void> {
  const [existe] = await conexao.query<RowDataPacket[]>('SELECT id FROM produtos WHERE slug = ?', [p.slug]);
  if (existe.length > 0) {
    await atualizarTecnicos(conexao, existe[0].id as number, p);
  } else {
    await criarProdutoComGuia(conexao, p);
  }
}

// Copia db/seed-imagens/ para uploads/imagens/ sem sobrescrever o que já existe
function copiarImagens(): number {
  const origem = path.resolve(process.cwd(), 'db', 'seed-imagens');
  const destino = path.resolve(process.cwd(), env.UPLOAD_DIR, 'imagens');
  if (!fs.existsSync(origem)) return 0;
  fs.mkdirSync(destino, { recursive: true });

  let copiadas = 0;
  for (const nome of fs.readdirSync(origem)) {
    if (nome === '.gitkeep') continue;
    const alvo = path.join(destino, nome);
    if (fs.existsSync(alvo)) continue;
    fs.copyFileSync(path.join(origem, nome), alvo);
    copiadas++;
  }
  return copiadas;
}

async function principal(): Promise<void> {
  if (env.NODE_ENV === 'production') {
    console.error('O seed é só para desenvolvimento e se recusa a rodar com NODE_ENV=production.');
    process.exitCode = 1;
    return;
  }

  const erros = validar(PRODUTOS);
  if (erros.length > 0) {
    console.error('Dados do seed inválidos. Nada foi gravado:');
    for (const e of erros) console.error(`  - ${e}`);
    process.exitCode = 1;
    return;
  }

  console.log(`Banco: ${env.DB_NAME} em ${env.DB_HOST}:${env.DB_PORT}`);

  await emTransacao(async (conexao) => {
    await garantirAdmin(conexao);
    for (const p of PRODUTOS) await gravarProduto(conexao, p);
  });

  const imagens = copiarImagens();

  console.log('Seed concluído:');
  console.log(`  administrador: ${env.ADMIN_EMAIL} (${contagem.adminCriado ? 'criado' : 'já existia, senha mantida'})`);
  console.log(`  produtos: ${contagem.produtosCriados} criados, ${contagem.produtosAtualizados} com dados técnicos atualizados`);
  console.log(`  pontos do mapa: ${contagem.pontos} | etapas: ${contagem.etapas} | itens de checklist: ${contagem.itensChecklist} | FAQ: ${contagem.faq}`);
  console.log(`  imagens copiadas para uploads/imagens: ${imagens}`);
  if (PRODUTOS.length === 0) console.log('  (a lista PRODUTOS está vazia: só o administrador foi criado)');
}

principal()
  .catch((erro) => {
    console.error('Falha no seed:', erro);
    process.exitCode = 1;
  })
  .finally(() => encerrarPool());
