// Tipos de produto. Frente responsavel: A.

// Tipos de produto, mapa, FAQ. Espelham db/schema.sql. Frente: A (compartilhado).

export type Sistema = 'ESGOTO' | 'GORDURA' | 'PLUVIAL' | 'ELETRICO';
export type Carga = 'PEDESTRE' | 'VEICULAR';
export type StatusGuia = 'RASCUNHO' | 'PUBLICADO';

export interface Produto {
  id: number;
  slug: string; // nunca muda depois de criado (pode estar em QR Code impresso)
  nome: string;
  categoria: string;
  sistema: Sistema;
  carga: Carga;
  dnMin: number;
  dnMax: number;
  entradasMax: number;
  medidaInterna: string;
  pesoKg: number;
  norma: string | null;
  tempoEstimadoMin: number | null;
  motivoRecomendacao: string | null;
  imagem: string | null;
  imagemMapa: string | null;
  // Texto JSON bruto. O formato será definido no documento de contratos.
  pecas: string | null;
  ferramentas: string | null;
  manualArquivo: string | null;
  // manual_texto (LONGTEXT) não faz parte deste tipo: é lido só pela frente C.
  statusGuia: StatusGuia;
  criadoEm: Date;
  atualizadoEm: Date;
}

export interface MapaPonto {
  id: number;
  produtoId: number;
  numero: number;
  x: number; // porcentagem 0 a 100 (DECIMAL chega como string: converter com Number())
  y: number;
  nome: string;
  medida: string;
  encaixe: string;
  dica: string | null;
}

export interface Faq {
  id: number;
  produtoId: number;
  etapaOrdem: number | null; // ordem da etapa, não é chave estrangeira
  pergunta: string;
  palavrasChave: string; // termos sem acento separados por espaço
  resposta: string;
  fonte: string | null;
}
