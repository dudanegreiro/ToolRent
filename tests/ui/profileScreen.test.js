import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import ProfileScreen from '../../src/features/auth/screens/ProfileScreen';

const mockRouter = {
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
  push: jest.fn(),
  replace: jest.fn(),
};
const mockBuscarPorId = jest.fn();
const mockAtualizarPerfil = jest.fn();
const mockUpdateSession = jest.fn();

jest.mock('expo-router', () => ({
  Href: {},
  useRouter: () => mockRouter,
}));

jest.mock('@/features/auth/useSession', () => ({
  useSession: () => ({
    session: { usuarioId: '7', email: 'caio@example.test', nome: 'Caio' },
    logout: jest.fn(),
    updateSession: mockUpdateSession,
  }),
}));

jest.mock('@/features/auth/api/authHttp', () => ({
  authHttp: {
    buscarPorId: (...args) => mockBuscarPorId(...args),
    atualizar: jest.fn(),
  },
}));

jest.mock('@/features/auth/services/profileService', () => ({
  atualizarPerfil: (...args) => mockAtualizarPerfil(...args),
}));

jest.mock('@/shared/components', () => ({
  BottomNavBar: () => null,
}));

jest.mock('@expo/vector-icons', () => ({
  MaterialCommunityIcons: () => null,
}));

function profile() {
  return {
    id: 7,
    nome: 'Caio',
    telefone: '11999999999',
    email: 'caio@example.test',
  };
}

beforeEach(() => {
  mockBuscarPorId.mockResolvedValue(profile());
  mockAtualizarPerfil.mockImplementation(async (_repository, id, dados) => ({
    id,
    email: 'caio@example.test',
    ...dados,
  }));
  mockUpdateSession.mockResolvedValue(undefined);
});

test('[UI-PROFILE-01][US10/RF07/RNF04] mostra carregamento e carrega os campos do perfil', async () => {
  let resolveProfile;
  mockBuscarPorId.mockReturnValueOnce(new Promise((resolve) => {
    resolveProfile = resolve;
  }));

  render(<ProfileScreen />);

  expect(screen.getByText('Carregando perfil...')).toBeTruthy();
  resolveProfile(profile());

  expect(await screen.findByLabelText('Nome')).toHaveProp('value', 'Caio');
  expect(screen.getByLabelText('Telefone')).toHaveProp('value', '(11) 99999-9999');
});

test('[UI-PROFILE-02][US10/RNF04] informa erro ao carregar e permite tentar novamente', async () => {
  mockBuscarPorId
    .mockRejectedValueOnce(new Error('Falha ao carregar perfil.'))
    .mockResolvedValueOnce(profile());

  render(<ProfileScreen />);

  expect(await screen.findByText('Falha ao carregar perfil.')).toBeTruthy();
  fireEvent.press(screen.getByText('TENTAR NOVAMENTE'));

  expect(await screen.findByLabelText('Nome')).toBeTruthy();
  expect(mockBuscarPorId).toHaveBeenCalledTimes(2);
});

test('[UI-PROFILE-03][RF02/RF07/RNF08] mostra erros dos campos e não submete valores inválidos', async () => {
  render(<ProfileScreen />);
  const nameInput = await screen.findByLabelText('Nome');

  fireEvent.changeText(nameInput, ' ');
  fireEvent.changeText(screen.getByLabelText('Telefone'), '123');
  fireEvent.changeText(screen.getByLabelText('Nova senha opcional'), 'curta7');
  fireEvent.press(screen.getByText('SALVAR ALTERAÇÕES'));

  expect(await screen.findByText('Informe seu nome.')).toBeTruthy();
  expect(screen.getByText('Informe um telefone com DDD e 10 ou 11 dígitos.')).toBeTruthy();
  expect(screen.getByText('Use pelo menos 8 caracteres para a nova senha.')).toBeTruthy();
  expect(mockAtualizarPerfil).not.toHaveBeenCalled();
});

test('[UI-PROFILE-04][US10/RF07/RNF04] preserva os valores e mostra falha após salvar', async () => {
  const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockAtualizarPerfil.mockRejectedValueOnce(new Error('Servidor indisponível.'));

  render(<ProfileScreen />);
  const nameInput = await screen.findByLabelText('Nome');
  fireEvent.changeText(nameInput, 'Nome editado');
  fireEvent.changeText(screen.getByLabelText('Telefone'), '11988887777');
  fireEvent.press(screen.getByText('SALVAR ALTERAÇÕES'));

  await waitFor(() => {
    expect(alertSpy).toHaveBeenCalledWith('Erro ao salvar', 'Servidor indisponível.');
  });
  expect(screen.getByLabelText('Nome')).toHaveProp('value', 'Nome editado');
  expect(screen.getByLabelText('Telefone')).toHaveProp('value', '(11) 98888-7777');
  alertSpy.mockRestore();
});

test('[UI-PROFILE-05][US10/RF07/RNF04] mostra confirmação após salvar perfil com sucesso', async () => {
  const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

  render(<ProfileScreen />);
  const nameInput = await screen.findByLabelText('Nome');
  fireEvent.changeText(nameInput, 'Novo nome');
  fireEvent.press(screen.getByText('SALVAR ALTERAÇÕES'));

  await waitFor(() => {
    expect(alertSpy).toHaveBeenCalledWith(
      'Perfil atualizado',
      'Suas informações foram salvas com sucesso.',
    );
  });
  expect(mockUpdateSession).toHaveBeenCalled();
  alertSpy.mockRestore();
});
