from datetime import date

from django.contrib.auth.hashers import check_password, make_password
from django.db import IntegrityError, transaction
from django.db.models import ProtectedError
from django.test import TestCase

from toolrent.auth import criar_token
from toolrent.models import (
    Aluguel,
    Avaliacao,
    Categoria,
    Ferramenta,
    Localizacao,
    Usuario,
)


class BaseIntegracaoTest(TestCase):
    def setUp(self):
        self.usuario = self.criar_usuario('ana@example.com', '123.456.789-09')
        self.outro_usuario = self.criar_usuario('beto@example.com', '987.654.321-00')
        self.categoria = Categoria.objects.create(nome='Furadeiras', descricao='Elétricas')
        self.ferramenta = Ferramenta.objects.create(
            nome='Furadeira',
            marca='Bosch',
            modelo='GSR',
            estado_conservacao='Novo',
            descricao='Em bom estado',
            preco_diaria=50,
            preco_semanal=250,
            periodo_minimo=1,
            disponibilidade=True,
            data_cadastro=date(2026, 1, 1),
            usuario=self.usuario,
            categoria=self.categoria,
        )
        self.autorizacao = self.headers(self.usuario)

    @staticmethod
    def criar_usuario(email, cpf):
        return Usuario.objects.create(
            nome='Ana',
            email=email,
            cpf=cpf,
            senha=make_password('senha-segura-123'),
            telefone='63999999999',
            data_cadastro=date(2026, 1, 1),
        )

    @staticmethod
    def headers(usuario):
        token, _ = criar_token(usuario)
        return {'HTTP_AUTHORIZATION': f'Bearer {token}'}


class IntegracaoApiTest(BaseIntegracaoTest):
    def test_perfil_usa_a_identidade_do_token_e_exige_autenticacao(self):
        sem_token = self.client.get('/api/usuarios/me')
        perfil = self.client.get('/api/usuarios/me', **self.autorizacao)
        antigo = self.client.get(f'/api/usuarios/{self.usuario.id}', **self.autorizacao)
        lista = self.client.get('/api/usuarios', **self.autorizacao)

        self.assertEqual(sem_token.status_code, 401)
        self.assertEqual(perfil.status_code, 200)
        self.assertEqual(perfil.json()['id'], self.usuario.id)
        self.assertNotIn('senha', perfil.json())
        self.assertEqual(antigo.status_code, 404)
        self.assertEqual(lista.status_code, 405)

    def test_perfil_valida_e_persiste_alteracoes_e_exige_senha_atual(self):
        sem_senha_atual = self.client.patch(
            '/api/usuarios/me',
            data={'nome': 'Outro Nome', 'senha': 'nova-senha-123'},
            content_type='application/json',
            **self.autorizacao,
        )
        self.assertEqual(sem_senha_atual.status_code, 400)
        self.usuario.refresh_from_db()
        self.assertEqual(self.usuario.nome, 'Ana')

        resposta = self.client.patch(
            '/api/usuarios/me',
            data={
                'nome': '  Maria  ',
                'telefone': '(63) 98888-7777',
                'senha': 'nova-senha-123',
                'senha_atual': 'senha-segura-123',
            },
            content_type='application/json',
            **self.autorizacao,
        )

        self.assertEqual(resposta.status_code, 200)
        self.assertEqual(resposta.json()['nome'], 'Maria')
        self.assertEqual(resposta.json()['telefone'], '63988887777')
        self.usuario.refresh_from_db()
        self.assertTrue(check_password('nova-senha-123', self.usuario.senha))

    def test_cadastro_normaliza_documento_telefone_e_rejeita_dados_invalidos(self):
        cpf_existente_sem_mascara = self.client.post(
            '/api/usuarios',
            data={
                'nome': 'Pessoa Duplicada',
                'email': 'duplicada@example.com',
                'cpf': '12345678909',
                'senha': 'senha-segura-123',
                'telefone': '63999998888',
            },
            content_type='application/json',
        )
        self.assertEqual(cpf_existente_sem_mascara.status_code, 400)

        resposta = self.client.post(
            '/api/usuarios',
            data={
                'nome': '  Nova Pessoa ',
                'email': 'NOVA@example.com',
                'cpf': '111.222.333-44',
                'senha': 'senha-segura-123',
                'telefone': '(63) 99999-8888',
            },
            content_type='application/json',
        )
        self.assertEqual(resposta.status_code, 200)
        self.assertEqual(resposta.json()['cpf'], '11122233344')
        self.assertEqual(resposta.json()['telefone'], '63999998888')

        duplicado = self.client.post(
            '/api/usuarios',
            data={
                'nome': 'Outra Pessoa',
                'email': 'outra@example.com',
                'cpf': '11122233344',
                'senha': 'senha-segura-123',
                'telefone': '63999998888',
            },
            content_type='application/json',
        )
        self.assertEqual(duplicado.status_code, 400)

    def test_edicao_de_anuncio_e_validada_antes_de_gravar_e_sincroniza_localizacao(self):
        resposta = self.client.patch(
            f'/api/ferramentas/{self.ferramenta.id}',
            data={'cidade': 'Gurupi', 'bairro': 'Centro', 'entrega': True},
            content_type='application/json',
            **self.autorizacao,
        )
        self.assertEqual(resposta.status_code, 200)
        localizacao = Localizacao.objects.get(ferramenta=self.ferramenta)
        self.assertEqual((localizacao.cidade, localizacao.bairro), ('Gurupi', 'Centro'))
        self.assertTrue(localizacao.entrega)

        invalido = self.client.patch(
            f'/api/ferramentas/{self.ferramenta.id}',
            data={'nome': 'Nome que não deve ser salvo', 'preco_diaria': 0},
            content_type='application/json',
            **self.autorizacao,
        )
        self.assertEqual(invalido.status_code, 400)
        self.ferramenta.refresh_from_db()
        self.assertEqual(self.ferramenta.nome, 'Furadeira')

    def test_anuncio_com_aluguel_nao_pode_ser_excluido(self):
        Aluguel.objects.create(
            ferramenta=self.ferramenta,
            locatario=self.outro_usuario,
            data_inicio=date(2026, 2, 1),
            data_fim=date(2026, 2, 3),
            valor_total=100,
        )
        resposta = self.client.delete(
            f'/api/ferramentas/{self.ferramenta.id}',
            **self.autorizacao,
        )

        self.assertEqual(resposta.status_code, 409)
        self.assertTrue(Ferramenta.objects.filter(id=self.ferramenta.id).exists())


class IntegridadeModeloTest(BaseIntegracaoTest):
    def test_constraints_recusam_periodos_e_precos_invalidos(self):
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Ferramenta.objects.create(
                    nome='Inválida',
                    marca='Marca',
                    modelo='Modelo',
                    estado_conservacao='Novo',
                    descricao='Descrição',
                    preco_diaria=0,
                    preco_semanal=10,
                    periodo_minimo=1,
                    disponibilidade=True,
                    data_cadastro=date(2026, 1, 1),
                    usuario=self.usuario,
                    categoria=self.categoria,
                )

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Aluguel.objects.create(
                    ferramenta=self.ferramenta,
                    locatario=self.outro_usuario,
                    data_inicio=date(2026, 2, 4),
                    data_fim=date(2026, 2, 3),
                    valor_total=100,
                )

    def test_aluguel_protege_ferramenta_e_partes_podem_avaliar(self):
        aluguel = Aluguel.objects.create(
            ferramenta=self.ferramenta,
            locatario=self.outro_usuario,
            data_inicio=date(2026, 2, 1),
            data_fim=date(2026, 2, 3),
            valor_total=100,
        )
        self.assertEqual(aluguel.status, Aluguel.Status.SOLICITADO)
        with self.assertRaises(ProtectedError):
            self.ferramenta.delete()

        Avaliacao.objects.create(aluguel=aluguel, avaliador=self.usuario, nota=5)
        Avaliacao.objects.create(aluguel=aluguel, avaliador=self.outro_usuario, nota=4)
        self.assertEqual(aluguel.avaliacoes.count(), 2)

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Avaliacao.objects.create(aluguel=aluguel, avaliador=self.usuario, nota=3)

    def test_localizacao_e_unica_por_ferramenta(self):
        Localizacao.objects.create(
            ferramenta=self.ferramenta,
            cidade='Palmas',
            bairro='Centro',
        )
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Localizacao.objects.create(
                    ferramenta=self.ferramenta,
                    cidade='Gurupi',
                    bairro='Norte',
                )
