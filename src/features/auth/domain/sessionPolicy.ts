const PRIVATE_ROUTES = new Set([
    'perfil',
    'meus-anuncios',
    'alugueis',
    'aluguel-conversa',
    'solicitar-aluguel',
    'anuncio',
    'anuncio-detalhes',
    'anuncio-fotos',
    'anuncio-preco',
    'anuncio-localizacao',
    'anuncio-revisao',
]);

export function isPrivateRoute(segments: readonly string[]) {
    return PRIVATE_ROUTES.has(segments[0] ?? '');
}

export function getProtectedReturnTo(pathname: string, params: Record<string, unknown>) {
    const segments = pathname.split('/').filter(Boolean);
    if (!isPrivateRoute(segments)) {
        return '/home';
    }

    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
        if (key === 'returnTo' || key === 'authRequired') {
            continue;
        }
        if (typeof value === 'string') {
            query.append(key, value);
        } else if (Array.isArray(value)) {
            for (const item of value) {
                if (typeof item === 'string') {
                    query.append(key, item);
                }
            }
        }
    }

    const search = query.toString();
    return `${pathname}${search ? `?${search}` : ''}`;
}

export function resolvePostAuthDestination(returnTo?: string | string[]) {
    const destination = Array.isArray(returnTo) ? returnTo[0] : returnTo;
    if (!destination || !destination.startsWith('/') || destination.startsWith('//')) {
        return '/home';
    }

    const pathname = destination.split(/[?#]/, 1)[0];
    if (
        pathname.includes('\\')
        || pathname.startsWith('/\\/')
        || ['/login', '/cadastro', '/recuperar-senha', '/redefinir-senha'].includes(pathname)
    ) {
        return '/home';
    }

    return destination;
}
