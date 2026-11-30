import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  validarCampoPerfil,
  validarNomePerfil,
  validarSenhaPerfil,
  validarTelefonePerfil,
} from '../src/features/auth/domain/profileValidation.ts';

test('nome obrigatório é validado depois de remover espaços', () => {
  assert.equal(validarNomePerfil('   '), 'Informe seu nome.');
  assert.equal(validarNomePerfil(' Caio '), '');
  assert.notEqual(validarNomePerfil('a'.repeat(101)), '');
  assert.equal(validarCampoPerfil('nome', ''), 'Informe seu nome.');
});

test('telefone exige DDD e 10 ou 11 dígitos', () => {
  assert.notEqual(validarTelefonePerfil('119999'), '');
  assert.equal(validarTelefonePerfil('(11) 99999-9999'), '');
  assert.equal(validarTelefonePerfil('1199999999'), '');
  assert.notEqual(validarTelefonePerfil('119999999999'), '');
});

test('senha opcional só é validada quando informada', () => {
  assert.equal(validarSenhaPerfil(''), '');
  assert.equal(validarSenhaPerfil('   '), '');
  assert.notEqual(validarSenhaPerfil('curta7'), '');
  assert.equal(validarSenhaPerfil('senha123'), '');
});
