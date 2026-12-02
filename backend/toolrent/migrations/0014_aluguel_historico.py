import django.db.models.deletion
import django.utils.timezone
from django.db import migrations, models


def registrar_estado_inicial_dos_alugueis(apps, schema_editor):
    aluguel = apps.get_model('toolrent', 'Aluguel')
    historico = apps.get_model('toolrent', 'AluguelHistorico')
    banco = schema_editor.connection.alias

    for registro in aluguel.objects.using(banco).all().iterator():
        historico.objects.using(banco).get_or_create(
            aluguel_id=registro.pk,
            status_anterior=None,
            status_novo=registro.status,
            defaults={
                'usuario_id': None,
                'data': registro.data_criacao,
            },
        )


class Migration(migrations.Migration):

    dependencies = [
        ('toolrent', '0013_foto_enviado_por'),
    ]

    operations = [
        migrations.CreateModel(
            name='AluguelHistorico',
            fields=[
                (
                    'id',
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name='ID',
                    ),
                ),
                ('status_anterior', models.CharField(
                    blank=True,
                    choices=[
                        ('SOLICITADO', 'Solicitado'),
                        ('APROVADO', 'Aprovado'),
                        ('RECUSADO', 'Recusado'),
                        ('CONCLUIDO', 'Concluído'),
                        ('CANCELADO', 'Cancelado'),
                    ],
                    max_length=20,
                    null=True,
                )),
                ('status_novo', models.CharField(
                    choices=[
                        ('SOLICITADO', 'Solicitado'),
                        ('APROVADO', 'Aprovado'),
                        ('RECUSADO', 'Recusado'),
                        ('CONCLUIDO', 'Concluído'),
                        ('CANCELADO', 'Cancelado'),
                    ],
                    max_length=20,
                )),
                ('data', models.DateTimeField(
                    default=django.utils.timezone.now,
                    editable=False,
                )),
                ('aluguel', models.ForeignKey(
                    on_delete=django.db.models.deletion.CASCADE,
                    related_name='historico',
                    to='toolrent.aluguel',
                )),
                ('usuario', models.ForeignKey(
                    blank=True,
                    null=True,
                    on_delete=django.db.models.deletion.SET_NULL,
                    related_name='historico_alugueis',
                    to='toolrent.usuario',
                )),
            ],
            options={
                'ordering': ('data', 'id'),
            },
        ),
        migrations.RunPython(
            registrar_estado_inicial_dos_alugueis,
            migrations.RunPython.noop,
        ),
        migrations.AddIndex(
            model_name='aluguelhistorico',
            index=models.Index(
                fields=['aluguel', 'data'],
                name='alug_hist_data_idx',
            ),
        ),
    ]
