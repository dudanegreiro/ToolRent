import type {
    AluguelCriado,
    AluguelListRepository,
    AluguelRepository,
    AluguelResumo,
} from '../services/aluguelService';
import { request } from '@/shared/http';

export const aluguelHttp: AluguelRepository & AluguelListRepository = {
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
};
