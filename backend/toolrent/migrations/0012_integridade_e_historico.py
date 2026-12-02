import django.db.models.deletion
import django.utils.timezone
from django.db import migrations, models


def classificar_alugueis_existentes(apps, schema_editor):
    aluguel = apps.get_model('toolrent', 'Aluguel')
    hoje = django.utils.timezone.localdate()
    banco = schema_editor.connection.alias

    aluguel.objects.using(banco).filter(data_fim__lt=hoje).update(status='CONCLUIDO')
    aluguel.objects.using(banco).filter(data_fim__gte=hoje).update(status='APROVADO')


class Migration(migrations.Migration):

    dependencies = [
        ('toolrent', '0011_ordenar_conversas_e_propostas'),
    ]

    operations = [
        migrations.AddField(
            model_name='aluguel',
            name='data_atualizacao',
            field=models.DateTimeField(auto_now=True),
        ),
        migrations.AddField(
            model_name='aluguel',
            name='data_criacao',
            field=models.DateTimeField(default=django.utils.timezone.now, editable=False),
        ),
        migrations.AddField(
            model_name='aluguel',
            name='status',
            field=models.CharField(
                choices=[
                    ('SOLICITADO', 'Solicitado'),
                    ('APROVADO', 'Aprovado'),
                    ('RECUSADO', 'Recusado'),
                    ('CONCLUIDO', 'Concluído'),
                    ('CANCELADO', 'Cancelado'),
                ],
                default='SOLICITADO',
                max_length=20,
            ),
        ),
        migrations.RunPython(
            classificar_alugueis_existentes,
            migrations.RunPython.noop,
        ),
        migrations.AlterField(
            model_name='aluguel',
            name='ferramenta',
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.PROTECT,
                related_name='alugueis',
                to='toolrent.ferramenta',
            ),
        ),
        migrations.AlterField(
            model_name='avaliacao',
            name='aluguel',
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.CASCADE,
                related_name='avaliacoes',
                to='toolrent.aluguel',
            ),
        ),
        migrations.AlterField(
            model_name='ferramenta',
            name='status_aprovacao',
            field=models.CharField(
                choices=[
                    ('PENDENTE', 'Pendente'),
                    ('PUBLICADO', 'Publicado'),
                    ('REJEITADO', 'Rejeitado'),
                ],
                default='PUBLICADO',
                max_length=20,
            ),
        ),
        migrations.AlterField(
            model_name='localizacao',
            name='ferramenta',
            field=models.OneToOneField(
                on_delete=django.db.models.deletion.CASCADE,
                related_name='localizacao',
                to='toolrent.ferramenta',
            ),
        ),
        migrations.AddIndex(
            model_name='aluguel',
            index=models.Index(
                fields=['ferramenta', 'status', 'data_inicio', 'data_fim'],
                name='alug_conflito_idx',
            ),
        ),
        migrations.AddIndex(
            model_name='aluguel',
            index=models.Index(fields=['locatario', 'status'], name='alug_locatario_idx'),
        ),
        migrations.AddIndex(
            model_name='ferramenta',
            index=models.Index(
                fields=['disponibilidade', 'categoria'],
                name='ferr_disp_categ_idx',
            ),
        ),
        migrations.AddIndex(
            model_name='ferramenta',
            index=models.Index(fields=['usuario'], name='ferr_usuario_idx'),
        ),
        migrations.AddIndex(
            model_name='ferramenta',
            index=models.Index(fields=['preco_diaria'], name='ferr_preco_idx'),
        ),
        migrations.AddIndex(
            model_name='localizacao',
            index=models.Index(fields=['cidade', 'bairro'], name='local_cidade_bairro_idx'),
        ),
        migrations.AddIndex(
            model_name='negociacao',
            index=models.Index(fields=['aluguel', 'data'], name='negoc_aluguel_data_idx'),
        ),
        migrations.AddConstraint(
            model_name='aluguel',
            constraint=models.CheckConstraint(
                condition=models.Q(('data_fim__gte', models.F('data_inicio'))),
                name='aluguel_periodo_valido',
            ),
        ),
        migrations.AddConstraint(
            model_name='aluguel',
            constraint=models.CheckConstraint(
                condition=models.Q(('valor_total__gte', 0)),
                name='aluguel_valor_nao_negativo',
            ),
        ),
        migrations.AddConstraint(
            model_name='avaliacao',
            constraint=models.UniqueConstraint(
                fields=('aluguel', 'avaliador'),
                name='avaliacao_unica_por_avaliador',
            ),
        ),
        migrations.AddConstraint(
            model_name='avaliacao',
            constraint=models.CheckConstraint(
                condition=models.Q(('nota__gte', 1), ('nota__lte', 5)),
                name='avaliacao_nota_entre_1_e_5',
            ),
        ),
        migrations.AddConstraint(
            model_name='ferramenta',
            constraint=models.CheckConstraint(
                condition=models.Q(('preco_diaria__gt', 0)),
                name='ferramenta_preco_diaria_positivo',
            ),
        ),
        migrations.AddConstraint(
            model_name='ferramenta',
            constraint=models.CheckConstraint(
                condition=models.Q(('preco_semanal__gte', 0)),
                name='ferramenta_preco_semanal_nao_negativo',
            ),
        ),
        migrations.AddConstraint(
            model_name='ferramenta',
            constraint=models.CheckConstraint(
                condition=models.Q(('periodo_minimo__gte', 1)),
                name='ferramenta_periodo_minimo_positivo',
            ),
        ),
        migrations.AddConstraint(
            model_name='negociacao',
            constraint=models.CheckConstraint(
                condition=models.Q(('usuario', models.F('destinatario')), _negated=True),
                name='negociacao_remetente_diferente_destinatario',
            ),
        ),
    ]
