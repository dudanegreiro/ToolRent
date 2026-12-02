import assert from 'node:assert/strict';
import { test } from 'node:test';

import { goBackOrHome } from '../src/shared/navigation.ts';

test('[US13/RNF09/RNF10] voltar usa o histórico quando há rota anterior', () => {
    const calls = [];
    const router = {
        canGoBack: () => true,
        back: () => calls.push('back'),
        replace: (href) => calls.push(href),
    };

    goBackOrHome(router);

    assert.deepEqual(calls, ['back']);
});

test('[US13/RNF09/RNF10] voltar sem histórico navega para início com parâmetros', () => {
    const calls = [];
    const router = {
        canGoBack: () => false,
        back: () => calls.push('back'),
        replace: (href) => calls.push(href),
    };
    const params = { filtro: 'disponiveis' };

    goBackOrHome(router, params);

    assert.deepEqual(calls, [{
        pathname: '/home',
        params,
    }]);
});
