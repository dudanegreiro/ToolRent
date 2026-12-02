import type {
    AluguelCriado,
    AluguelConclusaoRepository,
    AluguelListRepository,
    AluguelRepository,
    AluguelResumo,
    AvaliacaoAluguelRepository,
} from '../services/aluguelService';
import { request } from '@/shared/http';

export const aluguelHttp: AluguelRepository
    & AluguelListRepository
    & AluguelConclusaoRepository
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
    async concluir(aluguelId) {
        await request<{ concluido: boolean }>(`/alugueis/${aluguelId}/concluir`, {
            method: 'POST',
            body: JSON.stringify({}),
        });
    },
    async avaliar(aluguelId, payload) {
        await request<{ id: number; nota: number; comentario: string }>(
            `/alugueis/${aluguelId}/avaliacao`,
            {
                method: 'POST',
                body: JSON.stringify(payload),
            },
        );
    },
};
