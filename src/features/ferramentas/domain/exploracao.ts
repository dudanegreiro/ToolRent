import type { Ferramenta } from '@/features/ferramentas/types';

export type ExploreFilters = {
    searchText: string;
    categoryId: number | null;
    onlyAvailable: boolean;
    minPrice: number | null;
    maxPrice: number | null;
    sortOrder: 'padrao' | 'menor' | 'maior';
    city?: string;
    neighborhood?: string;
};

export function validateExploreFilters(filters: ExploreFilters): void {
    if (filters.searchText.trim().length > 200) {
        throw new Error('A busca deve ter no máximo 200 caracteres.');
    }

    if ((filters.city?.trim().length ?? 0) > 100 || (filters.neighborhood?.trim().length ?? 0) > 100) {
        throw new Error('Cidade e bairro devem ter no máximo 100 caracteres.');
    }

    if (filters.categoryId !== null && (!Number.isInteger(filters.categoryId) || filters.categoryId <= 0)) {
        throw new Error('Selecione uma categoria válida.');
    }

    if (filters.minPrice !== null && (!Number.isFinite(filters.minPrice) || filters.minPrice < 0)) {
        throw new Error('Informe uma faixa de preço válida.');
    }

    if (filters.maxPrice !== null && (!Number.isFinite(filters.maxPrice) || filters.maxPrice < 0)) {
        throw new Error('Informe uma faixa de preço válida.');
    }

    if (
        filters.minPrice !== null
        && filters.maxPrice !== null
        && filters.minPrice > filters.maxPrice
    ) {
        throw new Error('A faixa máxima deve ser maior ou igual à mínima.');
    }

    if (!['padrao', 'menor', 'maior'].includes(filters.sortOrder)) {
        throw new Error('Selecione uma ordenação válida.');
    }
}

export function parsePriceFilter(value: string): number | null {
    const normalized = value.trim();
    if (!normalized) {
        return null;
    }

    return Number(normalized.replace(',', '.'));
}

export function exploreFerramentas(
    tools: Ferramenta[],
    usuarioId: number | string | null,
    filters: ExploreFilters,
): Ferramenta[] {
    validateExploreFilters(filters);

    const normalizedSearch = filters.searchText.trim().toLowerCase();
    const normalizedCity = filters.city?.trim().toLowerCase() ?? '';
    const normalizedNeighborhood = filters.neighborhood?.trim().toLowerCase() ?? '';
    const othersTools = tools.filter((tool) => {
        const isOtherUser = String(tool.usuario_id) !== String(usuarioId ?? '');
        const matchesCategory = filters.categoryId === null || tool.categoria_id === filters.categoryId;
        const matchesAvailability = !filters.onlyAvailable || tool.disponibilidade;
        const haystack = `${tool.nome} ${tool.marca} ${tool.modelo} ${tool.descricao ?? ''} ${tool.itens_inclusos ?? ''}`.toLowerCase();
        const matchesSearch = !normalizedSearch || haystack.includes(normalizedSearch);
        const matchesCity = !normalizedCity || (tool.cidade ?? '').toLowerCase().includes(normalizedCity);
        const matchesNeighborhood = !normalizedNeighborhood
            || (tool.bairro ?? '').toLowerCase().includes(normalizedNeighborhood);
        const priceValue = Number(tool.preco_diaria);
        const matchesMinPrice = filters.minPrice === null || priceValue >= filters.minPrice;
        const matchesMaxPrice = filters.maxPrice === null || priceValue <= filters.maxPrice;

        return isOtherUser
            && matchesCategory
            && matchesAvailability
            && matchesSearch
            && matchesCity
            && matchesNeighborhood
            && matchesMinPrice
            && matchesMaxPrice;
    });

    return [...othersTools].sort((a, b) => {
        if (filters.sortOrder === 'menor') {
            return Number(a.preco_diaria) - Number(b.preco_diaria);
        }
        if (filters.sortOrder === 'maior') {
            return Number(b.preco_diaria) - Number(a.preco_diaria);
        }
        return 0;
    });
}
