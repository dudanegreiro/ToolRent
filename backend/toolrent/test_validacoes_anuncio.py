from decimal import Decimal

from django.test import SimpleTestCase

from toolrent.validacoes import (
    RegraViolada,
    calcular_preco_semanal,
    validar_campos_ferramenta,
    validar_foto_ids,
)


class ValidacoesAnuncioTest(SimpleTestCase):
    def dados_validos(self):
        return {
            'nome': 'Furadeira',
            'marca': 'Bosch',
            'modelo': 'GSB',
            'estado_conservacao': 'Bom',
            'descricao': 'Furadeira em bom estado.',
            'itens_inclusos': 'Maleta',
            'preco_diaria': 12.34,
            'preco_semanal': 999,
            'periodo_minimo': 3,
            'exige_caucao': False,
            'politica_cancelamento': 'Moderada',
            'endereco': 'Rua 1',
            'bairro': 'Centro',
            'cidade': 'Palmas',
        }

    def test_normaliza_campos_e_calcula_semanal_a_partir_da_diaria(self):
        campos = self.dados_validos()
        campos['nome'] = ' Furadeira '

        resultado = validar_campos_ferramenta(campos)

        self.assertEqual(resultado['nome'], 'Furadeira')
        self.assertEqual(resultado['preco_semanal'], Decimal('77.74'))

    def test_rejeita_campos_obrigatorios_e_estado_desconhecido(self):
        for campo, valor in (
            ('marca', '   '),
            ('endereco', ''),
            ('estado_conservacao', 'Danificado'),
        ):
            with self.subTest(campo=campo):
                campos = self.dados_validos()
                campos[campo] = valor
                with self.assertRaises(RegraViolada):
                    validar_campos_ferramenta(campos)

    def test_rejeita_diaria_e_periodo_invalidos(self):
        for campo, valor in (
            ('preco_diaria', 0),
            ('preco_diaria', float('inf')),
            ('preco_diaria', 10.123),
            ('periodo_minimo', 2),
        ):
            with self.subTest(campo=campo, valor=valor):
                campos = self.dados_validos()
                campos[campo] = valor
                with self.assertRaises(RegraViolada):
                    validar_campos_ferramenta(campos)

    def test_rejeita_caucao_e_politica_de_cancelamento_invalidas(self):
        for campo, valor in (
            ('exige_caucao', 'sim'),
            ('politica_cancelamento', 'Sem devolução'),
        ):
            with self.subTest(campo=campo):
                campos = self.dados_validos()
                campos[campo] = valor
                with self.assertRaises(RegraViolada):
                    validar_campos_ferramenta(campos)

    def test_valida_lista_de_fotos_com_limite_e_sem_duplicatas(self):
        self.assertEqual(validar_foto_ids([1, 2]), [1, 2])

        for foto_ids in ([], [1] * 7, [1, 1], [0], [True]):
            with self.subTest(foto_ids=foto_ids):
                with self.assertRaises(RegraViolada):
                    validar_foto_ids(foto_ids)

    def test_calcula_preco_semanal_com_duas_casas_decimais(self):
        self.assertEqual(calcular_preco_semanal(20), Decimal('126.00'))
