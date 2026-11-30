import type { Categoria } from '@/features/ferramentas/types';
import type { CategoriaRepository } from './categoriaRepository';

let cachedCategories: Categoria[] | null = null;
let pendingRequest: Promise<Categoria[]> | null = null;

export async function listarCategorias(
    repository: CategoriaRepository,
    forceRefresh = false,
): Promise<Categoria[]> {
    if (!forceRefresh && cachedCategories !== null) {
        return cachedCategories;
    }

    if (!forceRefresh && pendingRequest !== null) {
        return pendingRequest;
    }

    pendingRequest = repository
        .listar()
        .then((categories) => {
            cachedCategories = [...categories];
            return cachedCategories;
        })
        .finally(() => {
            pendingRequest = null;
        });

    return pendingRequest;
}

export function limparCacheCategorias(): void {
    cachedCategories = null;
    pendingRequest = null;
}
