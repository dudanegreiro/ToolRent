import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
    exploreFerramentas,
    parsePriceFilter,
    validateExploreFilters,
} from '../src/features/ferramentas/domain/exploracao.ts';

const ferramentas = [
    {
        id: 1,
        nome: 'Furadeira de Impacto',
        marca: 'Bosch',
        modelo: 'GSB',
        preco_diaria: 50,
        disponibilidade: true,
        usuario_id: 1,
        categoria_id: 2,
    },
    {
        id: 2,
        nome: 'Serra Circular',
        marca: 'Makita',
        modelo: 'HS7600',
        preco_diaria: 80,
        disponibilidade: false,
        usuario_id: 2,
        categoria_id: 3,
    },
    {
        id: 3,
        nome: 'Parafusadeira',
        marca: 'Bosch',
        modelo: 'GSR',
        preco_diaria: 30,
        disponibilidade: true,
        usuario_id: 3,
        categoria_id: 2,
    },
];

test('busca texto ignora maiusculas e considera nome, marca e modelo', () => {
    const resultado = exploreFerramentas(ferramentas, 99, {
        searchText: 'BOSCH',
        categoryId: null,
        onlyAvailable: false,
        minPrice: null,
        maxPrice: null,
        sortOrder: 'padrao',
    });

    assert.deepEqual(resultado.map((item) => item.id), [1, 3]);
});

test('combina categoria, preco e disponibilidade', () => {
    const resultado = exploreFerramentas(ferramentas, 99, {
        searchText: '',
        categoryId: 2,
        onlyAvailable: true,
        minPrice: 40,
        maxPrice: 60,
        sortOrder: 'padrao',
    });

    assert.deepEqual(resultado.map((item) => item.id), [1]);
});

test('ordena resultados pelo menor e maior preco', () => {
    const menor = exploreFerramentas(ferramentas, 99, {
        searchText: '',
        categoryId: null,
        onlyAvailable: false,
        minPrice: null,
        maxPrice: null,
        sortOrder: 'menor',
    });
    const maior = exploreFerramentas(ferramentas, 99, {
        searchText: '',
        categoryId: null,
        onlyAvailable: false,
        minPrice: null,
        maxPrice: null,
        sortOrder: 'maior',
    });

    assert.deepEqual(menor.map((item) => item.preco_diaria), [30, 50, 80]);
    assert.deepEqual(maior.map((item) => item.preco_diaria), [80, 50, 30]);
});

test('rejeita faixa negativa, texto numerico invalido e minimo maior que o maximo', () => {
    assert.throws(() => validateExploreFilters({
        searchText: '',
        categoryId: null,
        onlyAvailable: false,
        minPrice: -1,
        maxPrice: 100,
        sortOrder: 'padrao',
    }), { message: 'Informe uma faixa de preço válida.' });

    assert.equal(Number.isNaN(parsePriceFilter('abc')), true);
    assert.throws(() => validateExploreFilters({
        searchText: '',
        categoryId: null,
        onlyAvailable: false,
        minPrice: parsePriceFilter('abc'),
        maxPrice: 100,
        sortOrder: 'padrao',
    }), { message: 'Informe uma faixa de preço válida.' });

    assert.throws(() => validateExploreFilters({
        searchText: '',
        categoryId: null,
        onlyAvailable: false,
        minPrice: 100,
        maxPrice: 50,
        sortOrder: 'padrao',
    }), { message: 'A faixa máxima deve ser maior ou igual à mínima.' });
});

test('rejeita categoria e ordenacao invalidas', () => {
    assert.throws(() => validateExploreFilters({
        searchText: '',
        categoryId: -1,
        onlyAvailable: false,
        minPrice: null,
        maxPrice: null,
        sortOrder: 'padrao',
    }), { message: 'Selecione uma categoria válida.' });

    assert.throws(() => validateExploreFilters({
        searchText: '',
        categoryId: null,
        onlyAvailable: false,
        minPrice: null,
        maxPrice: null,
        sortOrder: 'desconhecida',
    }), { message: 'Selecione uma ordenação válida.' });
});

test('exclui os anuncios do proprio usuario', () => {
    const resultado = exploreFerramentas(ferramentas, 1, {
        searchText: '',
        categoryId: null,
        onlyAvailable: false,
        minPrice: null,
        maxPrice: null,
        sortOrder: 'padrao',
    });

    assert.deepEqual(resultado.map((item) => item.id), [2, 3]);
});
