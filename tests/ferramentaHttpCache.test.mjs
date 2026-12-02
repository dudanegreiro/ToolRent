import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createFerramentaHttpRepository } from '../src/features/ferramentas/services/createFerramentaHttpRepository.ts';

function criarRepositorioDeTeste() {
    const chamadas = [];
    let revisao = 0;
    const request = async (path, options) => {
        chamadas.push({ path, method: options.method });
        if (options.method === 'GET') return [{ revisao }];
        revisao += 1;
        return options.method === 'DELETE' ? { sucesso: true } : { revisao };
    };

    return {
        repository: createFerramentaHttpRepository(request),
        chamadas,
    };
}

test('a API HTTP reutiliza resultados somente para a mesma consulta', async () => {
    const { repository, chamadas } = criarRepositorioDeTeste();

    assert.deepEqual(await repository.listar({ texto: ' Furadeira ' }), [{ revisao: 0 }]);
    assert.deepEqual(await repository.listar({ texto: 'Furadeira' }), [{ revisao: 0 }]);
    assert.deepEqual(await repository.listar({ texto: 'Serra' }), [{ revisao: 0 }]);
    assert.deepEqual(await repository.listar({ texto: 'Furadeira', preco_min: 10 }), [{ revisao: 0 }]);

    assert.deepEqual(chamadas, [
        { path: '/ferramentas?texto=Furadeira', method: 'GET' },
        { path: '/ferramentas?texto=Serra', method: 'GET' },
        { path: '/ferramentas?texto=Furadeira&preco_min=10', method: 'GET' },
    ]);
});

test('criar, atualizar e excluir invalidam consultas após sucesso', async () => {
    for (const [operacao, executar] of [
        ['criar', (repository) => repository.criar({ nome: 'Nova ferramenta' })],
        ['atualizar', (repository) => repository.atualizar(1, { nome: 'Atualizada' })],
        ['excluir', (repository) => repository.excluir(1)],
    ]) {
        const { repository, chamadas } = criarRepositorioDeTeste();

        await repository.listar({ texto: 'Furadeira' });
        await executar(repository);
        const atualizados = await repository.listar({ texto: 'Furadeira' });

        assert.deepEqual(atualizados, [{ revisao: 1 }], `${operacao} deve retirar o valor antigo do cache`);
        assert.equal(chamadas.filter(({ method }) => method === 'GET').length, 2);
    }
});
