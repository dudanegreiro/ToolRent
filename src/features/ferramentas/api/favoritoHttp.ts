import { request } from '@/shared/http';

export type Favorito = {
    ferramenta_id: number;
};

export const favoritoHttp = {
    listar() {
        return request<Favorito[]>('/favoritos', { method: 'GET' });
    },

    adicionar(ferramentaId: number) {
        return request<Favorito>(`/favoritos/${ferramentaId}`, { method: 'PUT' });
    },

    remover(ferramentaId: number) {
        return request<{ sucesso: boolean }>(`/favoritos/${ferramentaId}`, { method: 'DELETE' });
    },
};
