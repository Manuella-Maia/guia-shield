// Tipos de etapa de montagem. Frente responsavel: B.

// Tipos de etapa de montagem e checklist. Espelham db/schema.sql. Frente: B.

export interface Etapa {
  id: number;
  produtoId: number;
  ordem: number;
  titulo: string; // pode ser '' em rascunho; validado na publicação
  texto: string; // idem
  alerta: string | null;
  critica: boolean;
  imagem: string | null;
}

export interface ChecklistItem {
  id: number;
  etapaId: number;
  ordem: number;
  texto: string;
}