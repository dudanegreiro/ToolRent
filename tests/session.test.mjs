import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
    getProtectedReturnTo,
    isPrivateRoute,
    resolvePostAuthDestination,
} from '../src/features/auth/domain/sessionPolicy.ts';
import { isSessionExpired, SESSION_DURATION_MS } from '../src/shared/sessionPolicy.ts';

test('sessão local tem validade de 24 horas', () => {
    assert.equal(SESSION_DURATION_MS, 24 * 60 * 60 * 1000);
});

test('sessão expira no instante limite e permanece ativa antes dele', () => {
    assert.equal(isSessionExpired(1_000, 999), false);
    assert.equal(isSessionExpired(1_000, 1_000), true);
});

test('prazo ausente ou inválido é considerado expirado', () => {
    assert.equal(isSessionExpired(Number.NaN), true);
    assert.equal(isSessionExpired(Number.POSITIVE_INFINITY), true);
});

test('rotas de perfil, anúncios próprios, aluguéis e publicação são privadas', () => {
    for (const route of [
        'perfil',
        'meus-anuncios',
        'alugueis',
        'aluguel-conversa',
        'solicitar-aluguel',
        'anuncio',
        'anuncio-detalhes',
        'anuncio-fotos',
        'anuncio-preco',
        'anuncio-localizacao',
        'anuncio-revisao',
    ]) {
        assert.equal(isPrivateRoute([route]), true, `${route} deve exigir sessão`);
    }
});

test('rotas públicas continuam disponíveis sem sessão', () => {
    for (const route of [
        'home',
        'login',
        'cadastro',
        'ferramenta-detalhes',
        'categorias',
        'buscar-ferramentas',
    ]) {
        assert.equal(isPrivateRoute([route]), false, `${route} deve continuar pública`);
    }
});

test('ação protegida preserva os parâmetros para continuar após autenticação', () => {
    assert.equal(
        getProtectedReturnTo('/solicitar-aluguel', { id: '42' }),
        '/solicitar-aluguel?id=42',
    );
    assert.equal(
        resolvePostAuthDestination('/solicitar-aluguel?id=42'),
        '/solicitar-aluguel?id=42',
    );
    assert.equal(
        resolvePostAuthDestination('/home?favoriteId=42'),
        '/home?favoriteId=42',
    );
});

test('destino pós-autenticação permite páginas internas e rejeita destinos inválidos', () => {
    assert.equal(resolvePostAuthDestination('//example.com'), '/home');
    assert.equal(resolvePostAuthDestination('https://example.com'), '/home');
    assert.equal(resolvePostAuthDestination('/login'), '/home');
    assert.equal(resolvePostAuthDestination(undefined), '/home');
    assert.equal(
        resolvePostAuthDestination('/ferramenta-detalhes?id=42'),
        '/ferramenta-detalhes?id=42',
    );
});
