import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('toolrent', '0012_integridade_e_historico'),
    ]

    operations = [
        migrations.AddField(
            model_name='foto',
            name='enviado_por',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name='fotos_enviadas',
                to='toolrent.usuario',
            ),
        ),
        migrations.AddConstraint(
            model_name='foto',
            constraint=models.CheckConstraint(
                condition=(
                    models.Q(ferramenta__isnull=True)
                    | models.Q(enviado_por__isnull=True)
                ),
                name='foto_pendente_sem_ferramenta',
            ),
        ),
    ]
