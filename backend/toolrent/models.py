from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone



class Usuario(models.Model):
    nome = models.TextField(max_length=100)
    email = models.EmailField(unique=True)
    cpf = models.CharField(max_length=14, unique=True, null=True, blank=True)
    senha = models.CharField(max_length=120)
    telefone = models.CharField(max_length=120)
    data_cadastro = models.DateField()

class Categoria(models.Model):
    nome = models.TextField(max_length=100)
    descricao = models.CharField(max_length=200)

class Ferramenta(models.Model):
    class StatusAprovacao(models.TextChoices):
        PENDENTE = 'PENDENTE', 'Pendente'
        PUBLICADO = 'PUBLICADO', 'Publicado'
        REJEITADO = 'REJEITADO', 'Rejeitado'

    nome = models.TextField(max_length=100)
    marca = models.CharField(max_length=100)
    modelo = models.CharField(max_length=100)
    estado_conservacao = models.CharField(max_length=20)
    descricao = models.CharField(max_length=500)
    itens_inclusos = models.CharField(max_length=500, blank=True)
    preco_diaria = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )
    preco_semanal = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0
    )
    periodo_minimo = models.PositiveSmallIntegerField(default=1)
    exige_caucao = models.BooleanField(default=False)
    politica_cancelamento = models.CharField(max_length=20, default='Flexível')
    entrega = models.BooleanField(default=False)
    status_aprovacao = models.CharField(
        max_length=20,
        choices=StatusAprovacao.choices,
        default=StatusAprovacao.PUBLICADO,
    )

    disponibilidade = models.BooleanField()
    data_cadastro = models.DateField()

    usuario = models.ForeignKey(
        Usuario,
        on_delete=models.CASCADE,
        related_name="ferramentas"
    )

    categoria = models.ForeignKey(
        Categoria,
        on_delete=models.CASCADE,
        related_name="ferramentas"
    )

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(preco_diaria__gt=0),
                name='ferramenta_preco_diaria_positivo',
            ),
            models.CheckConstraint(
                condition=models.Q(preco_semanal__gte=0),
                name='ferramenta_preco_semanal_nao_negativo',
            ),
            models.CheckConstraint(
                condition=models.Q(periodo_minimo__gte=1),
                name='ferramenta_periodo_minimo_positivo',
            ),
        ]
        indexes = [
            models.Index(fields=['disponibilidade', 'categoria'], name='ferr_disp_categ_idx'),
            models.Index(fields=['usuario'], name='ferr_usuario_idx'),
            models.Index(fields=['preco_diaria'], name='ferr_preco_idx'),
        ]

class Aluguel(models.Model):
    class Status(models.TextChoices):
        SOLICITADO = 'SOLICITADO', 'Solicitado'
        APROVADO = 'APROVADO', 'Aprovado'
        RECUSADO = 'RECUSADO', 'Recusado'
        CONCLUIDO = 'CONCLUIDO', 'Concluído'
        CANCELADO = 'CANCELADO', 'Cancelado'

    data_inicio = models.DateField()
    data_fim = models.DateField()
    valor_total = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.SOLICITADO,
    )
    data_criacao = models.DateTimeField(default=timezone.now, editable=False)
    data_atualizacao = models.DateTimeField(auto_now=True)

    ferramenta = models.ForeignKey(
        Ferramenta,
        on_delete=models.PROTECT,
        related_name="alugueis"
    )

    locatario = models.ForeignKey(
        Usuario,
        on_delete=models.CASCADE,
        related_name="alugueis"
    )

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(data_fim__gte=models.F('data_inicio')),
                name='aluguel_periodo_valido',
            ),
            models.CheckConstraint(
                condition=models.Q(valor_total__gte=0),
                name='aluguel_valor_nao_negativo',
            ),
        ]
        indexes = [
            models.Index(
                fields=['ferramenta', 'status', 'data_inicio', 'data_fim'],
                name='alug_conflito_idx',
            ),
            models.Index(fields=['locatario', 'status'], name='alug_locatario_idx'),
        ]


class AluguelHistorico(models.Model):
    aluguel = models.ForeignKey(
        Aluguel,
        on_delete=models.CASCADE,
        related_name='historico',
    )
    usuario = models.ForeignKey(
        Usuario,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='historico_alugueis',
    )
    status_anterior = models.CharField(
        max_length=20,
        choices=Aluguel.Status.choices,
        null=True,
        blank=True,
    )
    status_novo = models.CharField(max_length=20, choices=Aluguel.Status.choices)
    data = models.DateTimeField(default=timezone.now, editable=False)

    class Meta:
        ordering = ('data', 'id')
        indexes = [
            models.Index(fields=['aluguel', 'data'], name='alug_hist_data_idx'),
        ]


class Foto(models.Model):
    url = models.CharField(max_length=500, blank=True)
    arquivo = models.FileField(upload_to='fotos/', blank=True)
    enviado_por = models.ForeignKey(
        Usuario,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='fotos_enviadas',
    )

    ferramenta = models.ForeignKey(
        Ferramenta,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="fotos"
    )

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=(
                    models.Q(ferramenta__isnull=True)
                    | models.Q(enviado_por__isnull=True)
                ),
                name='foto_pendente_sem_ferramenta',
            ),
        ]


class Negociacao(models.Model):
    data = models.DateTimeField(auto_now_add=True)
    mensagem = models.TextField(max_length=500)
    tipo = models.CharField(max_length=12, default='MENSAGEM')
    valor_proposto = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
    )

    aluguel = models.ForeignKey(
        Aluguel,
        on_delete=models.CASCADE,
        related_name="negociacoes"
    )

    usuario = models.ForeignKey(
        Usuario,
        on_delete=models.CASCADE,
        related_name="mensagens_enviadas"
    )

    destinatario = models.ForeignKey(
        Usuario,
        on_delete=models.CASCADE,
        related_name="mensagens_recebidas"
    )

    class Meta:
        ordering = ('data', 'id')
        constraints = [
            models.CheckConstraint(
                condition=~models.Q(usuario=models.F('destinatario')),
                name='negociacao_remetente_diferente_destinatario',
            ),
        ]
        indexes = [
            models.Index(fields=['aluguel', 'data'], name='negoc_aluguel_data_idx'),
        ]


class Avaliacao(models.Model):
    nota = models.IntegerField(
        validators=[
            MinValueValidator(1),
            MaxValueValidator(5)
        ]
    )
    comentario = models.TextField(max_length=500, blank=True)
    data = models.DateTimeField(auto_now_add=True)

    aluguel = models.ForeignKey(
        Aluguel,
        on_delete=models.CASCADE,
        related_name="avaliacoes"
    )

    avaliador = models.ForeignKey(
        Usuario,
        on_delete=models.CASCADE,
        related_name="avaliacoes"
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['aluguel', 'avaliador'],
                name='avaliacao_unica_por_avaliador',
            ),
            models.CheckConstraint(
                condition=models.Q(nota__gte=1, nota__lte=5),
                name='avaliacao_nota_entre_1_e_5',
            ),
        ]


class Localizacao(models.Model):
    endereco = models.CharField(max_length=200, blank=True)
    cidade = models.CharField(max_length=100)
    bairro = models.CharField(max_length=100)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    entrega = models.BooleanField(default=False)

    ferramenta = models.OneToOneField(
        Ferramenta,
        on_delete=models.CASCADE,
        related_name="localizacao"
    )

    class Meta:
        indexes = [
            models.Index(fields=['cidade', 'bairro'], name='local_cidade_bairro_idx'),
        ]
