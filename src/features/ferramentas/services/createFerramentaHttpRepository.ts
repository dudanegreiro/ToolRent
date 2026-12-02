import type { FerramentaRepository } from './ferramentaRepository';
import { createQueryCache } from './queryCache';
import type { Ferramenta } from '../types';

type HttpRequest = <T>(path: string, options: RequestInit) => Promise<T>;

const LIST_CACHE_TTL_MS = 30_000;

export function createFerramentaHttpRepository(request: HttpRequest): FerramentaRepository {
    const listCache = createQueryCache<Ferramenta[]>(LIST_CACHE_TTL_MS);
    const invalidateListCache = () => listCache.clear();

    return {
        obter(id) {
            return request<Ferramenta>(`/ferramentas/${id}`, {
                method: 'GET',
            });
        },

        listar(filtros = {}) {
            const params = new URLSearchParams();

            if (filtros.texto?.trim()) params.set('texto', filtros.texto.trim());
            if (filtros.categoria_id !== undefined) params.set('categoria_id', String(filtros.categoria_id));
            if (filtros.disponibilidade) params.set('disponibilidade', 'true');
            if (filtros.preco_min !== undefined) params.set('preco_min', String(filtros.preco_min));
            if (filtros.preco_max !== undefined) params.set('preco_max', String(filtros.preco_max));
            if (filtros.ordenar && filtros.ordenar !== 'padrao') params.set('ordenar', filtros.ordenar);
            if (filtros.excluir_usuario_id !== undefined) {
                params.set('excluir_usuario_id', String(filtros.excluir_usuario_id));
            }

            const query = params.toString();
            const path = `/ferramentas${query ? `?${query}` : ''}`;
            return listCache.getOrLoad(path, () => request<Ferramenta[]>(path, {
                method: 'GET',
            }));
        },

        listarDoUsuario() {
            return request<Ferramenta[]>('/minhas-ferramentas', {
                method: 'GET',
            });
        },

        criar(dados) {
            return request<Ferramenta>('/ferramentas', {
                method: 'POST',
                body: JSON.stringify(dados),
            }).then((ferramenta) => {
                invalidateListCache();
                return ferramenta;
            });
        },

        atualizar(id, dados) {
            return request<Ferramenta>(`/ferramentas/${id}`, {
                method: 'PATCH',
                body: JSON.stringify(dados),
            }).then((ferramenta) => {
                invalidateListCache();
                return ferramenta;
            });
        },

        excluir(id) {
            return request<{ sucesso: boolean }>(`/ferramentas/${id}`, {
                method: 'DELETE',
            }).then((resultado) => {
                invalidateListCache();
                return resultado;
            });
        },
    };
}
