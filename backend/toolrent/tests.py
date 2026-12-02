from datetime import date, timedelta

from django.contrib.auth.hashers import make_password
from django.core import signing
from django.test import TestCase

from toolrent.models import (
    Aluguel,
    AluguelHistorico,
    Avaliacao,
    Categoria,
    Ferramenta,
    Localizacao,
    Negociacao,
    Usuario,
)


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
            'estado_conservacao': 'Bom',
            'descricao': 'Lixadeira orbital',
            'preco_diaria': 45,
            'preco_semanal': 280,
            'endereco': 'Rua 1',
            'bairro': 'Centro',
            'cidade': 'Palmas',
            'foto_ids': [],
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

    def test_listar_ferramentas_busca_descricao_e_combina_filtros_de_localizacao(self):
        self.ferramenta.descricao = 'Ferramenta para concreto'
        self.ferramenta.save(update_fields=['descricao'])
        Localizacao.objects.create(
            ferramenta=self.ferramenta,
            endereco='Rua 1',
            bairro='Centro',
            cidade='Palmas',
        )
        ferramenta_de_outra_cidade = Ferramenta.objects.create(
            nome='Furadeira',
            marca='Bosch',
            modelo='GSR',
            estado_conservacao='Novo',
            descricao='Ferramenta para concreto',
            itens_inclusos='Broca',
            preco_diaria=45,
            preco_semanal=250,
            periodo_minimo=1,
            disponibilidade=True,
            data_cadastro='2024-01-01',
            usuario=self.outro_usuario,
            categoria=self.categoria,
        )
        Localizacao.objects.create(
            ferramenta=ferramenta_de_outra_cidade,
            endereco='Rua 2',
            bairro='Centro',
            cidade='Gurupi',
        )

        response = self.client.get(
            '/api/ferramentas',
            {
                'texto': 'concreto',
                'categoria_id': self.categoria.id,
                'disponibilidade': 'true',
                'preco_min': '40',
                'preco_max': '60',
                'cidade': 'pal',
                'bairro': 'cent',
                'ordenar': 'menor',
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual([item['id'] for item in response.json()], [self.ferramenta.id])
        self.assertEqual(response.json()[0]['cidade'], 'Palmas')
        self.assertEqual(response.json()[0]['bairro'], 'Centro')

    def test_listar_ferramentas_rejeita_parametros_de_localizacao_longos(self):
        cidade_longa = self.client.get('/api/ferramentas', {'cidade': 'x' * 101})
        busca_longa = self.client.get('/api/ferramentas', {'texto': 'x' * 201})

        self.assertEqual(cidade_longa.status_code, 400)
        self.assertEqual(busca_longa.status_code, 400)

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
        self.assertEqual(response.json()['status'], Aluguel.Status.SOLICITADO)
        self.assertEqual(response.json()['locatario_id'], self.usuario.id)
        self.assertIn('data_criacao', response.json())
        self.assertIn('data_atualizacao', response.json())
        self.assertEqual(Aluguel.objects.count(), 1)
        historico = AluguelHistorico.objects.get(aluguel_id=response.json()['id'])
        self.assertIsNone(historico.status_anterior)
        self.assertEqual(historico.status_novo, Aluguel.Status.SOLICITADO)
        self.assertEqual(historico.usuario, self.usuario)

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

    def test_solicitar_aluguel_rejeita_ferramenta_indisponivel(self):
        self.ferramenta_de_outro.disponibilidade = False
        self.ferramenta_de_outro.save(update_fields=['disponibilidade'])
        inicio = date.today() + timedelta(days=2)

        response = self.client.post(
            '/api/alugueis',
            data={
                'ferramenta_id': self.ferramenta_de_outro.id,
                'data_inicio': inicio.isoformat(),
                'data_fim': (inicio + timedelta(days=2)).isoformat(),
            },
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(response.status_code, 400)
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

    def test_solicitar_aluguel_ignora_reservas_recusadas_ou_canceladas(self):
        inicio = date.today() + timedelta(days=2)
        for status in (Aluguel.Status.RECUSADO, Aluguel.Status.CANCELADO):
            Aluguel.objects.create(
                ferramenta=self.ferramenta_de_outro,
                locatario=self.usuario,
                data_inicio=inicio,
                data_fim=inicio + timedelta(days=4),
                valor_total=200,
                status=status,
            )

        response = self.client.post(
            '/api/alugueis',
            data={
                'ferramenta_id': self.ferramenta_de_outro.id,
                'data_inicio': inicio.isoformat(),
                'data_fim': (inicio + timedelta(days=4)).isoformat(),
            },
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(Aluguel.objects.filter(
            ferramenta=self.ferramenta_de_outro,
            status=Aluguel.Status.SOLICITADO,
        ).count(), 1)

    def test_transicoes_de_aluguel_autorizam_participantes_e_registram_historico(self):
        aluguel = Aluguel.objects.create(
            ferramenta=self.ferramenta_de_outro,
            locatario=self.usuario,
            data_inicio=date.today() - timedelta(days=2),
            data_fim=date.today() + timedelta(days=1),
            valor_total=160,
        )
        url = f'/api/alugueis/{aluguel.id}/transicao'

        locatario_aprova = self.client.post(
            url,
            data={'acao': 'APROVAR'},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )
        aprovado = self.client.post(
            url,
            data={'acao': 'APROVAR'},
            content_type='application/json',
            **self.authorization_for(self.outro_usuario),
        )
        concluir_antes_do_fim = self.client.post(
            url,
            data={'acao': 'CONCLUIR'},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )
        cancelamento_invalido = self.client.post(
            url,
            data={'acao': 'CANCELAR'},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )
        aluguel.data_fim = date.today()
        aluguel.save(update_fields=['data_fim'])
        concluido = self.client.post(
            url,
            data={'acao': 'CONCLUIR'},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(locatario_aprova.status_code, 403)
        self.assertEqual(aprovado.status_code, 200)
        self.assertEqual(aprovado.json()['status'], Aluguel.Status.APROVADO)
        self.assertEqual(concluir_antes_do_fim.status_code, 409)
        self.assertEqual(cancelamento_invalido.status_code, 409)
        self.assertEqual(concluido.status_code, 200)
        self.assertEqual(concluido.json()['status'], Aluguel.Status.CONCLUIDO)
        historico = list(aluguel.historico.order_by('id'))
        self.assertEqual(
            [(item.status_anterior, item.status_novo) for item in historico],
            [
                (Aluguel.Status.SOLICITADO, Aluguel.Status.APROVADO),
                (Aluguel.Status.APROVADO, Aluguel.Status.CONCLUIDO),
            ],
        )
        self.assertEqual(historico[0].usuario, self.outro_usuario)
        self.assertEqual(historico[1].usuario, self.usuario)

    def test_cancelar_solicitacao_exige_locatario_e_estado_solicitado(self):
        aluguel = Aluguel.objects.create(
            ferramenta=self.ferramenta_de_outro,
            locatario=self.usuario,
            data_inicio=date.today() + timedelta(days=2),
            data_fim=date.today() + timedelta(days=4),
            valor_total=160,
        )
        url = f'/api/alugueis/{aluguel.id}/transicao'

        locador_cancela = self.client.post(
            url,
            data={'acao': 'CANCELAR'},
            content_type='application/json',
            **self.authorization_for(self.outro_usuario),
        )
        cancelado = self.client.post(
            url,
            data={'acao': 'CANCELAR'},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(locador_cancela.status_code, 403)
        self.assertEqual(cancelado.status_code, 200)
        self.assertEqual(cancelado.json()['status'], Aluguel.Status.CANCELADO)
        self.assertEqual(
            aluguel.historico.get().status_novo,
            Aluguel.Status.CANCELADO,
        )

    def test_ambos_participantes_podem_cancelar_aluguel_aprovado_antes_do_inicio(self):
        for participante in (self.usuario, self.outro_usuario):
            aluguel = Aluguel.objects.create(
                ferramenta=self.ferramenta_de_outro,
                locatario=self.usuario,
                data_inicio=date.today() + timedelta(days=2),
                data_fim=date.today() + timedelta(days=4),
                valor_total=160,
                status=Aluguel.Status.APROVADO,
            )
            response = self.client.post(
                f'/api/alugueis/{aluguel.id}/transicao',
                data={'acao': 'CANCELAR'},
                content_type='application/json',
                **self.authorization_for(participante),
            )

            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()['status'], Aluguel.Status.CANCELADO)
            self.assertEqual(
                aluguel.historico.get().status_novo,
                Aluguel.Status.CANCELADO,
            )

    def test_locador_pode_recusar_solicitacao_e_registrar_a_operacao(self):
        aluguel = Aluguel.objects.create(
            ferramenta=self.ferramenta_de_outro,
            locatario=self.usuario,
            data_inicio=date.today() + timedelta(days=2),
            data_fim=date.today() + timedelta(days=4),
            valor_total=160,
        )

        response = self.client.post(
            f'/api/alugueis/{aluguel.id}/transicao',
            data={'acao': 'RECUSAR'},
            content_type='application/json',
            **self.authorization_for(self.outro_usuario),
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['status'], Aluguel.Status.RECUSADO)
        self.assertEqual(aluguel.historico.get().usuario, self.outro_usuario)
        self.assertEqual(
            aluguel.historico.get().status_novo,
            Aluguel.Status.RECUSADO,
        )

    def test_transicao_repetida_nao_altera_estado_ou_duplica_historico(self):
        aluguel = Aluguel.objects.create(
            ferramenta=self.ferramenta_de_outro,
            locatario=self.usuario,
            data_inicio=date.today() + timedelta(days=2),
            data_fim=date.today() + timedelta(days=4),
            valor_total=160,
        )
        url = f'/api/alugueis/{aluguel.id}/transicao'

        aprovar = self.client.post(
            url,
            data={'acao': 'APROVAR'},
            content_type='application/json',
            **self.authorization_for(self.outro_usuario),
        )
        repetir = self.client.post(
            url,
            data={'acao': 'APROVAR'},
            content_type='application/json',
            **self.authorization_for(self.outro_usuario),
        )

        self.assertEqual(aprovar.status_code, 200)
        self.assertEqual(repetir.status_code, 409)
        aluguel.refresh_from_db()
        self.assertEqual(aluguel.status, Aluguel.Status.APROVADO)
        self.assertEqual(aluguel.historico.count(), 1)

    def test_transicao_e_historico_sao_restritos_aos_participantes(self):
        terceiro = Usuario.objects.create(
            nome='Terceiro',
            email='terceiro@email.com',
            cpf='111.222.333-44',
            senha=make_password('terceira-senha-123'),
            telefone='11977777777',
            data_cadastro='2024-01-01',
        )
        aluguel = Aluguel.objects.create(
            ferramenta=self.ferramenta_de_outro,
            locatario=self.usuario,
            data_inicio=date.today() + timedelta(days=2),
            data_fim=date.today() + timedelta(days=4),
            valor_total=160,
        )

        transicao = self.client.post(
            f'/api/alugueis/{aluguel.id}/transicao',
            data={'acao': 'CANCELAR'},
            content_type='application/json',
            **self.authorization_for(terceiro),
        )
        historico = self.client.get(
            f'/api/alugueis/{aluguel.id}/historico',
            **self.authorization_for(terceiro),
        )

        self.assertEqual(transicao.status_code, 404)
        self.assertEqual(historico.status_code, 404)

    def test_avaliacao_exige_aluguel_concluido_e_avaliador_participante(self):
        terceiro = Usuario.objects.create(
            nome='Terceiro',
            email='terceiro@email.com',
            cpf='111.222.333-44',
            senha=make_password('terceira-senha-123'),
            telefone='11977777777',
            data_cadastro='2024-01-01',
        )
        aluguel = Aluguel.objects.create(
            ferramenta=self.ferramenta_de_outro,
            locatario=self.usuario,
            data_inicio=date.today() - timedelta(days=4),
            data_fim=date.today() - timedelta(days=2),
            valor_total=160,
        )
        url = f'/api/alugueis/{aluguel.id}/avaliacoes'
        payload = {'nota': 5, 'comentario': '  Ótima experiência.  '}

        sem_sessao = self.client.post(
            url,
            data=payload,
            content_type='application/json',
        )
        terceiro_avalia = self.client.post(
            url,
            data=payload,
            content_type='application/json',
            **self.authorization_for(terceiro),
        )
        antes_de_concluir = self.client.post(
            url,
            data=payload,
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )
        aluguel.status = Aluguel.Status.CONCLUIDO
        aluguel.save(update_fields=['status'])
        avaliacao = self.client.post(
            url,
            data=payload,
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )
        duplicada = self.client.post(
            url,
            data=payload,
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )
        avaliacao_locador = self.client.post(
            url,
            data={'nota': 4, 'comentario': 'Entrega correta.'},
            content_type='application/json',
            **self.authorization_for(self.outro_usuario),
        )
        consulta = self.client.get(
            url,
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(sem_sessao.status_code, 401)
        self.assertEqual(terceiro_avalia.status_code, 404)
        self.assertEqual(antes_de_concluir.status_code, 409)
        self.assertEqual(avaliacao.status_code, 200)
        self.assertEqual(avaliacao.json()['comentario'], 'Ótima experiência.')
        self.assertEqual(duplicada.status_code, 409)
        self.assertEqual(avaliacao_locador.status_code, 200)
        self.assertEqual(consulta.status_code, 200)
        self.assertEqual(len(consulta.json()), 2)
        self.assertEqual(Avaliacao.objects.filter(aluguel=aluguel).count(), 2)

    def test_avaliacao_rejeita_nota_fora_da_faixa_e_comentario_longo(self):
        aluguel = Aluguel.objects.create(
            ferramenta=self.ferramenta_de_outro,
            locatario=self.usuario,
            data_inicio=date.today() - timedelta(days=4),
            data_fim=date.today() - timedelta(days=2),
            valor_total=160,
            status=Aluguel.Status.CONCLUIDO,
        )
        url = f'/api/alugueis/{aluguel.id}/avaliacoes'

        nota_invalida = self.client.post(
            url,
            data={'nota': 6},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )
        comentario_longo = self.client.post(
            url,
            data={'nota': 4, 'comentario': 'x' * 501},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(nota_invalida.status_code, 400)
        self.assertEqual(comentario_longo.status_code, 400)
        self.assertFalse(Avaliacao.objects.filter(aluguel=aluguel).exists())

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
            status=Aluguel.Status.APROVADO,
        )

    def test_concluir_aluguel_exige_sessao_e_participante(self):
        aluguel = self.criar_aluguel_com_data_fim()
        endpoint = f'/api/alugueis/{aluguel.id}/transicao'
        sem_sessao = self.client.post(
            endpoint,
            data={'acao': 'CONCLUIR'},
            content_type='application/json',
        )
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
            data={'acao': 'CONCLUIR'},
            content_type='application/json',
            **self.authorization_for(terceiro),
        )
        participante = self.client.post(
            endpoint,
            data={'acao': 'CONCLUIR'},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(sem_sessao.status_code, 401)
        self.assertEqual(sem_permissao.status_code, 404)
        self.assertEqual(participante.status_code, 200)
        aluguel.refresh_from_db()
        self.assertEqual(aluguel.status, Aluguel.Status.CONCLUIDO)

    def test_concluir_aluguel_autorizado_permite_uma_unica_transicao(self):
        aluguel = self.criar_aluguel_com_data_fim()

        resposta = self.client.post(
            f'/api/alugueis/{aluguel.id}/transicao',
            data={'acao': 'CONCLUIR'},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )
        repeticao = self.client.post(
            f'/api/alugueis/{aluguel.id}/transicao',
            data={'acao': 'CONCLUIR'},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )

        self.assertEqual(resposta.status_code, 200)
        self.assertEqual(resposta.json()['status'], Aluguel.Status.CONCLUIDO)
        self.assertEqual(repeticao.status_code, 409)
        aluguel.refresh_from_db()
        self.assertEqual(aluguel.status, Aluguel.Status.CONCLUIDO)

    def test_avaliacao_requer_conclusao_e_campos_validos(self):
        aluguel = self.criar_aluguel_com_data_fim()
        endpoint = f'/api/alugueis/{aluguel.id}/avaliacoes'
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

        self.assertEqual(antes_da_conclusao.status_code, 409)
        self.assertTrue(all(response.status_code == 400 for response in respostas_invalidas))
        self.assertEqual(Avaliacao.objects.count(), 0)

    def test_avaliacao_e_unica_por_participante_em_aluguel_concluido(self):
        aluguel = self.criar_aluguel_com_data_fim()
        self.client.post(
            f'/api/alugueis/{aluguel.id}/transicao',
            data={'acao': 'CONCLUIR'},
            content_type='application/json',
            **self.authorization_for(self.usuario),
        )
        endpoint = f'/api/alugueis/{aluguel.id}/avaliacoes'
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
        avaliacao_locador = self.client.post(
            endpoint,
            data={'nota': 5, 'comentario': 'Boa ferramenta'},
            content_type='application/json',
            **self.authorization_for(self.outro_usuario),
        )

        self.assertEqual(sem_permissao.status_code, 404)
        self.assertEqual(resposta.status_code, 200)
        self.assertEqual(resposta.json()['nota'], 4)
        self.assertEqual(resposta.json()['comentario'], 'Boa experiência')
        self.assertEqual(repeticao.status_code, 409)
        self.assertEqual(avaliacao_locador.status_code, 200)
        self.assertEqual(Avaliacao.objects.filter(aluguel=aluguel).count(), 2)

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

    def test_conversa_encerrada_permanece_visivel_mas_nao_aceita_mensagens_ou_propostas(self):
        for status in (
            Aluguel.Status.RECUSADO,
            Aluguel.Status.CANCELADO,
            Aluguel.Status.CONCLUIDO,
        ):
            aluguel = self.criar_aluguel_com_conversa()
            original = Negociacao.objects.create(
                aluguel=aluguel,
                usuario=self.usuario,
                destinatario=self.outro_usuario,
                mensagem='Registro anterior',
            )
            aluguel.status = status
            aluguel.save(update_fields=['status'])

            consulta = self.client.get(
                f'/api/alugueis/{aluguel.id}/conversa',
                **self.authorization_for(self.usuario),
            )
            envio = self.client.post(
                f'/api/alugueis/{aluguel.id}/conversa',
                data={'tipo': 'MENSAGEM', 'mensagem': 'Nova mensagem'},
                content_type='application/json',
                **self.authorization_for(self.usuario),
            )
            proposta = self.client.post(
                f'/api/alugueis/{aluguel.id}/conversa',
                data={'tipo': 'PROPOSTA', 'valor_proposto': 80},
                content_type='application/json',
                **self.authorization_for(self.usuario),
            )
            reenvio = self.client.post(
                f'/api/alugueis/{aluguel.id}/conversa',
                data={'reenviar_id': original.id},
                content_type='application/json',
                **self.authorization_for(self.usuario),
            )

            self.assertEqual(consulta.status_code, 200)
            self.assertEqual(len(consulta.json()), 1)
            self.assertEqual(envio.status_code, 409)
            self.assertEqual(proposta.status_code, 409)
            self.assertEqual(reenvio.status_code, 409)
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
