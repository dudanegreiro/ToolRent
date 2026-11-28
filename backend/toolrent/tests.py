from django.test import TestCase

from toolrent.models import Categoria, Ferramenta, Usuario


class FerramentaUpdateAPITest(TestCase):
    def setUp(self):
        self.usuario = Usuario.objects.create(
            nome='Teste',
            email='teste@email.com',
            cpf='123.456.789-09',
            senha='hashed',
            telefone='11999999999',
            data_cadastro='2024-01-01',
        )
        self.categoria = Categoria.objects.create(
            nome='Furadeiras',
            descricao='Ferramentas elétricas',
        )
        self.ferramenta = Ferramenta.objects.create(
            nome='Furadeira',
            marca='Bosch',
            modelo='GSR',
            estado_conservacao='Usado',
            descricao='Boa',
            itens_inclusos='Carregador',
            preco_diaria=50,
            preco_semanal=250,
            periodo_minimo=1,
            exige_caucao=False,
            politica_cancelamento='Moderada',
            entrega=False,
            disponibilidade=True,
            data_cadastro='2024-01-01',
            usuario=self.usuario,
            categoria=self.categoria,
        )

    def test_patch_ferramenta_updates_entrega_and_disponibilidade(self):
        response = self.client.patch(
            f'/api/ferramentas/{self.ferramenta.id}',
            data={
                'entrega': True,
                'disponibilidade': False,
            },
            content_type='application/json',
        )

        self.assertEqual(response.status_code, 200)
        self.ferramenta.refresh_from_db()
        self.assertTrue(self.ferramenta.entrega)
        self.assertFalse(self.ferramenta.disponibilidade)

    def test_obter_ferramenta_por_id_retorna_detalhes_e_galeria(self):
        self.ferramenta.fotos.create(url='https://example.com/furadeira.jpg')

        response = self.client.get(f'/api/ferramentas/{self.ferramenta.id}')

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body['id'], self.ferramenta.id)
        self.assertEqual(body['usuario_id'], self.usuario.id)
        self.assertEqual(body['fotos'], [
            {'id': self.ferramenta.fotos.get().id, 'url': 'https://example.com/furadeira.jpg'},
        ])

    def test_obter_ferramenta_inexistente_retorna_nao_encontrado(self):
        response = self.client.get('/api/ferramentas/99999')

        self.assertEqual(response.status_code, 404)

    def test_listar_ferramentas_aplica_filtros_texto_preco_disponibilidade(self):
        segunda = Ferramenta.objects.create(
            nome='Serra',
            marca='Makita',
            modelo='HS7600',
            estado_conservacao='Novo',
            descricao='Serra circular',
            itens_inclusos='',
            preco_diaria=80,
            preco_semanal=400,
            periodo_minimo=1,
            exige_caucao=False,
            politica_cancelamento='Flexível',
            entrega=False,
            disponibilidade=False,
            data_cadastro='2024-01-01',
            usuario=self.usuario,
            categoria=self.categoria,
        )

        response = self.client.get(
            '/api/ferramentas',
            {
                'texto': 'makita',
                'categoria_id': self.categoria.id,
                'disponibilidade': 'false',
                'preco_min': '70',
                'preco_max': '90',
                'ordenar': 'menor',
            },
        )

        self.assertEqual(response.status_code, 200)
        ids = [item['id'] for item in response.json()]
        self.assertEqual(ids, [segunda.id])

    def test_listar_ferramentas_rejeita_faixa_invalida(self):
        response = self.client.get(
            '/api/ferramentas',
            {'preco_min': '100', 'preco_max': '50'},
        )

        self.assertEqual(response.status_code, 400)

    def test_listar_ferramentas_rejeita_preco_negativo(self):
        response = self.client.get(
            '/api/ferramentas',
            {'preco_min': '-1'},
        )

        self.assertEqual(response.status_code, 400)

    def test_listar_ferramentas_rejeita_categoria_e_ordenacao_invalidas(self):
        categoria_invalida = self.client.get(
            '/api/ferramentas',
            {'categoria_id': '-1'},
        )
        ordenacao_invalida = self.client.get(
            '/api/ferramentas',
            {'ordenar': 'desconhecida'},
        )

        self.assertEqual(categoria_invalida.status_code, 400)
        self.assertEqual(ordenacao_invalida.status_code, 400)


class CategoriaAPITest(TestCase):
    def test_listar_categorias_retorna_categorias_ordenaveis_pelo_cliente(self):
        Categoria.objects.create(
            nome='Furadeiras',
            descricao='Ferramentas elétricas',
        )
        Categoria.objects.create(
            nome='Jardinagem',
            descricao='Equipamentos de jardim',
        )

        response = self.client.get('/api/categorias')

        self.assertEqual(response.status_code, 200)
        nomes = [categoria['nome'] for categoria in response.json()]
        self.assertIn('Furadeiras', nomes)
        self.assertIn('Jardinagem', nomes)

    def test_listar_categorias_retorna_lista_vazia_quando_nao_houver_categorias(self):
        Categoria.objects.all().delete()
        response = self.client.get('/api/categorias')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), [])
