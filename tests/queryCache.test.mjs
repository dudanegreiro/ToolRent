import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createQueryCache } from '../src/features/ferramentas/services/queryCache.ts';

test('mantem caches separados por chave de consulta', async () => {
    const cache = createQueryCache(30_000);
    let chamadas = 0;
    const carregar = async (resultado) => {
        chamadas += 1;
        return resultado;
    };

    assert.deepEqual(await cache.getOrLoad('texto=furadeira', () => carregar(['furadeira'])), ['furadeira']);
    assert.deepEqual(await cache.getOrLoad('texto=furadeira', () => carregar(['atualizado'])), ['furadeira']);
    assert.deepEqual(await cache.getOrLoad('texto=serra', () => carregar(['serra'])), ['serra']);
    assert.equal(chamadas, 2);
});

test('expira entradas após o prazo configurado', async () => {
    let instante = 0;
    let chamadas = 0;
    const cache = createQueryCache(1_000, () => instante);
    const carregar = async () => {
        chamadas += 1;
        return chamadas;
    };

    assert.equal(await cache.getOrLoad('consulta', carregar), 1);
    instante = 999;
    assert.equal(await cache.getOrLoad('consulta', carregar), 1);
    instante = 1_000;
    assert.equal(await cache.getOrLoad('consulta', carregar), 2);
    assert.equal(chamadas, 2);
});

test('limpa consultas depois de uma escrita', async () => {
    const cache = createQueryCache(30_000);
    let chamadas = 0;
    const carregar = async () => {
        chamadas += 1;
        return chamadas;
    };

    assert.equal(await cache.getOrLoad('texto=furadeira', carregar), 1);
    cache.clear();
    assert.equal(await cache.getOrLoad('texto=furadeira', carregar), 2);
});

test('nao recacheia resposta de consulta pendente invalidada por uma escrita', async () => {
    const cache = createQueryCache(30_000);
    let concluirConsulta;
    const consultaPendente = cache.getOrLoad(
        'texto=furadeira',
        () => new Promise((resolve) => {
            concluirConsulta = resolve;
        }),
    );

    await Promise.resolve();
    cache.clear();
    concluirConsulta(['resultado antigo']);
    assert.deepEqual(await consultaPendente, ['resultado antigo']);

    let chamadas = 0;
    const resultadoNovo = await cache.getOrLoad('texto=furadeira', async () => {
        chamadas += 1;
        return ['resultado novo'];
    });

    assert.deepEqual(resultadoNovo, ['resultado novo']);
    assert.equal(chamadas, 1);
});
