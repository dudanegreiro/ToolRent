import type {
    AluguelCriado,
    AluguelConclusaoRepository,
    AluguelListRepository,
    AluguelRepository,
    AluguelResumo,
    AluguelTransicaoResultado,
    AluguelWorkflowRepository,
    AvaliacaoAluguel,
    AvaliacaoAluguelRepository,
} from '../services/aluguelService';
import { request } from '@/shared/http';

export const aluguelHttp: AluguelRepository
    & AluguelListRepository
    & AluguelConclusaoRepository
    & AluguelWorkflowRepository
    & AvaliacaoAluguelRepository = {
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
    async concluir(aluguelId) {
        await request<AluguelTransicaoResultado>(`/alugueis/${aluguelId}/transicao`, {
            method: 'POST',
            body: JSON.stringify({ acao: 'CONCLUIR' }),
        });
    },
};
