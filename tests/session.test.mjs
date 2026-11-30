import assert from 'node:assert/strict';
import { test } from 'node:test';

import { shouldRedirectToLogin } from '../src/features/auth/domain/sessionPolicy.ts';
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

test('sessão expirada redireciona de uma rota privada para login', () => {
    const activeSession = !isSessionExpired(1_000, 1_000);
    assert.equal(shouldRedirectToLogin(['meus-anuncios'], activeSession), true);
});

test('rotas de perfil, anúncios próprios, aluguéis e publicação exigem sessão', () => {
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
        assert.equal(shouldRedirectToLogin([route], false), true, `${route} deve exigir sessão`);
        assert.equal(shouldRedirectToLogin([route], true), false, `${route} deve aceitar sessão ativa`);
    }
});

test('rotas públicas continuam disponíveis sem sessão', () => {
    for (const route of ['home', 'login', 'cadastro', 'ferramenta-detalhes']) {
        assert.equal(shouldRedirectToLogin([route], false), false, `${route} deve continuar pública`);
    }
});
