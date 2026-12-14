// Leitura de manuais em PDF. Frente responsavel: C.

import fs from 'node:fs/promises';
import path from 'node:path';

export async function lerManualTexto(manualArquivo: string | null): Promise<string | null> {
    if (!manualArquivo) return null;

    try {
        const caminho = path.resolve(process.cwd(), 'uploads', 'manuais', manualArquivo);
        const conteudo = await fs.readFile(caminho, 'utf-8');
        return conteudo.trim() || null;
    } catch {
        return null;
    }
}