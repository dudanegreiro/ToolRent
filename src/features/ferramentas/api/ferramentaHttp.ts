import type { FerramentaRepository } from '@/features/ferramentas/services/ferramentaRepository';
import type { Ferramenta } from '@/features/ferramentas/types';
import { request } from '@/shared/http';

// Implementacao do FerramentaRepository chamando o backend Django
export const ferramentaHttp: FerramentaRepository = {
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
        if (filtros.cidade?.trim()) params.set('cidade', filtros.cidade.trim());
        if (filtros.bairro?.trim()) params.set('bairro', filtros.bairro.trim());
        if (filtros.ordenar && filtros.ordenar !== 'padrao') params.set('ordenar', filtros.ordenar);
        if (filtros.excluir_usuario_id !== undefined) {
            params.set('excluir_usuario_id', String(filtros.excluir_usuario_id));
        }

        const query = params.toString();
        return request<Ferramenta[]>(`/ferramentas${query ? `?${query}` : ''}`, {
            method: 'GET',
        });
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
        });
    },

    atualizar(id, dados) {
        return request<Ferramenta>(`/ferramentas/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(dados),
        });
    },

    excluir(id) {
        return request<{ sucesso: boolean }>(`/ferramentas/${id}`, {
            method: 'DELETE',
        });
    },
};
