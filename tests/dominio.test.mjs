// Testes das regras de dominio (funcoes puras, sem tela e sem internet)
// Rodar com: npm test

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calcularEstimativaMensal, calcularPrecoSemanal } from '../src/features/anuncios/domain/preco.ts';
import { calcularValorAluguel, validarPeriodoAluguel } from '../src/features/alugueis/domain/reserva.ts';
import { descreverPolitica, POLITICAS_CANCELAMENTO } from '../src/features/ferramentas/domain/politicaCancelamento.ts';
import { formatarMoeda } from '../src/shared/formatacao.ts';

const hojeTeste = new Date(2026, 0, 1);

test('preco semanal e 7 diarias com 10% de desconto', () => {
    // 10 x 7 = 70, com 10% de desconto = 63
    assert.equal(calcularPrecoSemanal(10).toFixed(2), '63.00');
    assert.equal(calcularPrecoSemanal(25.5).toFixed(2), '160.65');
});

test('preco semanal de diaria zero e zero', () => {
    assert.equal(calcularPrecoSemanal(0), 0);
});

test('periodo de aluguel rejeita datas invalidas, iguais e anteriores a hoje', () => {
    assert.equal(validarPeriodoAluguel('31/02/2026', '05/03/2026', 1, hojeTeste).valido, false);
    assert.equal(validarPeriodoAluguel('02/01/2026', '02/01/2026', 1, hojeTeste).valido, false);
    assert.equal(validarPeriodoAluguel('31/12/2025', '03/01/2026', 1, hojeTeste).valido, false);
});

test('periodo de aluguel rejeita fim anterior e duracao menor que o minimo', () => {
    const invertido = validarPeriodoAluguel('05/01/2026', '03/01/2026', 1, hojeTeste);
    const curto = validarPeriodoAluguel('02/01/2026', '04/01/2026', 3, hojeTeste);

    assert.equal(invertido.valido, false);
    assert.match(invertido.mensagem, /posterior/);
    assert.equal(curto.valido, false);
    assert.match(curto.mensagem, /período mínimo/);
});

test('periodo válido normaliza datas e calcula duracao em dias', () => {
    const periodo = validarPeriodoAluguel('02/01/2026', '06/01/2026', 3, hojeTeste);

    assert.equal(periodo.valido, true);
    assert.equal(periodo.duracaoDias, 4);
});

test('valor de aluguel combina semanas anunciadas e dias restantes', () => {
    assert.equal(calcularValorAluguel(7, 50, 250), 250);
    assert.equal(calcularValorAluguel(10, 50, 250), 400);
    assert.equal(calcularValorAluguel(3, 50, 0), 150);
});

test('estimativa mensal considera 4 semanas', () => {
    // 63 por semana x 4 = 252
    assert.equal(calcularEstimativaMensal(10).toFixed(2), '252.00');
});

test('formatarMoeda usa o formato brasileiro', () => {
    // O toLocaleString coloca um espaco especial depois do R$, por isso o replace
    assert.equal(formatarMoeda(12.5).replace(/\s/g, ' '), 'R$ 12,50');
    assert.equal(formatarMoeda(1234.5).replace(/\s/g, ' '), 'R$ 1.234,50');
    assert.equal(formatarMoeda(0).replace(/\s/g, ' '), 'R$ 0,00');
});

test('existem 3 politicas de cancelamento', () => {
    const nomes = POLITICAS_CANCELAMENTO.map((politica) => politica.nome);
    assert.deepEqual(nomes, ['Flexível', 'Moderada', 'Rigorosa']);
});

test('descreverPolitica devolve o texto da politica', () => {
    assert.equal(descreverPolitica('Flexível'), 'Reembolso total até 24h antes da reserva.');
    assert.equal(descreverPolitica('Rigorosa'), 'Sem reembolso após a confirmação da reserva.');
});

test('descreverPolitica devolve undefined para politica que nao existe', () => {
    assert.equal(descreverPolitica('Qualquer'), undefined);
});
