import { request } from '@/shared/http';
import type {
    ConversaRepository,
    EnvioNegociacao,
    Negociacao,
} from '../services/conversaService';

export const conversaHttp: ConversaRepository = {
    listar(aluguelId) {
        return request<Negociacao[]>(`/alugueis/${aluguelId}/conversa`, {
            method: 'GET',
        });
    },
    enviar(aluguelId, payload: EnvioNegociacao) {
        return request<Negociacao>(`/alugueis/${aluguelId}/conversa`, {
            method: 'POST',
            body: JSON.stringify(payload),
        });
    },
    reenviar(aluguelId, negociacaoId) {
        return request<Negociacao>(`/alugueis/${aluguelId}/conversa`, {
            method: 'POST',
            body: JSON.stringify({ reenviar_id: negociacaoId }),
        });
    },
};
