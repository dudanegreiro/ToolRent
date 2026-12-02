from django.db import migrations


def migrar_conclusoes_existentes(apps, schema_editor):
    Aluguel = apps.get_model('toolrent', 'Aluguel')
    AluguelHistorico = apps.get_model('toolrent', 'AluguelHistorico')
    banco = schema_editor.connection.alias
    concluidos = Aluguel.objects.using(banco).filter(concluido=True)

    concluidos.update(status='CONCLUIDO')
    AluguelHistorico.objects.using(banco).filter(
        aluguel_id__in=concluidos.values('pk'),
        status_anterior__isnull=True,
    ).update(status_novo='CONCLUIDO')


def restaurar_conclusoes(apps, schema_editor):
    Aluguel = apps.get_model('toolrent', 'Aluguel')
    Aluguel.objects.using(schema_editor.connection.alias).filter(
        status='CONCLUIDO',
    ).update(concluido=True)


class Migration(migrations.Migration):

    dependencies = [
        ('toolrent', '0012_aluguel_concluido'),
        ('toolrent', '0014_aluguel_historico'),
    ]

    operations = [
        migrations.RunPython(migrar_conclusoes_existentes, restaurar_conclusoes),
        migrations.RemoveField(
            model_name='aluguel',
            name='concluido',
        ),
    ]
