from datetime import date, timedelta

from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import TransactionTestCase


class AluguelEstadoHistoricoMigrationTests(TransactionTestCase):
    migrate_from = ('toolrent', '0011_ordenar_conversas_e_propostas')
    migrate_estado_antigo = ('toolrent', '0012_aluguel_concluido')
    migrate_to = ('toolrent', '0015_unificar_estado_aluguel')

    def setUp(self):
        super().setUp()
        executor = MigrationExecutor(connection)
        executor.migrate([self.migrate_from])
        apps_anteriores = executor.loader.project_state([self.migrate_from]).apps
        Usuario = apps_anteriores.get_model('toolrent', 'Usuario')
        Categoria = apps_anteriores.get_model('toolrent', 'Categoria')
        Ferramenta = apps_anteriores.get_model('toolrent', 'Ferramenta')
        Aluguel = apps_anteriores.get_model('toolrent', 'Aluguel')

        locador = Usuario.objects.create(
            nome='Locador legado',
            email='locador-legado@email.com',
            senha='hash',
            telefone='11999999999',
            data_cadastro=date(2024, 1, 1),
        )
        locatario = Usuario.objects.create(
            nome='Locatário legado',
            email='locatario-legado@email.com',
            senha='hash',
            telefone='11988888888',
            data_cadastro=date(2024, 1, 1),
        )
        categoria = Categoria.objects.create(
            nome='Ferramentas',
            descricao='Ferramentas legadas',
        )
        ferramenta = Ferramenta.objects.create(
            nome='Furadeira legada',
            marca='Marca',
            modelo='Modelo',
            estado_conservacao='Usado',
            descricao='Anúncio legado',
            itens_inclusos='',
            preco_diaria=50,
            disponibilidade=True,
            data_cadastro=date(2024, 1, 1),
            usuario=locador,
            categoria=categoria,
        )
        self.aluguel_encerrado_id = Aluguel.objects.create(
            ferramenta=ferramenta,
            locatario=locatario,
            data_inicio=date.today() - timedelta(days=5),
            data_fim=date.today() - timedelta(days=2),
            valor_total=100,
        ).pk
        self.aluguel_futuro_id = Aluguel.objects.create(
            ferramenta=ferramenta,
            locatario=locatario,
            data_inicio=date.today() + timedelta(days=3),
            data_fim=date.today() + timedelta(days=5),
            valor_total=100,
        ).pk
        self.aluguel_aprovado_id = Aluguel.objects.create(
            ferramenta=ferramenta,
            locatario=locatario,
            data_inicio=date.today() + timedelta(days=6),
            data_fim=date.today() + timedelta(days=8),
            valor_total=100,
        ).pk

        executor = MigrationExecutor(connection)
        executor.migrate([self.migrate_estado_antigo])
        AluguelComConclusao = executor.loader.project_state(
            [self.migrate_estado_antigo],
        ).apps.get_model('toolrent', 'Aluguel')
        aluguel_futuro = AluguelComConclusao.objects.get(pk=self.aluguel_futuro_id)
        aluguel_futuro.concluido = True
        aluguel_futuro.save(update_fields=['concluido'])

        MigrationExecutor(connection).migrate([self.migrate_to])
        apps_atuais = MigrationExecutor(connection).loader.project_state([self.migrate_to]).apps
        self.AluguelAtual = apps_atuais.get_model('toolrent', 'Aluguel')
        self.HistoricoAtual = apps_atuais.get_model('toolrent', 'AluguelHistorico')

    def tearDown(self):
        executor = MigrationExecutor(connection)
        executor.migrate(executor.loader.graph.leaf_nodes())
        super().tearDown()

    def test_migracao_classifica_alugueis_legados_e_registra_o_estado_inicial(self):
        alugueis = {
            aluguel.pk: aluguel.status
            for aluguel in self.AluguelAtual.objects.filter(
                pk__in=[
                    self.aluguel_encerrado_id,
                    self.aluguel_futuro_id,
                    self.aluguel_aprovado_id,
                ],
            )
        }
        historico = {
            registro.aluguel_id: registro
            for registro in self.HistoricoAtual.objects.filter(
                aluguel_id__in=[
                    self.aluguel_encerrado_id,
                    self.aluguel_futuro_id,
                    self.aluguel_aprovado_id,
                ],
            )
        }

        self.assertEqual(alugueis[self.aluguel_encerrado_id], 'CONCLUIDO')
        self.assertEqual(alugueis[self.aluguel_futuro_id], 'CONCLUIDO')
        self.assertEqual(alugueis[self.aluguel_aprovado_id], 'APROVADO')
        self.assertEqual(
            {registro.status_novo for registro in historico.values()},
            {'CONCLUIDO', 'APROVADO'},
        )
        self.assertTrue(all(registro.status_anterior is None for registro in historico.values()))
        self.assertTrue(all(registro.usuario_id is None for registro in historico.values()))
