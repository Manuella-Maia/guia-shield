// Escolhe o provedor de IA conforme IA_MODO. Frente: C.
import { env } from '../config/env';
import { ProvedorApi } from './api';
import { ProvedorMock } from './mock';
import { ProvedorOllama } from './ollama';
import type { ProvedorIA } from './provedorIA';

export function criarProvedorIA(): ProvedorIA {
  switch (env.IA_MODO) {
    case 'ollama':
      return new ProvedorOllama();
    case 'api':
      return new ProvedorApi();
    default:
      return new ProvedorMock();
  }
}