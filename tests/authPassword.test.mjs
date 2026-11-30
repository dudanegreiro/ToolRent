import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  getPasswordGuidance,
  isEmailValid,
} from '../src/features/auth/domain/passwordValidation.ts';

test('rejeita e-mails sem formato válido', () => {
  assert.equal(isEmailValid('usuario'), false);
  assert.equal(isEmailValid('usuario@'), false);
  assert.equal(isEmailValid('@email.com'), false);
});

test('aceita e-mail válido', () => {
  assert.equal(isEmailValid(' usuario@email.com '), true);
});

test('orienta sobre nova senha obrigatória e curta', () => {
  assert.equal(getPasswordGuidance(''), 'A nova senha é obrigatória.');
  assert.equal(getPasswordGuidance('1234567'), 'Use pelo menos 8 caracteres.');
});

test('aceita nova senha com 8 caracteres', () => {
  assert.equal(getPasswordGuidance('12345678'), '');
});
