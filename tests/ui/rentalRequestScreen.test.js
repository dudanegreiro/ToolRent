import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import SolicitarAluguelScreen from '../../src/features/alugueis/screens/SolicitarAluguelScreen';

const mockRouter = {
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
  push: jest.fn(),
  replace: jest.fn(),
};
const mockObterFerramenta = jest.fn();
const mockSolicitarAluguel = jest.fn();

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: '12' }),
  useRouter: () => mockRouter,
}));

jest.mock('@/features/auth/hooks/useSession', () => ({
  useSession: () => ({ session: { usuarioId: '8' } }),
}));

jest.mock('@/features/ferramentas/api/ferramentaHttp', () => ({
  ferramentaHttp: {
    obter: (...args) => mockObterFerramenta(...args),
  },
}));

jest.mock('@/features/alugueis/api/aluguelHttp', () => ({
  aluguelHttp: {
    solicitar: (...args) => mockSolicitarAluguel(...args),
  },
}));

jest.mock('@expo/vector-icons', () => ({
  MaterialCommunityIcons: () => null,
}));

function tool() {
  return {
    id: 12,
    nome: 'Furadeira',
    usuario_id: 3,
    preco_diaria: 20,
    preco_semanal: 126,
    periodo_minimo: 1,
    disponibilidade: true,
  };
}

function validFutureDates() {
  const start = new Date();
  start.setDate(start.getDate() + 5);
  const end = new Date(start);
  end.setDate(end.getDate() + 2);
  const format = (date) => [
    String(date.getDate()).padStart(2, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    date.getFullYear(),
  ].join('/');
  return { start: format(start), end: format(end) };
}

beforeEach(() => {
  mockObterFerramenta.mockResolvedValue(tool());
  mockSolicitarAluguel.mockResolvedValue({ id: 31 });
});

test('[UI-RENTAL-01][US26/RF25/RF26/RNF04] mostra carregamento e detalhes da ferramenta', async () => {
  let resolveTool;
  mockObterFerramenta.mockReturnValueOnce(new Promise((resolve) => {
    resolveTool = resolve;
  }));

  render(<SolicitarAluguelScreen />);

  expect(screen.getByText('Carregando ferramenta...')).toBeTruthy();
  resolveTool(tool());

  expect(await screen.findByText('Furadeira')).toBeTruthy();
  expect(screen.getByLabelText('Data de início do aluguel')).toBeTruthy();
});

test('[UI-RENTAL-02][US26/RNF04] mostra erro de carregamento e retry recupera a tela', async () => {
  mockObterFerramenta
    .mockRejectedValueOnce(new Error('Falha ao carregar ferramenta.'))
    .mockResolvedValueOnce(tool());

  render(<SolicitarAluguelScreen />);

  expect(await screen.findByText('Falha ao carregar ferramenta.')).toBeTruthy();
  fireEvent.press(screen.getByText('Tentar novamente'));

  expect(await screen.findByText('Furadeira')).toBeTruthy();
  expect(mockObterFerramenta).toHaveBeenCalledTimes(2);
});

test('[UI-RENTAL-03][RF26/RF28/RNF08] exibe erro de período inválido e não envia solicitação', async () => {
  render(<SolicitarAluguelScreen />);
  await screen.findByText('Furadeira');
  const { start } = validFutureDates();
  fireEvent.changeText(screen.getByLabelText('Data de início do aluguel'), start);
  fireEvent.changeText(screen.getByLabelText('Data de devolução do aluguel'), start);
  fireEvent.press(screen.getByText('Enviar solicitação'));

  expect(await screen.findByText('A data de término deve ser posterior à data de início.')).toBeTruthy();
  expect(mockSolicitarAluguel).not.toHaveBeenCalled();
});

test('[UI-RENTAL-04][US26/RF26/RNF04] mantém datas e informa erro quando o envio falha', async () => {
  mockSolicitarAluguel.mockRejectedValueOnce(new Error('Servidor indisponível.'));
  render(<SolicitarAluguelScreen />);
  await screen.findByText('Furadeira');

  const start = screen.getByLabelText('Data de início do aluguel');
  const end = screen.getByLabelText('Data de devolução do aluguel');
  const dates = validFutureDates();
  fireEvent.changeText(start, dates.start);
  fireEvent.changeText(end, dates.end);
  fireEvent.press(screen.getByText('Enviar solicitação'));

  expect(await screen.findByText('Servidor indisponível.')).toBeTruthy();
  expect(start).toHaveProp('value', dates.start);
  expect(end).toHaveProp('value', dates.end);
});

test('[UI-RENTAL-05][US26/RF26/RNF04] confirma envio bem-sucedido e impede duplicação', async () => {
  render(<SolicitarAluguelScreen />);
  await screen.findByText('Furadeira');
  const dates = validFutureDates();
  fireEvent.changeText(screen.getByLabelText('Data de início do aluguel'), dates.start);
  fireEvent.changeText(screen.getByLabelText('Data de devolução do aluguel'), dates.end);
  fireEvent.press(screen.getByText('Enviar solicitação'));

  expect(await screen.findByText('Solicitação enviada com sucesso.')).toBeTruthy();
  expect(screen.getByText('Solicitação enviada')).toBeDisabled();
  expect(mockSolicitarAluguel).toHaveBeenCalledTimes(1);
});

test('[UI-RENTAL-06][US13/RNF09/RNF10] botão voltar usa navegação de retorno', async () => {
  render(<SolicitarAluguelScreen />);

  fireEvent.press(screen.getByLabelText('Voltar'));

  await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
});
