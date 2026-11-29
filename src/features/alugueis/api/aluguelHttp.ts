import type { AluguelCriado, AluguelRepository } from '../services/aluguelService';
import { request } from '@/shared/http';

export const aluguelHttp: AluguelRepository = {
    solicitar(payload) {
        return request<AluguelCriado>('/alugueis', {
            method: 'POST',
            body: JSON.stringify(payload),
        });
    },
};
