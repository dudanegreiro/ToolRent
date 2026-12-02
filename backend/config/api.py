from datetime import date

from django.contrib.auth.hashers import check_password, make_password
from django.conf import settings
from django.core import signing
from django.core.signing import BadSignature, SignatureExpired
import re
from decimal import Decimal, InvalidOperation
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from ninja import File, NinjaAPI, Schema, UploadedFile
from ninja.security import HttpBearer
from ninja.errors import HttpError

from toolrent.models import Aluguel, Avaliacao, Categoria, Favorito, Ferramenta, Foto, Localizacao, Negociacao, Usuario

api = NinjaAPI()
SESSION_TOKEN_MAX_AGE = 24 * 60 * 60
SESSION_TOKEN_SALT = 'toolrent.api-session'


class UsuarioBearer(HttpBearer):
	def authenticate(self, request, token):
		try:
			dados = signing.loads(
				token,
				salt=SESSION_TOKEN_SALT,
				max_age=SESSION_TOKEN_MAX_AGE,
			)
		except (BadSignature, SignatureExpired):
			return None

		if not isinstance(dados, dict):
			return None
		usuario_id = dados.get('usuario_id')
		if type(usuario_id) is not int:
			return None
		return Usuario.objects.filter(id=usuario_id).first()


usuario_bearer = UsuarioBearer()


class UsuarioInput(Schema):
	nome: str
	email: str
	cpf: str
	senha: str
	telefone: str


class UsuarioOutput(Schema):
	id: int
	nome: str
	email: str
	cpf: str | None
	telefone: str
	data_cadastro: date


class LoginOutput(UsuarioOutput):
	token: str


class UsuarioUpdateInput(Schema):
	nome: str = None
	telefone: str = None
	senha: str = None


class LoginInput(Schema):
	email: str
	senha: str


class RecuperacaoSenhaInput(Schema):
	email: str


class RedefinirSenhaInput(Schema):
	token: str
	nova_senha: str


class CategoriaInput(Schema):
	nome: str
	descricao: str


class CategoriaOutput(Schema):
	id: int
	nome: str
	descricao: str


class FerramentaInput(Schema):
	nome: str
	marca: str
	modelo: str
	estado_conservacao: str
	descricao: str
	itens_inclusos: str = ''
	preco_diaria: float
	preco_semanal: float
	periodo_minimo: int = 1
	exige_caucao: bool = False
	politica_cancelamento: str = 'Flexível'
	endereco: str
	bairro: str
	cidade: str
	entrega: bool = False
	fotos: list[str] = []
	disponibilidade: bool = True
	usuario_id: int
	categoria_id: int


class FerramentaUpdateInput(Schema):
	nome: str = None
	marca: str = None
	modelo: str = None
	estado_conservacao: str = None
	descricao: str = None
	itens_inclusos: str = None
	preco_diaria: float = None
	preco_semanal: float = None
	periodo_minimo: int = None
	exige_caucao: bool = None
	politica_cancelamento: str = None
	entrega: bool = None
	disponibilidade: bool = None
	categoria_id: int = None


class FerramentaOutput(Schema):
	id: int
	nome: str
	marca: str
	modelo: str
	estado_conservacao: str
	descricao: str
	itens_inclusos: str
	preco_diaria: float
	preco_semanal: float
	periodo_minimo: int
	exige_caucao: bool
	politica_cancelamento: str
	entrega: bool
	status_aprovacao: str
	disponibilidade: bool
	data_cadastro: date
	usuario_id: int
	categoria_id: int
	bairro: str
	cidade: str
	fotos: list['FotoOutput']


class FavoritoOutput(Schema):
	ferramenta_id: int


class FavoritoChangeOutput(Schema):
	sucesso: bool


class FotoOutput(Schema):
	id: int
	url: str


class AluguelInput(Schema):
	ferramenta_id: int
	data_inicio: date
	data_fim: date


class AluguelOutput(Schema):
	id: int
	ferramenta_id: int
	data_inicio: date
	data_fim: date
	valor_total: float


class AluguelResumoOutput(Schema):
	id: int
	ferramenta_id: int
	ferramenta_nome: str
	data_inicio: date
	data_fim: date
	valor_total: float
	locatario_id: int
	locador_id: int
	concluido: bool
	avaliado: bool


class AvaliacaoInput(Schema):
	nota: int
	comentario: str = ''


class AvaliacaoOutput(Schema):
	id: int
	nota: int
	comentario: str


class AluguelConclusaoOutput(Schema):
	concluido: bool


class NegociacaoInput(Schema):
	mensagem: str = ''
	tipo: str = 'MENSAGEM'
	valor_proposto: float | None = None
	reenviar_id: int | None = None


class NegociacaoOutput(Schema):
	id: int
	aluguel_id: int
	data: str
	mensagem: str
	tipo: str
	valor_proposto: float | None = None
	usuario_id: int
	usuario_nome: str
	destinatario_id: int
	destinatario_nome: str


@api.get('/usuarios', response=list[UsuarioOutput], auth=usuario_bearer, tags=['Usuários'])
def listar_usuarios(request):
	return [request.auth]


@api.get('/usuarios/{usuario_id}', response=UsuarioOutput, auth=usuario_bearer, tags=['Usuários'])
def obter_usuario(request, usuario_id: int):
	if usuario_id != request.auth.id:
		raise HttpError(404, 'Usuário não encontrado.')
	return request.auth


@api.patch('/usuarios/{usuario_id}', response=UsuarioOutput, auth=usuario_bearer, tags=['Usuários'])
def atualizar_usuario(request, usuario_id: int, payload: UsuarioUpdateInput):
	if usuario_id != request.auth.id:
		raise HttpError(404, 'Usuário não encontrado.')
	usuario = request.auth

	if payload.nome is not None:
		if not payload.nome.strip():
			raise HttpError(400, 'O nome não pode ficar vazio.')
		usuario.nome = payload.nome.strip()

	if payload.telefone is not None:
		telefone = ''.join(ch for ch in payload.telefone if ch.isdigit())
		if len(telefone) < 10:
			raise HttpError(400, 'Informe um telefone válido com DDD e número.')
		usuario.telefone = telefone

	if payload.senha is not None and payload.senha.strip():
		nova_senha = payload.senha.strip()
		if len(nova_senha) < 8:
			raise HttpError(400, 'Use pelo menos 8 caracteres para a nova senha.')
		usuario.senha = make_password(nova_senha)

	usuario.save()
	return usuario


@api.post('/usuarios', response=UsuarioOutput, tags=['Usuários'])
def criar_usuario(request, payload: UsuarioInput):
	email = payload.email.strip().lower()
	if not re.match(r'^[^\s@]+@[^\s@]+\.[^\s@]+$', email):
		raise HttpError(400, 'Informe um e-mail válido, por exemplo: nome@email.com.')
	if len(payload.senha.strip()) < 8:
		raise HttpError(400, 'Use pelo menos 8 caracteres para a senha.')
	try:
		return Usuario.objects.create(
			nome=payload.nome,
			email=email,
			cpf=payload.cpf,
			senha=make_password(payload.senha),
			telefone=payload.telefone,
			data_cadastro=date.today(),
		)
	except IntegrityError as exc:
		if Usuario.objects.filter(cpf=payload.cpf).exists():
			raise HttpError(400, 'Este CPF já está cadastrado. Faça login ou utilize outro CPF.')
		if Usuario.objects.filter(email=payload.email).exists():
			raise HttpError(400, 'Este e-mail já está cadastrado. Faça login ou utilize outro e-mail.')
		raise HttpError(400, 'Não foi possível concluir o cadastro. Verifique os dados e tente novamente.')


@api.post('/login', response=LoginOutput, tags=['Autenticação'])
def login(request, payload: LoginInput):
	usuario = Usuario.objects.filter(email=payload.email.strip().lower()).first()

	if usuario is None or not check_password(payload.senha, usuario.senha):
		raise HttpError(401, 'E-mail ou senha inválidos.')

	return {
		'id': usuario.id,
		'nome': usuario.nome,
		'email': usuario.email,
		'cpf': usuario.cpf,
		'telefone': usuario.telefone,
		'data_cadastro': usuario.data_cadastro,
		'token': signing.dumps(
			{'usuario_id': usuario.id},
			salt=SESSION_TOKEN_SALT,
		),
	}


@api.post('/recuperar-senha', tags=['Autenticação'])
def solicitar_recuperacao_senha(request, payload: RecuperacaoSenhaInput):
	email = payload.email.strip().lower()
	if not re.match(r'^[^\s@]+@[^\s@]+\.[^\s@]+$', email):
		raise HttpError(400, 'Informe um e-mail válido, por exemplo: nome@email.com.')

	usuario = Usuario.objects.filter(email=email).first()
	if usuario is not None:
		reset_token = signing.dumps(
			{'usuario_id': usuario.id, 'email': usuario.email},
			salt='toolrent.recuperacao-senha',
		)

	resposta = {'message': 'Se o e-mail estiver cadastrado, enviaremos as orientações de recuperação.'}
	if usuario is not None and settings.DEBUG:
		resposta['reset_token'] = reset_token
	return resposta


@api.post('/redefinir-senha', tags=['Autenticação'])
def redefinir_senha(request, payload: RedefinirSenhaInput):
	nova_senha = payload.nova_senha.strip()
	if len(nova_senha) < 8:
		raise HttpError(400, 'Use pelo menos 8 caracteres para a nova senha.')

	try:
		dados = signing.loads(
			payload.token,
			salt='toolrent.recuperacao-senha',
			max_age=3600,
		)
	except SignatureExpired:
		raise HttpError(400, 'O link de recuperação expirou. Solicite uma nova redefinição.')
	except BadSignature:
		raise HttpError(400, 'O link de recuperação é inválido.')

	usuario = Usuario.objects.filter(
		id=dados.get('usuario_id'),
		email=dados.get('email'),
	).first()
	if usuario is None:
		raise HttpError(400, 'Não foi possível redefinir a senha.')

	usuario.senha = make_password(nova_senha)
	usuario.save(update_fields=['senha'])
	return {'message': 'Senha redefinida com sucesso. Faça login com a nova senha.'}


@api.get('/categorias', response=list[CategoriaOutput], tags=['Categorias'])
def listar_categorias(request):
	return Categoria.objects.all()


@api.post('/categorias', response=CategoriaOutput, auth=usuario_bearer, tags=['Categorias'])
def criar_categoria(request, payload: CategoriaInput):
	return Categoria.objects.create(**payload.dict())


@api.get('/favoritos', response=list[FavoritoOutput], auth=usuario_bearer, tags=['Favoritos'])
def listar_favoritos(request):
	return [
		{'ferramenta_id': ferramenta_id}
		for ferramenta_id in Favorito.objects.filter(usuario=request.auth).values_list('ferramenta_id', flat=True)
	]


@api.put('/favoritos/{ferramenta_id}', response=FavoritoOutput, auth=usuario_bearer, tags=['Favoritos'])
def adicionar_favorito(request, ferramenta_id: int):
	ferramenta = get_object_or_404(Ferramenta, id=ferramenta_id)
	Favorito.objects.get_or_create(usuario=request.auth, ferramenta=ferramenta)
	return {'ferramenta_id': ferramenta.id}


@api.delete('/favoritos/{ferramenta_id}', response=FavoritoChangeOutput, auth=usuario_bearer, tags=['Favoritos'])
def remover_favorito(request, ferramenta_id: int):
	Favorito.objects.filter(usuario=request.auth, ferramenta_id=ferramenta_id).delete()
	return {'sucesso': True}


@api.get('/ferramentas', response=list[FerramentaOutput], tags=['Ferramentas'])
def listar_ferramentas(request):
	ferramentas = Ferramenta.objects.select_related('usuario', 'categoria').prefetch_related('fotos', 'localizacoes')

	texto = request.GET.get('texto', '').strip()
	categoria_id = request.GET.get('categoria_id', '').strip()
	disponibilidade = request.GET.get('disponibilidade', '').strip().lower()
	preco_min = request.GET.get('preco_min', '').strip()
	preco_max = request.GET.get('preco_max', '').strip()
	ordenar = request.GET.get('ordenar', 'padrao').strip()
	excluir_usuario_id = request.GET.get('excluir_usuario_id', '').strip()

	if texto:
		ferramentas = ferramentas.filter(
			Q(nome__icontains=texto)
			| Q(marca__icontains=texto)
			| Q(modelo__icontains=texto)
		)

	if categoria_id:
		try:
			categoria_id = int(categoria_id)
		except ValueError:
			raise HttpError(400, 'Selecione uma categoria válida.')
		if categoria_id <= 0 or not Categoria.objects.filter(id=categoria_id).exists():
			raise HttpError(400, 'Selecione uma categoria válida.')
		ferramentas = ferramentas.filter(categoria_id=categoria_id)

	if disponibilidade:
		if disponibilidade not in ('true', 'false'):
			raise HttpError(400, 'Filtro de disponibilidade inválido.')
		ferramentas = ferramentas.filter(disponibilidade=(disponibilidade == 'true'))

	def validar_preco(valor, nome):
		if not valor:
			return None
		try:
			preco = Decimal(valor)
		except InvalidOperation:
			raise HttpError(400, f'Informe uma faixa de preço válida para {nome}.')
		if not preco.is_finite() or preco < 0:
			raise HttpError(400, f'Informe uma faixa de preço válida para {nome}.')
		return preco

	preco_minimo = validar_preco(preco_min, 'o mínimo')
	preco_maximo = validar_preco(preco_max, 'o máximo')
	if preco_minimo is not None and preco_maximo is not None and preco_minimo > preco_maximo:
		raise HttpError(400, 'A faixa máxima deve ser maior ou igual à mínima.')
	if preco_minimo is not None:
		ferramentas = ferramentas.filter(preco_diaria__gte=preco_minimo)
	if preco_maximo is not None:
		ferramentas = ferramentas.filter(preco_diaria__lte=preco_maximo)

	if ordenar not in ('padrao', 'menor', 'maior'):
		raise HttpError(400, 'Selecione uma ordenação válida.')
	if ordenar == 'menor':
		ferramentas = ferramentas.order_by('preco_diaria')
	elif ordenar == 'maior':
		ferramentas = ferramentas.order_by('-preco_diaria')

	if excluir_usuario_id:
		try:
			excluir_usuario_id = int(excluir_usuario_id)
		except ValueError:
			raise HttpError(400, 'Usuário inválido.')
		ferramentas = ferramentas.exclude(usuario_id=excluir_usuario_id)

	return [serializar_ferramenta(request, ferramenta) for ferramenta in ferramentas]


@api.get('/minhas-ferramentas', response=list[FerramentaOutput], auth=usuario_bearer, tags=['Ferramentas'])
def listar_minhas_ferramentas(request):
	ferramentas = (
		Ferramenta.objects
		.filter(usuario=request.auth)
		.select_related('usuario', 'categoria')
		.prefetch_related('fotos', 'localizacoes')
	)
	return [serializar_ferramenta(request, ferramenta) for ferramenta in ferramentas]


def serializar_ferramenta(request, ferramenta):
	fotos = []
	for foto in ferramenta.fotos.all():
		url = foto.url or (foto.arquivo.url if foto.arquivo else '')
		if not url or url.startswith('blob:'):
			continue
		fotos.append({'id': foto.id, 'url': request.build_absolute_uri(url) if not url.startswith('http') else url})

	localizacoes = list(ferramenta.localizacoes.all())
	localizacao = localizacoes[0] if localizacoes else None

	return {
		'id': ferramenta.id,
		'nome': ferramenta.nome,
		'marca': ferramenta.marca,
		'modelo': ferramenta.modelo,
		'estado_conservacao': ferramenta.estado_conservacao,
		'descricao': ferramenta.descricao,
		'itens_inclusos': ferramenta.itens_inclusos,
		'preco_diaria': ferramenta.preco_diaria,
		'preco_semanal': ferramenta.preco_semanal,
		'periodo_minimo': ferramenta.periodo_minimo,
		'exige_caucao': ferramenta.exige_caucao,
		'politica_cancelamento': ferramenta.politica_cancelamento,
		'entrega': ferramenta.entrega,
		'status_aprovacao': ferramenta.status_aprovacao,
		'disponibilidade': ferramenta.disponibilidade,
		'data_cadastro': ferramenta.data_cadastro,
		'usuario_id': ferramenta.usuario_id,
		'categoria_id': ferramenta.categoria_id,
		'bairro': localizacao.bairro if localizacao else '',
		'cidade': localizacao.cidade if localizacao else '',
		'fotos': fotos,
	}


@api.get('/ferramentas/{ferramenta_id}', response=FerramentaOutput, tags=['Ferramentas'])
def obter_ferramenta(request, ferramenta_id: int):
	ferramenta = get_object_or_404(
		Ferramenta.objects.select_related('usuario', 'categoria').prefetch_related('fotos', 'localizacoes'),
		id=ferramenta_id,
	)
	return serializar_ferramenta(request, ferramenta)


@api.post('/fotos', response=FotoOutput, auth=usuario_bearer, tags=['Fotos'])
def enviar_foto(request, arquivo: UploadedFile = File(...)):
	foto = Foto.objects.create(arquivo=arquivo)
	foto.url = request.build_absolute_uri(foto.arquivo.url)
	foto.save(update_fields=['url'])
	return {'id': foto.id, 'url': foto.url}


@api.post('/ferramentas', response=FerramentaOutput, auth=usuario_bearer, tags=['Ferramentas'])
def criar_ferramenta(request, payload: FerramentaInput):
	if payload.usuario_id != request.auth.id:
		raise HttpError(403, 'Você só pode publicar ferramentas em sua própria conta.')

	categoria = Categoria.objects.filter(id=payload.categoria_id).first()
	if categoria is None:
		raise HttpError(400, 'Categoria não encontrada. Selecione uma categoria válida para continuar.')

	if payload.periodo_minimo < 1:
		raise HttpError(400, 'O período mínimo deve ser maior que zero.')

	with transaction.atomic():
		ferramenta = Ferramenta.objects.create(
			nome=payload.nome,
			marca=payload.marca,
			modelo=payload.modelo,
			estado_conservacao=payload.estado_conservacao,
			descricao=payload.descricao,
			itens_inclusos=payload.itens_inclusos,
			preco_diaria=payload.preco_diaria,
			preco_semanal=payload.preco_semanal,
			periodo_minimo=payload.periodo_minimo,
			exige_caucao=payload.exige_caucao,
			politica_cancelamento=payload.politica_cancelamento,
			entrega=payload.entrega,
			disponibilidade=payload.disponibilidade,
			data_cadastro=date.today(),
			usuario=request.auth,
			categoria=categoria,
		)

		Localizacao.objects.create(
			endereco=payload.endereco,
			bairro=payload.bairro,
			cidade=payload.cidade,
			entrega=payload.entrega,
			ferramenta=ferramenta,
		)
		for url in payload.fotos:
			if not url or url.startswith('blob:'):
				continue
			foto = Foto.objects.filter(url=url, ferramenta__isnull=True).first()
			if foto is not None:
				foto.ferramenta = ferramenta
				foto.save(update_fields=['ferramenta'])
			else:
				Foto.objects.create(url=url, ferramenta=ferramenta)

	return serializar_ferramenta(request, ferramenta)

@api.patch('/ferramentas/{ferramenta_id}', response=FerramentaOutput, auth=usuario_bearer, tags=['Ferramentas'])
def atualizar_ferramenta(request, ferramenta_id: int, payload: FerramentaUpdateInput):
	ferramenta = get_object_or_404(Ferramenta, id=ferramenta_id, usuario=request.auth)

	if payload.nome is not None:
		if not payload.nome.strip():
			raise HttpError(400, 'O nome do anúncio não pode ficar vazio.')
		ferramenta.nome = payload.nome.strip()

	if payload.marca is not None:
		ferramenta.marca = payload.marca.strip()

	if payload.modelo is not None:
		ferramenta.modelo = payload.modelo.strip()

	if payload.estado_conservacao is not None:
		ferramenta.estado_conservacao = payload.estado_conservacao.strip()

	if payload.descricao is not None:
		if not payload.descricao.strip():
			raise HttpError(400, 'A descrição não pode ficar vazia.')
		ferramenta.descricao = payload.descricao.strip()

	if payload.itens_inclusos is not None:
		ferramenta.itens_inclusos = payload.itens_inclusos.strip()

	if payload.preco_diaria is not None:
		if payload.preco_diaria <= 0:
			raise HttpError(400, 'A diária precisa ser maior que zero.')
		ferramenta.preco_diaria = payload.preco_diaria

	if payload.preco_semanal is not None:
		if payload.preco_semanal < 0:
			raise HttpError(400, 'O valor semanal não pode ser negativo.')
		ferramenta.preco_semanal = payload.preco_semanal

	if payload.periodo_minimo is not None:
		if payload.periodo_minimo < 1:
			raise HttpError(400, 'O período mínimo deve ser maior que zero.')
		ferramenta.periodo_minimo = payload.periodo_minimo

	if payload.exige_caucao is not None:
		ferramenta.exige_caucao = payload.exige_caucao

	if payload.politica_cancelamento is not None:
		ferramenta.politica_cancelamento = payload.politica_cancelamento

	if payload.entrega is not None:
		ferramenta.entrega = payload.entrega
		Localizacao.objects.filter(ferramenta=ferramenta).update(entrega=payload.entrega)

	if payload.disponibilidade is not None:
		ferramenta.disponibilidade = payload.disponibilidade

	if payload.categoria_id is not None:
		categoria = get_object_or_404(Categoria, id=payload.categoria_id)
		ferramenta.categoria = categoria

	ferramenta.save()
	return serializar_ferramenta(request, ferramenta)


@api.post('/alugueis', response=AluguelOutput, auth=usuario_bearer, tags=['Aluguéis'])
def solicitar_aluguel(request, payload: AluguelInput):
	with transaction.atomic():
		ferramenta = get_object_or_404(
			Ferramenta.objects.select_for_update(),
			id=payload.ferramenta_id,
		)

		if payload.data_inicio < date.today():
			raise HttpError(400, 'A data de início não pode estar no passado.')
		if payload.data_fim <= payload.data_inicio:
			raise HttpError(400, 'A data de término deve ser posterior à data de início.')
		if (payload.data_fim - payload.data_inicio).days < ferramenta.periodo_minimo:
			raise HttpError(
				400,
				f'O período mínimo para esta ferramenta é de {ferramenta.periodo_minimo} dias.',
			)
		if not ferramenta.disponibilidade:
			raise HttpError(400, 'Esta ferramenta não está disponível para aluguel.')
		if ferramenta.usuario_id == request.auth.id:
			raise HttpError(400, 'Você não pode solicitar o aluguel do seu próprio anúncio.')
		if Aluguel.objects.filter(
			ferramenta=ferramenta,
			data_inicio__lt=payload.data_fim,
			data_fim__gt=payload.data_inicio,
		).exists():
			raise HttpError(400, 'A ferramenta já possui um aluguel neste período.')

		duracao_dias = (payload.data_fim - payload.data_inicio).days
		semanas, dias_restantes = divmod(duracao_dias, 7)
		preco_semanal = ferramenta.preco_semanal or ferramenta.preco_diaria * 7
		valor_total = semanas * preco_semanal + dias_restantes * ferramenta.preco_diaria
		aluguel = Aluguel.objects.create(
			data_inicio=payload.data_inicio,
			data_fim=payload.data_fim,
			valor_total=valor_total,
			ferramenta=ferramenta,
			locatario=request.auth,
		)
	return {
		'id': aluguel.id,
		'ferramenta_id': aluguel.ferramenta_id,
		'data_inicio': aluguel.data_inicio,
		'data_fim': aluguel.data_fim,
		'valor_total': aluguel.valor_total,
	}


@api.get('/alugueis', response=list[AluguelResumoOutput], auth=usuario_bearer, tags=['Aluguéis'])
def listar_meus_alugueis(request):
	alugueis = Aluguel.objects.filter(
		Q(locatario=request.auth) | Q(ferramenta__usuario=request.auth),
	).select_related(
		'ferramenta',
		'avaliacao',
	).order_by(
		'-data_inicio',
		'-id',
	)
	return [
		{
			'id': aluguel.id,
			'ferramenta_id': aluguel.ferramenta_id,
			'ferramenta_nome': aluguel.ferramenta.nome,
			'data_inicio': aluguel.data_inicio,
			'data_fim': aluguel.data_fim,
			'valor_total': aluguel.valor_total,
			'locatario_id': aluguel.locatario_id,
			'locador_id': aluguel.ferramenta.usuario_id,
			'concluido': aluguel.concluido,
			'avaliado': getattr(aluguel, 'avaliacao', None) is not None,
		}
		for aluguel in alugueis
	]


@api.post(
	'/alugueis/{aluguel_id}/concluir',
	response=AluguelConclusaoOutput,
	auth=usuario_bearer,
	tags=['Aluguéis'],
)
def concluir_aluguel(request, aluguel_id: int):
	with transaction.atomic():
		aluguel = get_object_or_404(
			Aluguel.objects.select_for_update().select_related('ferramenta').filter(
				Q(locatario=request.auth) | Q(ferramenta__usuario=request.auth),
			),
			id=aluguel_id,
		)
		if aluguel.concluido:
			raise HttpError(409, 'Este aluguel já foi concluído.')
		atualizados = Aluguel.objects.filter(
			id=aluguel.id,
			concluido=False,
		).update(concluido=True)
		if not atualizados:
			raise HttpError(409, 'Este aluguel já foi concluído.')
	return {'concluido': True}


@api.post(
	'/alugueis/{aluguel_id}/avaliacao',
	response=AvaliacaoOutput,
	auth=usuario_bearer,
	tags=['Avaliações'],
)
def avaliar_aluguel(request, aluguel_id: int, payload: AvaliacaoInput):
	if type(payload.nota) is not int or not 1 <= payload.nota <= 5:
		raise HttpError(400, 'A nota deve ser um número inteiro de 1 a 5.')
	comentario = payload.comentario.strip()
	if len(comentario) > 500:
		raise HttpError(400, 'O comentário deve ter no máximo 500 caracteres.')

	try:
		with transaction.atomic():
			aluguel = get_object_or_404(
				Aluguel.objects.select_for_update().select_related('ferramenta').filter(
					Q(locatario=request.auth) | Q(ferramenta__usuario=request.auth),
				),
				id=aluguel_id,
			)
			if not aluguel.concluido:
				raise HttpError(400, 'O aluguel precisa estar concluído antes da avaliação.')
			if Avaliacao.objects.filter(aluguel=aluguel).exists():
				raise HttpError(409, 'Este aluguel já foi avaliado.')
			avaliacao = Avaliacao.objects.create(
				aluguel=aluguel,
				avaliador=request.auth,
				nota=payload.nota,
				comentario=comentario,
			)
	except IntegrityError as error:
		if Avaliacao.objects.filter(aluguel_id=aluguel_id).exists():
			raise HttpError(409, 'Este aluguel já foi avaliado.') from error
		raise
	return avaliacao


def serializar_negociacao(negociacao):
	return {
		'id': negociacao.id,
		'aluguel_id': negociacao.aluguel_id,
		'data': negociacao.data.isoformat(),
		'mensagem': negociacao.mensagem,
		'tipo': negociacao.tipo,
		'valor_proposto': (
			float(negociacao.valor_proposto)
			if negociacao.valor_proposto is not None
			else None
		),
		'usuario_id': negociacao.usuario_id,
		'usuario_nome': negociacao.usuario.nome,
		'destinatario_id': negociacao.destinatario_id,
		'destinatario_nome': negociacao.destinatario.nome,
	}


@api.get(
	'/alugueis/{aluguel_id}/conversa',
	response=list[NegociacaoOutput],
	auth=usuario_bearer,
	tags=['Negociações'],
)
def listar_conversa_aluguel(request, aluguel_id: int):
	aluguel = get_object_or_404(
		Aluguel.objects.filter(
			Q(locatario=request.auth) | Q(ferramenta__usuario=request.auth),
		),
		id=aluguel_id,
	)
	negociacoes = Negociacao.objects.filter(
		aluguel=aluguel,
	).select_related(
		'usuario',
		'destinatario',
	).order_by(
		'data',
		'id',
	)
	return [serializar_negociacao(negociacao) for negociacao in negociacoes]


@api.post(
	'/alugueis/{aluguel_id}/conversa',
	response=NegociacaoOutput,
	auth=usuario_bearer,
	tags=['Negociações'],
)
def enviar_negociacao(request, aluguel_id: int, payload: NegociacaoInput):
	with transaction.atomic():
		aluguel = get_object_or_404(
			Aluguel.objects.select_for_update().select_related(
				'ferramenta',
				'locatario',
				'ferramenta__usuario',
			).filter(
				Q(locatario=request.auth) | Q(ferramenta__usuario=request.auth),
			),
			id=aluguel_id,
		)
		locador = aluguel.ferramenta.usuario
		destinatario = (
			aluguel.locatario
			if request.auth.id == locador.id
			else locador
		)

		if payload.reenviar_id is not None:
			original = get_object_or_404(
				Negociacao.objects.select_related('usuario', 'destinatario'),
				id=payload.reenviar_id,
				aluguel=aluguel,
				usuario=request.auth,
			)
			negociacao = Negociacao.objects.create(
				aluguel=aluguel,
				usuario=request.auth,
				destinatario=destinatario,
				mensagem=original.mensagem,
				tipo=original.tipo,
				valor_proposto=original.valor_proposto,
			)
		else:
			tipo = payload.tipo.strip().upper()
			mensagem = payload.mensagem.strip()
			if tipo not in ('MENSAGEM', 'PROPOSTA'):
				raise HttpError(400, 'Selecione uma mensagem ou proposta válida.')
			if len(mensagem) > 500:
				raise HttpError(400, 'A mensagem deve ter no máximo 500 caracteres.')
			if tipo == 'MENSAGEM' and not mensagem:
				raise HttpError(400, 'Escreva uma mensagem antes de enviar.')

			valor_proposto = None
			if tipo == 'PROPOSTA':
				try:
					valor_proposto = Decimal(str(payload.valor_proposto))
				except (InvalidOperation, TypeError):
					raise HttpError(400, 'Informe um valor válido para a proposta.')
				if (
					not valor_proposto.is_finite()
					or valor_proposto <= 0
					or valor_proposto > Decimal('99999999.99')
				):
					raise HttpError(400, 'O valor da proposta deve ser maior que zero.')
				if valor_proposto.quantize(Decimal('0.01')) != valor_proposto:
					raise HttpError(400, 'A proposta deve ter no máximo duas casas decimais.')

			if Negociacao.objects.filter(
				aluguel=aluguel,
				usuario=request.auth,
				tipo=tipo,
				mensagem=mensagem,
				valor_proposto=valor_proposto,
			).exists():
				raise HttpError(
					409,
					'Este envio já existe nesta conversa. Use a ação explícita de reenviar.',
				)

			negociacao = Negociacao.objects.create(
				aluguel=aluguel,
				usuario=request.auth,
				destinatario=destinatario,
				mensagem=mensagem,
				tipo=tipo,
				valor_proposto=valor_proposto,
			)

		negociacao = Negociacao.objects.select_related(
			'usuario',
			'destinatario',
		).get(id=negociacao.id)
	return serializar_negociacao(negociacao)


@api.delete('/ferramentas/{ferramenta_id}', auth=usuario_bearer, tags=['Ferramentas'])
def excluir_ferramenta(request, ferramenta_id: int):
	ferramenta = get_object_or_404(Ferramenta, id=ferramenta_id, usuario=request.auth)
	ferramenta.delete()
	return {'sucesso': True}