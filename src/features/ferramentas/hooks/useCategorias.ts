import { useCallback, useEffect, useState } from 'react';
import { categoriaHttp } from '@/features/ferramentas/api/categoriaHttp';
import { listarCategorias } from '@/features/ferramentas/services/categoriaService';
import type { Categoria } from '@/features/ferramentas/types';

export function useCategorias() {
    const [categories, setCategories] = useState<Categoria[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async (forceRefresh = false) => {
        setLoading(true);
        setError(null);

        try {
            setCategories(await listarCategorias(categoriaHttp, forceRefresh));
        } catch (requestError) {
            setError(
                requestError instanceof Error
                    ? requestError.message
                    : 'Tente novamente em alguns instantes.',
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const retry = useCallback(() => {
        void load(true);
    }, [load]);

    return {
        categories,
        loading,
        error,
        retry,
    };
}
