import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const ler = (caminho) => fs.readFileSync(caminho, 'utf8');

test('filtros de aluguel respeitam alvo interativo minimo', () => {
    const tela = ler('src/features/alugueis/screens/AlugueisScreen.tsx');
    assert.match(tela, /alvoMinimo:\s*48/);
    assert.match(tela, /minHeight:\s*tokens\.alvoMinimo/);
});

test('conversa usa adaptacao de teclado e alvos minimos', () => {
    const tela = ler('src/features/alugueis/screens/ConversaAluguelScreen.tsx');
    assert.match(tela, /KeyboardAvoidingView/);
    assert.match(tela, /keyboardShouldPersistTaps="handled"/);
    assert.match(tela, /minHeight:\s*44/);
});

test('solicitacao adapta o teclado ao formulario', () => {
    const tela = ler('src/features/alugueis/screens/SolicitarAluguelScreen.tsx');
    assert.match(tela, /KeyboardAvoidingView/);
    assert.match(tela, /keyboardShouldPersistTaps="handled"/);
});
