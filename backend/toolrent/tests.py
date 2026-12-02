from datetime import date, timedelta

from django.contrib.auth.hashers import make_password
from django.core import signing
from django.test import TestCase

from toolrent.models import Aluguel, Avaliacao, Categoria, Favorito, Ferramenta, Localizacao, Negociacao, Usuario


class FerramentaUpdateAPITest(TestCase):
    session_salt = 'toolrent.api-session'

    def setUp(self):
        self.usuario = Usuario.objects.create(
            nome='Teste',
            email='teste@email.com',
            cpf='123.456.789-09',
            senha=make_password('senha-segura-123'),
            telefone='11999999999',
            data_cadastro='2024-01-01',
        )
        self.outro_usuario = Usuario.objects.create(
            nome='Outro',
            email='outro@email.com',
            cpf='987.654.321-00',
            senha=make_password('outra-senha-123'),
            telefone='11988888888',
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
        self.ferramenta_de_outro = Ferramenta.objects.create(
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
            disponibilidade=True,
            data_cadastro='2024-01-01',
            usuario=self.outro_usuario,
            categoria=self.categoria,
        )

    def authorization_for(self, usuario):
        token = signing.dumps(
            {'usuario_id': usuario.id},
            salt=self.session_salt,
        )
        return {'HTTP_AUTHORIZATION': f'Bearer {token}'}

    def test_patch_ferramenta_updates_entrega_and_disponibilidade(self):
        response = self.client.patch(
            f'/api/ferramentas/{self.ferramenta.id}',
            data={
                'entrega': True,
                'disponibilidade': False,
            },
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(response.status_code, 200)
        self.ferramenta.refresh_from_db()
        self.assertTrue(self.ferramenta.entrega)
        self.assertFalse(self.ferramenta.disponibilidade)

    def test_listar_minhas_ferramentas_requer_sessao_autenticada(self):
        response = self.client.get('/api/minhas-ferramentas')

        self.assertEqual(response.status_code, 401)

    def test_listar_minhas_ferramentas_nao_inclui_ferramentas_de_outros_usuarios(self):
        response = self.client.get(
            '/api/minhas-ferramentas',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [item['id'] for item in response.json()],
            [self.ferramenta.id],
        )
        self.assertNotIn(self.ferramenta_de_outro.id, [item['id'] for item in response.json()])

    def test_login_emite_token_aceito_pelo_endpoint_de_ferramentas_proprias(self):
        login = self.client.post(
            '/api/login',
            data={'email': self.usuario.email, 'senha': 'senha-segura-123'},
            content_type='application/json',
        )

        self.assertEqual(login.status_code, 200)
        token = login.json()['token']
        response = self.client.get(
            '/api/minhas-ferramentas',
            HTTP_AUTHORIZATION=f'Bearer {token}',
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual([item['id'] for item in response.json()], [self.ferramenta.id])

    def test_endpoints_de_usuario_exigem_sessao_e_isolam_os_dados(self):
        sem_sessao_lista = self.client.get('/api/usuarios')
        sem_sessao_perfil = self.client.get(f'/api/usuarios/{self.usuario.id}')
        sem_sessao_atualizacao = self.client.patch(
            f'/api/usuarios/{self.usuario.id}',
            data={'nome': 'Alterado sem sessão'},
            content_type='application/json',
        )
        perfil_proprio = self.client.get(
            f'/api/usuarios/{self.usuario.id}',
            **self.authorization_for(self.usuario),
        )
        perfil_de_terceiro = self.client.get(
            f'/api/usuarios/{self.outro_usuario.id}',
            **self.authorization_for(self.usuario),
        )
        lista_autenticada = self.client.get(
            '/api/usuarios',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(sem_sessao_lista.status_code, 401)
        self.assertEqual(sem_sessao_perfil.status_code, 401)
        self.assertEqual(sem_sessao_atualizacao.status_code, 401)
        self.assertEqual(perfil_proprio.status_code, 200)
        self.assertEqual(perfil_de_terceiro.status_code, 404)
        self.assertEqual([item['id'] for item in lista_autenticada.json()], [self.usuario.id])
        self.usuario.refresh_from_db()
        self.assertEqual(self.usuario.nome, 'Teste')

    def test_upload_de_foto_exige_sessao(self):
        response = self.client.post('/api/fotos')
        self.assertEqual(response.status_code, 401)

    def test_favoritos_exigem_sessao(self):
        listar = self.client.get('/api/favoritos')
        adicionar = self.client.put(f'/api/favoritos/{self.ferramenta.id}')
        remover = self.client.delete(f'/api/favoritos/{self.ferramenta.id}')

        self.assertEqual(listar.status_code, 401)
        self.assertEqual(adicionar.status_code, 401)
        self.assertEqual(remover.status_code, 401)

    def test_favoritos_sao_persistidos_idempotentes_e_isolados_por_usuario(self):
        headers = self.authorization_for(self.usuario)
        primeira_adicao = self.client.put(f'/api/favoritos/{self.ferramenta_de_outro.id}', **headers)
        segunda_adicao = self.client.put(f'/api/favoritos/{self.ferramenta_de_outro.id}', **headers)
        lista_propria = self.client.get('/api/favoritos', **headers)
        lista_de_terceiro = self.client.get(
            '/api/favoritos',
            **self.authorization_for(self.outro_usuario),
        )

        self.assertEqual(primeira_adicao.status_code, 200)
        self.assertEqual(segunda_adicao.status_code, 200)
        self.assertEqual(
            lista_propria.json(),
            [{'ferramenta_id': self.ferramenta_de_outro.id}],
        )
        self.assertEqual(lista_de_terceiro.json(), [])
        self.assertEqual(Favorito.objects.count(), 1)

        remocao = self.client.delete(
            f'/api/favoritos/{self.ferramenta_de_outro.id}',
            **headers,
        )
        remocao_repetida = self.client.delete(
            f'/api/favoritos/{self.ferramenta_de_outro.id}',
            **headers,
        )

        self.assertEqual(remocao.status_code, 200)
        self.assertEqual(remocao_repetida.status_code, 200)
        self.assertFalse(Favorito.objects.exists())

    def test_listagem_publica_exibe_bairro_e_cidade_sem_expor_endereco(self):
        Localizacao.objects.create(
            endereco='Rua de teste, 123',
            bairro='Centro',
            cidade='São Paulo',
            ferramenta=self.ferramenta_de_outro,
        )

        response = self.client.get('/api/ferramentas')

        self.assertEqual(response.status_code, 200)
        tool = next(item for item in response.json() if item['id'] == self.ferramenta_de_outro.id)
        self.assertEqual(tool['bairro'], 'Centro')
        self.assertEqual(tool['cidade'], 'São Paulo')
        self.assertNotIn('endereco', tool)

    def test_login_aceita_usuario_legado_sem_cpf(self):
        usuario_legado = Usuario.objects.create(
            nome='Usuário legado',
            email='legado@email.com',
            cpf=None,
            senha=make_password('senha-segura-123'),
            telefone='11977777777',
            data_cadastro='2023-01-01',
        )

        response = self.client.post(
            '/api/login',
            data={'email': usuario_legado.email, 'senha': 'senha-segura-123'},
            content_type='application/json',
        )

        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.json()['cpf'])
        self.assertTrue(response.json()['token'])

    def test_usuario_nao_pode_editar_ferramenta_de_outra_pessoa(self):
        response = self.client.patch(
            f'/api/ferramentas/{self.ferramenta_de_outro.id}',
            data={'nome': 'Alteração indevida'},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(response.status_code, 404)
        self.ferramenta_de_outro.refresh_from_db()
        self.assertEqual(self.ferramenta_de_outro.nome, 'Serra')

    def test_usuario_nao_pode_excluir_ferramenta_de_outra_pessoa(self):
        response = self.client.delete(
            f'/api/ferramentas/{self.ferramenta_de_outro.id}',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(response.status_code, 404)
        self.assertTrue(Ferramenta.objects.filter(id=self.ferramenta_de_outro.id).exists())

    def test_usuario_pode_excluir_sua_propria_ferramenta(self):
        response = self.client.delete(
            f'/api/ferramentas/{self.ferramenta.id}',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(response.status_code, 200)
        self.assertFalse(Ferramenta.objects.filter(id=self.ferramenta.id).exists())

    def test_edicao_e_exclusao_sem_token_sao_rejeitadas(self):
        edicao = self.client.patch(
            f'/api/ferramentas/{self.ferramenta.id}',
            data={'nome': 'Alteração sem token'},
            content_type='application/json',
        )
        exclusao = self.client.delete(f'/api/ferramentas/{self.ferramenta.id}')

        self.assertEqual(edicao.status_code, 401)
        self.assertEqual(exclusao.status_code, 401)
        self.ferramenta.refresh_from_db()
        self.assertEqual(self.ferramenta.nome, 'Furadeira')

    def test_criacao_exige_token_e_nao_aceita_id_de_outro_usuario(self):
        payload = {
            'nome': 'Lixadeira',
            'marca': 'Bosch',
            'modelo': 'GEX',
            'estado_conservacao': 'Boa',
            'descricao': 'Lixadeira orbital',
            'preco_diaria': 45,
            'preco_semanal': 280,
            'endereco': 'Rua 1',
            'bairro': 'Centro',
            'cidade': 'Palmas',
            'usuario_id': self.outro_usuario.id,
            'categoria_id': self.categoria.id,
        }

        sem_token = self.client.post(
            '/api/ferramentas',
            data={**payload, 'usuario_id': self.usuario.id},
            content_type='application/json',
        )
        id_de_terceiro = self.client.post(
            '/api/ferramentas',
            data=payload,
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(sem_token.status_code, 401)
        self.assertEqual(id_de_terceiro.status_code, 403)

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

    def test_solicitar_aluguel_calcula_valor_no_servidor(self):
        inicio = date.today() + timedelta(days=2)
        fim = inicio + timedelta(days=10)
        response = self.client.post(
            '/api/alugueis',
            data={
                'ferramenta_id': self.ferramenta_de_outro.id,
                'data_inicio': inicio.isoformat(),
                'data_fim': fim.isoformat(),
                'valor_total': 0,
            },
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['valor_total'], 640)
        self.assertEqual(Aluguel.objects.count(), 1)

    def test_solicitar_aluguel_rejeita_periodo_invalido_e_menor_que_o_minimo(self):
        inicio = date.today() + timedelta(days=2)
        self.ferramenta_de_outro.periodo_minimo = 3
        self.ferramenta_de_outro.save(update_fields=['periodo_minimo'])

        datas_invalidas = [
            (inicio, inicio),
            (inicio + timedelta(days=1), inicio),
            (date.today() - timedelta(days=1), inicio),
            (inicio, inicio + timedelta(days=2)),
        ]
        respostas = [
            self.client.post(
                '/api/alugueis',
                data={
                    'ferramenta_id': self.ferramenta_de_outro.id,
                    'data_inicio': data_inicio.isoformat(),
                    'data_fim': data_fim.isoformat(),
                },
                content_type='application/json',
                **self.authorization_for(self.usuario),
            )
            for data_inicio, data_fim in datas_invalidas
        ]

        self.assertTrue(all(response.status_code == 400 for response in respostas))
        self.assertEqual(Aluguel.objects.count(), 0)

    def test_solicitar_aluguel_requer_sessao_e_nao_permite_reservar_propria_ferramenta(self):
        inicio = date.today() + timedelta(days=2)
        payload = {
            'ferramenta_id': self.ferramenta.id,
            'data_inicio': inicio.isoformat(),
            'data_fim': (inicio + timedelta(days=2)).isoformat(),
        }

        sem_sessao = self.client.post(
            '/api/alugueis',
            data=payload,
            content_type='application/json',
        )
        proprio_anuncio = self.client.post(
            '/api/alugueis',
            data=payload,
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(sem_sessao.status_code, 401)
        self.assertEqual(proprio_anuncio.status_code, 400)
        self.assertEqual(Aluguel.objects.count(), 0)

    def test_solicitar_aluguel_rejeita_conflito_de_datas(self):
        inicio = date.today() + timedelta(days=2)
        Aluguel.objects.create(
            ferramenta=self.ferramenta_de_outro,
            locatario=self.usuario,
            data_inicio=inicio,
            data_fim=inicio + timedelta(days=4),
            valor_total=200,
        )

        response = self.client.post(
            '/api/alugueis',
            data={
                'ferramenta_id': self.ferramenta_de_outro.id,
                'data_inicio': (inicio + timedelta(days=2)).isoformat(),
                'data_fim': (inicio + timedelta(days=5)).isoformat(),
            },
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(Aluguel.objects.count(), 1)

    def test_listar_alugueis_requer_sessao_autenticada(self):
        response = self.client.get('/api/alugueis')

        self.assertEqual(response.status_code, 401)

    def test_listar_alugueis_retorna_somente_alugueis_dos_quais_usuario_participa(self):
        terceiro = Usuario.objects.create(
            nome='Terceiro',
            email='terceiro@email.com',
            cpf='111.222.333-44',
            senha=make_password('terceira-senha-123'),
            telefone='11977777777',
            data_cadastro='2024-01-01',
        )
        ferramenta_de_terceiro = Ferramenta.objects.create(
            nome='Parafusadeira',
            marca='DeWalt',
            modelo='DCD',
            estado_conservacao='Novo',
            descricao='Parafusadeira',
            itens_inclusos='',
            preco_diaria=60,
            preco_semanal=300,
            periodo_minimo=1,
            exige_caucao=False,
            politica_cancelamento='Flexível',
            entrega=False,
            disponibilidade=True,
            data_cadastro='2024-01-01',
            usuario=terceiro,
            categoria=self.categoria,
        )
        aluguel_realizado = Aluguel.objects.create(
            ferramenta=self.ferramenta_de_outro,
            locatario=self.usuario,
            data_inicio=date.today() + timedelta(days=3),
            data_fim=date.today() + timedelta(days=5),
            valor_total=100,
        )
        aluguel_recebido = Aluguel.objects.create(
            ferramenta=self.ferramenta,
            locatario=self.outro_usuario,
            data_inicio=date.today() + timedelta(days=6),
            data_fim=date.today() + timedelta(days=8),
            valor_total=100,
        )
        aluguel_de_terceiros = Aluguel.objects.create(
            ferramenta=ferramenta_de_terceiro,
            locatario=self.outro_usuario,
            data_inicio=date.today() + timedelta(days=9),
            data_fim=date.today() + timedelta(days=11),
            valor_total=100,
        )

        response = self.client.get(
            '/api/alugueis',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(response.status_code, 200)
        rentals = response.json()
        self.assertEqual(
            {rental['id'] for rental in rentals},
            {aluguel_realizado.id, aluguel_recebido.id},
        )
        self.assertNotIn(aluguel_de_terceiros.id, {rental['id'] for rental in rentals})
        self.assertEqual(
            {rental['ferramenta_nome'] for rental in rentals},
            {'Serra', 'Furadeira'},
        )
        self.assertTrue(all(not rental['concluido'] and not rental['avaliado'] for rental in rentals))
        self.assertTrue(all(
            self.usuario.id in (rental['locatario_id'], rental['locador_id'])
            for rental in rentals
        ))

    def criar_aluguel_com_data_fim(self, data_fim=None):
        fim = data_fim or date.today() - timedelta(days=1)
        return Aluguel.objects.create(
            ferramenta=self.ferramenta_de_outro,
            locatario=self.usuario,
            data_inicio=fim - timedelta(days=3),
            data_fim=fim,
            valor_total=100,
        )

    def test_concluir_aluguel_exige_sessao_e_participante(self):
        aluguel = self.criar_aluguel_com_data_fim(date.today() + timedelta(days=1))
        sem_sessao = self.client.post(f'/api/alugueis/{aluguel.id}/concluir')
        terceiro = Usuario.objects.create(
            nome='Terceiro',
            email='terceiro@email.com',
            cpf='111.222.333-44',
            senha=make_password('terceira-senha-123'),
            telefone='11977777777',
            data_cadastro='2024-01-01',
        )
        sem_permissao = self.client.post(
            f'/api/alugueis/{aluguel.id}/concluir',
            **self.authorization_for(terceiro),
        )
        participante = self.client.post(
            f'/api/alugueis/{aluguel.id}/concluir',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(sem_sessao.status_code, 401)
        self.assertEqual(sem_permissao.status_code, 404)
        self.assertEqual(participante.status_code, 200)
        aluguel.refresh_from_db()
        self.assertTrue(aluguel.concluido)

    def test_concluir_aluguel_autorizado_permite_uma_unica_transicao(self):
        aluguel = self.criar_aluguel_com_data_fim()

        resposta = self.client.post(
            f'/api/alugueis/{aluguel.id}/concluir',
            **self.authorization_for(self.usuario),
        )
        repeticao = self.client.post(
            f'/api/alugueis/{aluguel.id}/concluir',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(resposta.status_code, 200)
        self.assertTrue(resposta.json()['concluido'])
        self.assertEqual(repeticao.status_code, 409)
        aluguel.refresh_from_db()
        self.assertTrue(aluguel.concluido)

    def test_avaliacao_requer_conclusao_e_campos_validos(self):
        aluguel = self.criar_aluguel_com_data_fim()
        endpoint = f'/api/alugueis/{aluguel.id}/avaliacao'
        payload_invalido = [
            {'nota': 0, 'comentario': ''},
            {'nota': 6, 'comentario': ''},
            {'nota': 5, 'comentario': 'x' * 501},
        ]
        antes_da_conclusao = self.client.post(
            endpoint,
            data={'nota': 5, 'comentario': 'Boa experiência'},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )
        respostas_invalidas = [
            self.client.post(
                endpoint,
                data=payload,
                content_type='application/json',
                **self.authorization_for(self.usuario),
            )
            for payload in payload_invalido
        ]

        self.assertEqual(antes_da_conclusao.status_code, 400)
        self.assertTrue(all(response.status_code == 400 for response in respostas_invalidas))
        self.assertEqual(Avaliacao.objects.count(), 0)

    def test_avaliacao_autorizada_e_unica_por_aluguel(self):
        aluguel = self.criar_aluguel_com_data_fim()
        self.client.post(
            f'/api/alugueis/{aluguel.id}/concluir',
            **self.authorization_for(self.usuario),
        )
        endpoint = f'/api/alugueis/{aluguel.id}/avaliacao'
        terceiro = Usuario.objects.create(
            nome='Terceiro',
            email='terceiro@email.com',
            cpf='111.222.333-44',
            senha=make_password('terceira-senha-123'),
            telefone='11977777777',
            data_cadastro='2024-01-01',
        )
        sem_permissao = self.client.post(
            endpoint,
            data={'nota': 5, 'comentario': ''},
            content_type='application/json',
            **self.authorization_for(terceiro),
        )
        resposta = self.client.post(
            endpoint,
            data={'nota': 4, 'comentario': '  Boa experiência  '},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )
        repeticao = self.client.post(
            endpoint,
            data={'nota': 5, 'comentario': 'Outra avaliação'},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(sem_permissao.status_code, 404)
        self.assertEqual(resposta.status_code, 200)
        self.assertEqual(resposta.json()['nota'], 4)
        self.assertEqual(resposta.json()['comentario'], 'Boa experiência')
        self.assertEqual(repeticao.status_code, 409)
        self.assertEqual(Avaliacao.objects.filter(aluguel=aluguel).count(), 1)

    def criar_aluguel_com_conversa(self):
        aluguel = Aluguel.objects.create(
            ferramenta=self.ferramenta_de_outro,
            locatario=self.usuario,
            data_inicio=date.today() + timedelta(days=3),
            data_fim=date.today() + timedelta(days=5),
            valor_total=100,
        )
        return aluguel

    def test_conversa_exige_sessao_e_so_pode_ser_aberta_por_participante(self):
        aluguel = self.criar_aluguel_com_conversa()
        terceiro = Usuario.objects.create(
            nome='Terceiro',
            email='terceiro@email.com',
            cpf='111.222.333-44',
            senha=make_password('terceira-senha-123'),
            telefone='11977777777',
            data_cadastro='2024-01-01',
        )

        sem_sessao = self.client.get(f'/api/alugueis/{aluguel.id}/conversa')
        envio_sem_sessao = self.client.post(
            f'/api/alugueis/{aluguel.id}/conversa',
            data={'tipo': 'MENSAGEM', 'mensagem': 'Sem sessão'},
            content_type='application/json',
        )
        sem_permissao = self.client.get(
            f'/api/alugueis/{aluguel.id}/conversa',
            **self.authorization_for(terceiro),
        )

        self.assertEqual(sem_sessao.status_code, 401)
        self.assertEqual(envio_sem_sessao.status_code, 401)
        self.assertEqual(sem_permissao.status_code, 404)

    def test_conversa_lista_mensagens_e_propostas_em_ordem_cronologica(self):
        aluguel = self.criar_aluguel_com_conversa()
        mais_antiga = Negociacao.objects.create(
            aluguel=aluguel,
            usuario=self.usuario,
            destinatario=self.outro_usuario,
            mensagem='Olá',
        )
        proposta = Negociacao.objects.create(
            aluguel=aluguel,
            usuario=self.outro_usuario,
            destinatario=self.usuario,
            mensagem='Consigo ajustar',
            tipo='PROPOSTA',
            valor_proposto=90,
        )
        mais_recente = Negociacao.objects.create(
            aluguel=aluguel,
            usuario=self.usuario,
            destinatario=self.outro_usuario,
            mensagem='Obrigado',
        )

        response = self.client.get(
            f'/api/alugueis/{aluguel.id}/conversa',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(response.status_code, 200)
        mensagens = response.json()
        self.assertEqual(
            [mensagem['id'] for mensagem in mensagens],
            [mais_antiga.id, proposta.id, mais_recente.id],
        )
        self.assertEqual(mensagens[1]['tipo'], 'PROPOSTA')
        self.assertEqual(mensagens[1]['valor_proposto'], 90)
        self.assertEqual(mensagens[0]['destinatario_id'], self.outro_usuario.id)

    def test_enviar_mensagem_vincula_aluguel_e_destinatario_participante(self):
        aluguel = self.criar_aluguel_com_conversa()

        response = self.client.post(
            f'/api/alugueis/{aluguel.id}/conversa',
            data={'tipo': 'MENSAGEM', 'mensagem': '  Vamos combinar a entrega?  '},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body['aluguel_id'], aluguel.id)
        self.assertEqual(body['usuario_id'], self.usuario.id)
        self.assertEqual(body['destinatario_id'], self.outro_usuario.id)
        self.assertEqual(body['mensagem'], 'Vamos combinar a entrega?')

    def test_enviar_proposta_valida_com_valor_no_maximo_com_duas_casas(self):
        aluguel = self.criar_aluguel_com_conversa()

        invalida = self.client.post(
            f'/api/alugueis/{aluguel.id}/conversa',
            data={'tipo': 'PROPOSTA', 'valor_proposto': 12.345},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )
        valida = self.client.post(
            f'/api/alugueis/{aluguel.id}/conversa',
            data={'tipo': 'PROPOSTA', 'mensagem': 'Valor negociado', 'valor_proposto': 87.50},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(invalida.status_code, 400)
        self.assertEqual(valida.status_code, 200)
        self.assertEqual(valida.json()['tipo'], 'PROPOSTA')
        self.assertEqual(valida.json()['valor_proposto'], 87.5)

    def test_envio_identico_e_rejeitado_mas_acao_explicita_reenvia_original(self):
        aluguel = self.criar_aluguel_com_conversa()
        primeiro = self.client.post(
            f'/api/alugueis/{aluguel.id}/conversa',
            data={'tipo': 'MENSAGEM', 'mensagem': 'Confirmo o horário.'},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )
        duplicado = self.client.post(
            f'/api/alugueis/{aluguel.id}/conversa',
            data={'tipo': 'MENSAGEM', 'mensagem': 'Confirmo o horário.'},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )
        reenviado = self.client.post(
            f'/api/alugueis/{aluguel.id}/conversa',
            data={'reenviar_id': primeiro.json()['id']},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(primeiro.status_code, 200)
        self.assertEqual(duplicado.status_code, 409)
        self.assertEqual(reenviado.status_code, 200)
        self.assertEqual(reenviado.json()['mensagem'], primeiro.json()['mensagem'])
        self.assertEqual(Negociacao.objects.filter(aluguel=aluguel).count(), 2)

    def test_reenvio_nao_pode_reutilizar_envio_de_outra_pessoa_ou_aluguel(self):
        aluguel = self.criar_aluguel_com_conversa()
        outro_aluguel = Aluguel.objects.create(
            ferramenta=self.ferramenta,
            locatario=self.outro_usuario,
            data_inicio=date.today() + timedelta(days=6),
            data_fim=date.today() + timedelta(days=8),
            valor_total=100,
        )
        mensagem = Negociacao.objects.create(
            aluguel=aluguel,
            usuario=self.outro_usuario,
            destinatario=self.usuario,
            mensagem='Mensagem do locador',
        )

        resposta_outro_usuario = self.client.post(
            f'/api/alugueis/{aluguel.id}/conversa',
            data={'reenviar_id': mensagem.id},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )
        resposta_outro_aluguel = self.client.post(
            f'/api/alugueis/{outro_aluguel.id}/conversa',
            data={'reenviar_id': mensagem.id},
            content_type='application/json',
            **self.authorization_for(self.outro_usuario),
        )

        self.assertEqual(resposta_outro_usuario.status_code, 404)
        self.assertEqual(resposta_outro_aluguel.status_code, 404)


class CategoriaAPITest(TestCase):
    def test_criar_categoria_exige_sessao(self):
        response = self.client.post(
            '/api/categorias',
            data={'nome': 'Furadeiras', 'descricao': 'Ferramentas elétricas'},
            content_type='application/json',
        )

        self.assertEqual(response.status_code, 401)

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
