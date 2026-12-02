import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import ConversaAluguelScreen from '../../src/features/alugueis/screens/ConversaAluguelScreen';

const mockRouter = {
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
  push: jest.fn(),
  replace: jest.fn(),
};
const mockListar = jest.fn();
const mockListarAlugueis = jest.fn();
const mockEnviar = jest.fn();
const mockReenviar = jest.fn();

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: '31', ferramenta_nome: 'Furadeira' }),
  useRouter: () => mockRouter,
}));

jest.mock('@/features/auth/hooks/useSession', () => ({
  useSession: () => ({ session: { usuarioId: '8' } }),
}));

jest.mock('@/features/alugueis/api/conversaHttp', () => ({
  conversaHttp: {
    listar: (...args) => mockListar(...args),
    enviar: (...args) => mockEnviar(...args),
    reenviar: (...args) => mockReenviar(...args),
  },
}));

jest.mock('@/features/alugueis/api/aluguelHttp', () => ({
  aluguelHttp: {
    listar: (...args) => mockListarAlugueis(...args),
  },
}));

jest.mock('@expo/vector-icons', () => ({
  MaterialCommunityIcons: () => null,
}));

beforeEach(() => {
  mockListarAlugueis.mockResolvedValue([{ id: 31, status: 'SOLICITADO' }]);
  mockListar.mockResolvedValue([]);
  mockEnviar.mockImplementation(async (_aluguelId, payload) => ({
    id: 41,
    aluguel_id: 31,
    data: '2026-12-01T10:00:00Z',
    mensagem: payload.mensagem,
    tipo: payload.tipo,
    valor_proposto: payload.valor_proposto ?? null,
    usuario_id: 8,
    usuario_nome: 'Caio',
    destinatario_id: 3,
    destinatario_nome: 'Locador',
  }));
});

test('[UI-CONVERSATION-01][US34/RF35/RNF04] apresenta carregamento antes de exibir histórico', async () => {
  let resolveMessages;
  mockListar.mockReturnValueOnce(new Promise((resolve) => {
    resolveMessages = resolve;
  }));

  render(<ConversaAluguelScreen />);

  expect(screen.getByText('Carregando conversa...')).toBeTruthy();
  resolveMessages([]);

  expect(await screen.findByText('Inicie a conversa')).toBeTruthy();
});

test('[UI-CONVERSATION-02][US34/RF35/RNF04] apresenta erro de leitura e permite retry', async () => {
  mockListar
    .mockRejectedValueOnce(new Error('Falha ao carregar conversa.'))
    .mockResolvedValueOnce([]);

  render(<ConversaAluguelScreen />);

  expect(await screen.findByText('Falha ao carregar conversa.')).toBeTruthy();
  fireEvent.press(screen.getByText('Tentar novamente'));

  expect(await screen.findByText('Inicie a conversa')).toBeTruthy();
  expect(mockListar).toHaveBeenCalledTimes(2);
});

test('[UI-CONVERSATION-03][US34/RF35/RNF04] preserva mensagem digitada e mostra erro após falha de envio', async () => {
  mockEnviar.mockRejectedValueOnce(new Error('Servidor indisponível.'));
  render(<ConversaAluguelScreen />);
  await screen.findByText('Inicie a conversa');

  const input = screen.getByLabelText('Texto da mensagem ou proposta');
  fireEvent.changeText(input, 'Tenho interesse na ferramenta.');
  fireEvent.press(screen.getByText('Enviar mensagem'));

  expect(await screen.findByText('Servidor indisponível.')).toBeTruthy();
  expect(input).toHaveProp('value', 'Tenho interesse na ferramenta.');
});

test('[UI-CONVERSATION-04][US34/RF35/RNF04] mostra mensagem confirmada e limpa o campo após sucesso', async () => {
  render(<ConversaAluguelScreen />);
  await screen.findByText('Inicie a conversa');

  const input = screen.getByLabelText('Texto da mensagem ou proposta');
  fireEvent.changeText(input, 'Tenho interesse na ferramenta.');
  fireEvent.press(screen.getByText('Enviar mensagem'));

  expect(await screen.findByText('Mensagem enviada.')).toBeTruthy();
  expect(screen.getByText('Tenho interesse na ferramenta.')).toBeTruthy();
  expect(input).toHaveProp('value', '');
});

test('[UI-CONVERSATION-05][US13/RNF09/RNF10] botão voltar retorna à tela anterior', async () => {
  render(<ConversaAluguelScreen />);

  fireEvent.press(screen.getByLabelText('Voltar'));

  await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
});
