import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
    limparCacheCategorias,
    listarCategorias,
} from '../src/features/ferramentas/services/categoriaService.ts';

test('listarCategorias usa uma unica fonte em cache', async () => {
    limparCacheCategorias();
    let chamadas = 0;
    const categorias = [
        { id: 1, nome: 'Furadeiras', descricao: 'Ferramentas elétricas' },
        { id: 2, nome: 'Jardinagem', descricao: 'Equipamentos de jardim' },
    ];
    const repositorio = {
        async listar() {
            chamadas += 1;
            return categorias;
        },
    };

    assert.deepEqual(await listarCategorias(repositorio), categorias);
    assert.deepEqual(await listarCategorias(repositorio), categorias);
    assert.equal(chamadas, 1);

    limparCacheCategorias();
});

test('listarCategorias atualiza o cache somente apos retry bem-sucedido', async () => {
    limparCacheCategorias();
    let falhar = true;
    const repositorio = {
        async listar() {
            if (falhar) {
                throw new Error('Não foi possível carregar as categorias.');
            }
            return [{ id: 3, nome: 'Construção', descricao: 'Ferramentas de obra' }];
        },
    };

    await assert.rejects(
        listarCategorias(repositorio, true),
        { message: 'Não foi possível carregar as categorias.' },
    );

    falhar = false;
    const categorias = await listarCategorias(repositorio, true);
    assert.equal(categorias[0].nome, 'Construção');

    limparCacheCategorias();
});

test('limparCacheCategorias permite carregar o estado vazio', async () => {
    limparCacheCategorias();
    const repositorio = {
        async listar() {
            return [];
        },
    };

    assert.deepEqual(await listarCategorias(repositorio), []);
    assert.deepEqual(await listarCategorias(repositorio), []);

    limparCacheCategorias();
});
