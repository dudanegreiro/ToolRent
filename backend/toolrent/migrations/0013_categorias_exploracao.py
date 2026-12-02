from django.db import migrations


CATEGORIAS_EXPLORACAO = [
    ('Construção', 'Equipamentos e ferramentas para obras e reformas.'),
    ('Jardinagem', 'Ferramentas e equipamentos para cuidar de jardins.'),
    ('Automotivas', 'Ferramentas e equipamentos para manutenção automotiva.'),
]


def criar_categorias(apps, schema_editor):
    categoria = apps.get_model('toolrent', 'Categoria')
    for nome, descricao in CATEGORIAS_EXPLORACAO:
        categoria.objects.get_or_create(nome=nome, defaults={'descricao': descricao})


class Migration(migrations.Migration):

    dependencies = [
        ('toolrent', '0012_favorito'),
    ]

    operations = [
        migrations.RunPython(criar_categorias, migrations.RunPython.noop),
    ]
