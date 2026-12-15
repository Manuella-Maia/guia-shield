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
// DADOS: catálogo Ecocaixas
// Do catálogo: nome, peso e medidas das caixas, volume e capacidade das caixas de gordura.
// ESTIMADO (conferir com a Ecocaixas antes de publicar): carga, DN, número de entradas,
// norma, tempo, medida interna das caixas de gordura, peças, ferramentas, pontos do mapa
// (x/y), etapas, checklist, FAQ e os dados dos acessórios sem informação no catálogo.
// ---------------------------------------------------------------------------

const FERRAMENTAS = ['Pá e enxada', 'Nível de bolha', 'Trena', 'Soquete para compactar'];
const ferramentasPara = (pesoKg: number): string[] =>
  pesoKg >= 80 ? [...FERRAMENTAS, 'Equipamento de içamento'] : FERRAMENTAS;

type Guia = Pick<ProdutoSeed, 'mapa' | 'etapas' | 'faq'>;

// Guia de montagem dos 5 produtos escolhidos
function guia(slug: string, tipo: 'passagem' | 'gordura', pesoKg: number, dn: string): Guia {
  const gordura = tipo === 'gordura';
  const tampa = gordura ? 'Assenta sobre a borda da caixa e permite a limpeza.' : 'Tampa com grelha assentada sobre o caixilho.';
  const alertaPeso = pesoKg >= 150
    ? 'Peça muito pesada: use equipamento de içamento.'
    : 'Peça pesada: posicione com pelo menos duas pessoas.';

  return {
    // ESTIMADO: ajustar x/y sobre a imagem real do mapa
    mapa: [
      { x: 15, y: 35, nome: 'Tubo de entrada', medida: dn, encaixe: 'Encaixa na abertura lateral da caixa, com vedação.', dica: 'Limpe a ponta do tubo antes de encaixar.' },
      { x: 85, y: gordura ? 45 : 50, nome: 'Tubo de saída', medida: dn, encaixe: 'Encaixa na abertura oposta à entrada, com vedação.', dica: 'Mantenha o caimento em direção à rede.' },
      { x: 50, y: 12, nome: 'Tampa', medida: 'Conforme o modelo', encaixe: tampa, dica: 'Verifique se fecha sem balançar.' },
      gordura
        ? { x: 62, y: 55, nome: 'Saída sifonada', medida: dn, encaixe: 'Conexão com a boca submersa, que retém a gordura.', dica: 'Confira se está firme e sem folga.' }
        : { x: 50, y: 65, nome: 'Fundo inclinado', medida: 'Caimento para o centro', encaixe: 'Fica na base e direciona o fluxo para a saída.', dica: 'Retire restos de obra antes de fechar.' },
      { x: 50, y: 90, nome: 'Base de apoio', medida: 'Lastro de brita', encaixe: 'A caixa apoia sobre o lastro nivelado.', dica: 'Compacte o lastro antes de posicionar.' },
    ],
    etapas: [
      { titulo: 'Preparar a vala', texto: 'Escave com folga de pelo menos 10 cm ao redor da caixa, compacte o fundo e aplique o lastro de brita.',
        checklist: [{ texto: 'Vala com folga ao redor da caixa' }, { texto: 'Fundo compactado e lastro aplicado' }] },
      { titulo: 'Posicionar e nivelar a caixa', texto: 'Apoie a caixa sobre o lastro e confira o nível nos dois sentidos.', alerta: alertaPeso, critica: true,
        checklist: [{ texto: 'Caixa apoiada de forma estável' }, { texto: 'Nível conferido nos dois sentidos' }] },
      { titulo: 'Conectar os tubos', texto: 'Abra somente os furos que serão usados e encaixe os tubos de entrada e saída, com vedação.', critica: true,
        checklist: [{ texto: 'Tubos encaixados e vedados' }, { texto: 'Caimento da saída conferido' }] },
      { titulo: 'Testar com água', texto: 'Encha a caixa com água e observe os encaixes antes de aterrar.', alerta: 'Não aterre antes de concluir o teste.', critica: true,
        checklist: [{ texto: 'Teste com água sem vazamento' }] },
      { titulo: 'Aterrar e instalar a tampa', texto: 'Aterre as laterais em camadas, compacte sem bater na caixa e assente a tampa.',
        checklist: [{ texto: 'Aterro feito em camadas' }, { texto: 'Tampa assentada e nivelada' }] },
    ].map((etapa, i) => ({ ...etapa, imagem: `${slug}-etapa-${i + 1}.webp` })),
    faq: [
      { pergunta: 'Posso instalar em área de carro?', palavrasChave: 'carro garagem veicular veiculo transito',
        resposta: 'Este modelo está cadastrado para áreas de pedestres. Para tráfego de veículos, consulte a Ecocaixas.' },
      { etapaOrdem: 2, pergunta: 'Como saber se a caixa está nivelada?', palavrasChave: 'nivel nivelar nivelada prumo bolha',
        resposta: 'Apoie o nível de bolha sobre a borda e confira nos dois sentidos, frente-fundo e lateral.' },
      { etapaOrdem: 3, pergunta: 'Qual diâmetro de tubo posso ligar?', palavrasChave: 'diametro tubo cano dn mm bitola',
        resposta: `Os tubos indicados para este modelo são de ${dn}.` },
      { etapaOrdem: 4, pergunta: 'Como fazer o teste com água?', palavrasChave: 'teste agua vazamento vazando',
        resposta: 'Antes de aterrar, encha a caixa e observe os encaixes. Se houver vazamento, refaça a vedação.' },
      gordura
        ? { pergunta: 'De quanto em quanto tempo devo limpar?', palavrasChave: 'limpar limpeza manutencao gordura',
            resposta: 'Inspecione todo mês e retire a gordura acumulada. A frequência depende do uso da cozinha.' }
        : { pergunta: 'Posso usar prolongador nesta caixa?', palavrasChave: 'prolongador altura aumentar profundidade',
            resposta: 'Sim. Há prolongadores de 20 cm de altura para as caixas de passagem.' },
    ],
  };
}

const semGuia = (): Guia => ({ mapa: [], etapas: [], faq: [] });

// ---- Caixas de passagem: [slug, rótulo, lado, altura, peso, entradas, dnMin, dnMax]
const PASSAGEM: [string, string, number, number, number, number, number, number][] = [
  ['caixa-20', '20', 20, 17, 14, 3, 40, 75],
  ['caixa-30', '30', 30, 17, 46, 3, 40, 100],
  ['caixa-40', '40', 40, 17, 65, 5, 50, 100],
  ['caixa-50', '50', 50, 17, 87, 5, 50, 100],
  ['caixa-60', '60', 60, 17, 110, 7, 50, 100],
  ['caixa-60-40h', '60 c/ 40h', 60, 37, 148, 7, 50, 150],
  ['caixa-80', '80', 80, 17, 200, 7, 75, 100],
  ['caixa-100', '100', 100, 37, 332, 7, 75, 150],
];

// Arquivos cujo nome é diferente do slug
const IMAGEM_PASSAGEM: Record<string, string> = {
  'caixa-60': 'caixa-60-tampa.webp',
  'caixa-60-40h': 'caixa-60-interna.webp',
  'caixa-80': 'caixa-80-tampa.webp',
};

const passagens: ProdutoSeed[] = PASSAGEM.map(([slug, rotulo, lado, altura, pesoKg, entradasMax, dnMin, dnMax]) => ({
  slug, nome: `Caixa de ${rotulo}`, categoria: 'passagem', sistema: 'ESGOTO', carga: 'PEDESTRE',
  dnMin, dnMax, entradasMax, medidaInterna: `${lado}x${lado}x${altura} cm`, pesoKg,
  norma: 'NBR 8160 (a confirmar)', tempoEstimadoMin: pesoKg >= 150 ? 120 : 60,
  motivoRecomendacao: `Caixa de passagem ${lado}x${lado} cm para reunir, direcionar e inspecionar a tubulação.`,
  imagem: IMAGEM_PASSAGEM[slug] ?? `${slug}.webp`,
  ...(slug === 'caixa-40' ? { imagemMapa: `${slug}-mapa.webp` } : {}),
  pecas: [`Caixa ${lado}x${lado}x${altura} cm`, 'Tampa', 'Vedação para os tubos'],
  ferramentas: ferramentasPara(pesoKg), statusGuia: 'RASCUNHO',
  ...(slug === 'caixa-40' ? guia(slug, 'passagem', pesoKg, `DN ${dnMin} a ${dnMax}`) : semGuia()),
}));

// ---- Caixas de gordura: [volume, medida interna (ESTIMADA), peso, entradas, dnMin, dnMax, capacidade]
const GORDURA: [number, string, number, number, number, number, string][] = [
  [31, '45x15x48 cm', 85, 1, 50, 75, 'até 2 pias/tanques'],
  [63, '57x29x57 cm', 140, 4, 50, 100, 'até 6 pias/tanques'],
  [90, '62x28x62 cm', 163, 4, 50, 100, 'até 10 pias/tanques'],
  [124, '75x36x66 cm', 214, 4, 75, 100, 'até 15 pias/tanques'],
  [216, '93x43x76 cm', 324, 5, 75, 100, 'de 16 a 28 cozinhas ou até 100 refeições diárias'],
  [288, '93x43x96 cm', 381, 5, 100, 100, 'de 29 a 36 cozinhas ou até 125 refeições diárias'],
  [360, '93x43x116 cm', 438, 5, 100, 100, 'de 37 a 43 cozinhas ou até 150 refeições diárias'],
  [432, '93x43x136 cm', 495, 5, 100, 100, 'de 44 a 57 cozinhas ou até 200 refeições diárias'],
];
const COM_GUIA = [31, 90, 124, 216];

const gorduras: ProdutoSeed[] = GORDURA.map(([volume, medidaInterna, pesoKg, entradasMax, dnMin, dnMax, capacidade]) => {
  const slug = `caixa-${volume}`;
  const comGuia = COM_GUIA.includes(volume);
  return {
    slug, nome: `Caixa de Gordura ${volume} L`, categoria: 'gordura', sistema: 'GORDURA', carga: 'PEDESTRE',
    dnMin, dnMax, entradasMax, medidaInterna, pesoKg,
    norma: 'NBR 8160 (a confirmar)', tempoEstimadoMin: pesoKg >= 300 ? 180 : 120,
    motivoRecomendacao: `Caixa de gordura de ${volume} litros, para ${capacidade}.`,
    imagem: `caixa-de-${volume}.webp`,
    ...(comGuia ? { imagemMapa: `caixa-de-${volume}-mapa.webp` } : {}),
    pecas: [`Caixa de gordura ${volume} L`, 'Tampa', 'Conexão de saída sifonada', 'Vedação para os tubos'],
    ferramentas: ferramentasPara(pesoKg), statusGuia: 'RASCUNHO',
    ...(comGuia ? guia(slug, 'gordura', pesoKg, `DN ${dnMin} a ${dnMax}`) : semGuia()),
  };
});

// ---- Acessórios e pré-moldados (DN 0 e 0 entradas = não se aplica)
function item(
  slug: string, nome: string, categoria: string, sistema: ProdutoSeed['sistema'],
  medidaInterna: string, pesoKg: number, motivoRecomendacao: string,
): ProdutoSeed {
  return {
    slug, nome, categoria, sistema, carga: 'PEDESTRE', dnMin: 0, dnMax: 0, entradasMax: 0,
    medidaInterna, pesoKg, motivoRecomendacao, imagem: `${slug}.webp`,
    pecas: [nome], ferramentas: ferramentasPara(pesoKg), statusGuia: 'RASCUNHO', ...semGuia(),
  };
}

// Pesos dos itens abaixo: todos ESTIMADOS. PLUVIAL nos itens de obra é só para preencher o campo.
const acessorios: ProdutoSeed[] = [
  item('fundo-de-caixa', 'Fundo de Caixa', 'acessorio', 'ESGOTO', '40x40 cm', 25, 'Fundo inclinado para o centro, que facilita a saída da água e do esgoto.'),
  item('prolongador', 'Prolongador para Caixa de Passagem', 'acessorio', 'ESGOTO', '40x40x20 cm', 22, 'Aumenta em 20 cm a altura da caixa de passagem.'),
  item('prolongador-para-caixas', 'Prolongador para Caixa de Gordura', 'acessorio', 'GORDURA', '20 cm de altura', 18, 'Aumenta em 20 cm a altura da caixa de gordura.'),
  item('caixa-de-passagem', 'Caixa de Passagem com Prolongador', 'passagem', 'ESGOTO', '40x40x60 cm', 110, 'Montagem de caixa de passagem com prolongadores, caixilho e tampa.'),
  item('canaletas-e-grelhas', 'Canaletas e Grelhas', 'drenagem', 'PLUVIAL', '20x100 cm ou 35x100 cm', 40, 'Coletam água da chuva. Disponíveis em 20 ou 35 cm, com opções de grelha.'),
  item('chapeu-de-muro', 'Chapéu de Muro 2 Águas', 'acabamento', 'PLUVIAL', '15, 19, 23, 25 ou 32 x 80 cm', 15, 'Cobre o topo do muro e escoa a água para os dois lados.'),
  item('bloco-veneziana', 'Bloco Veneziana', 'alvenaria', 'PLUVIAL', '39x14x19 cm', 9, 'Permite ventilação e entrada de luz em paredes e muros.'),
  item('meio-fio', 'Meio Fio', 'urbanizacao', 'PLUVIAL', '80x10x30 cm', 55, 'Delimita calçadas e vias e ajuda a conduzir a água da chuva.'),
  item('cavalete-t', 'Cavalete T (Copasa)', 'saneamento', 'PLUVIAL', '45x40 cm', 25, 'Peça pré-moldada em T no padrão indicado para a Copasa.'),
];

const PRODUTOS: ProdutoSeed[] = [...passagens, ...gorduras, ...acessorios];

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
  