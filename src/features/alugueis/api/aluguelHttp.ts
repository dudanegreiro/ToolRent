import type {
    AluguelCriado,
    AluguelListRepository,
    AluguelRepository,
    AluguelResumo,
    AluguelTransicaoResultado,
    AluguelWorkflowRepository,
    AvaliacaoAluguel,
} from '../services/aluguelService';
import { request } from '@/shared/http';

export const aluguelHttp: AluguelRepository & AluguelListRepository & AluguelWorkflowRepository = {
    solicitar(payload) {
        return request<AluguelCriado>('/alugueis', {
            method: 'POST',
            body: JSON.stringify(payload),
        });
    },
    listar() {
        return request<AluguelResumo[]>('/alugueis', {
            method: 'GET',
        });
    },
    transicionar(aluguelId, acao) {
        return request<AluguelTransicaoResultado>(`/alugueis/${aluguelId}/transicao`, {
            method: 'POST',
            body: JSON.stringify({ acao }),
        });
    },
    listarAvaliacoes(aluguelId) {
        return request<AvaliacaoAluguel[]>(`/alugueis/${aluguelId}/avaliacoes`, {
            method: 'GET',
        });
    },
    avaliar(aluguelId, payload) {
        return request<AvaliacaoAluguel>(`/alugueis/${aluguelId}/avaliacoes`, {
            method: 'POST',
            body: JSON.stringify(payload),
        });
    },
};
