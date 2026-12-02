import json
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from threading import Barrier

from django.contrib.auth.hashers import make_password
from django.core import signing
from django.db import close_old_connections
from django.test import Client, TransactionTestCase, skipUnlessDBFeature

from toolrent.models import Aluguel, Categoria, Ferramenta, Usuario


@skipUnlessDBFeature('has_select_for_update')
class AluguelConcorrenciaAPITest(TransactionTestCase):
    session_salt = 'toolrent.api-session'

    def setUp(self):
        self.locador = Usuario.objects.create(
            nome='Locador',
            email='locador@email.com',
            senha=make_password('senha-segura-123'),
            telefone='11999999999',
            data_cadastro='2024-01-01',
        )
        self.locatarios = [
            Usuario.objects.create(
                nome=f'Locatário {indice}',
                email=f'locatario{indice}@email.com',
                senha=make_password('senha-segura-123'),
                telefone=f'1199999999{indice}',
                data_cadastro='2024-01-01',
            )
            for indice in (1, 2)
        ]
        categoria = Categoria.objects.create(
            nome='Furadeiras',
            descricao='Ferramentas elétricas',
        )
        self.ferramenta = Ferramenta.objects.create(
            nome='Furadeira',
            marca='Bosch',
            modelo='GSR',
            estado_conservacao='Usado',
            descricao='Boa',
            preco_diaria=50,
            preco_semanal=250,
            disponibilidade=True,
            data_cadastro='2024-01-01',
            usuario=self.locador,
            categoria=categoria,
        )
        self.inicio = date.today() + timedelta(days=3)

    def enviar_solicitacao(self, locatario, barreira):
        close_old_connections()
        try:
            barreira.wait(timeout=10)
            token = signing.dumps(
                {'usuario_id': locatario.id},
                salt=self.session_salt,
            )
            return Client().post(
                '/api/alugueis',
                data=json.dumps({
                    'ferramenta_id': self.ferramenta.id,
                    'data_inicio': self.inicio.isoformat(),
                    'data_fim': (self.inicio + timedelta(days=2)).isoformat(),
                }),
                content_type='application/json',
                HTTP_AUTHORIZATION=f'Bearer {token}',
            )
        finally:
            close_old_connections()

    def test_duas_solicitacoes_concorrentes_no_mesmo_periodo_criam_apenas_um_aluguel(self):
        barreira = Barrier(2)
        with ThreadPoolExecutor(max_workers=2) as executor:
            respostas = list(executor.map(
                lambda locatario: self.enviar_solicitacao(locatario, barreira),
                self.locatarios,
            ))

        self.assertCountEqual([resposta.status_code for resposta in respostas], [200, 400])
        self.assertEqual(Aluguel.objects.filter(ferramenta=self.ferramenta).count(), 1)
