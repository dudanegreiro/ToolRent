import { remoteCacheKey } from './remoteCache';
import type { RemoteCacheEntry } from './remoteCache';
import type { OfflineStatus } from './offlineStatus';

type ApiSession = {
    usuarioId: string;
    token: string;
};

type ApiRemoteCache = {
    get<T>(key: string): Promise<RemoteCacheEntry<T> | null>;
    save<T>(key: string, data: T): Promise<RemoteCacheEntry<T>>;
    invalidateUser(userId: string | null): Promise<void>;
};

type ApiRequestDependencies = {
    apiUrl: string;
    getSession(): Promise<ApiSession | null>;
    fetcher: typeof fetch;
    cache: ApiRemoteCache;
    updateStatus(status: Partial<OfflineStatus>): void;
};

export async function apiRequest<T>(
    path: string,
    options: RequestInit,
    dependencies: ApiRequestDependencies,
): Promise<T> {
    const session = await dependencies.getSession();
    const method = options.method?.toUpperCase() ?? 'GET';
    const isRead = method === 'GET';
    const cacheKey = remoteCacheKey(
        session?.usuarioId ?? null,
        `${dependencies.apiUrl}${path}`,
    );
    let response: Response;

    try {
        response = await dependencies.fetcher(`${dependencies.apiUrl}${path}`, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...(session ? { Authorization: `Bearer ${session.token}` } : {}),
                ...options.headers,
            },
        });
    } catch {
        dependencies.updateStatus({
            offline: true,
            message: isRead
                ? null
                : 'A alteração não foi confirmada porque não foi possível conectar. Os dados locais válidos foram preservados.',
        });

        if (isRead) {
            let cached: RemoteCacheEntry<T> | null;
            try {
                cached = await dependencies.cache.get<T>(cacheKey);
            } catch {
                dependencies.updateStatus({
                    offline: true,
                    message: 'Sem conexão e não foi possível acessar a cópia local.',
                });
                throw new Error('Sem conexão e não foi possível acessar a cópia local.');
            }

            if (cached) {
                dependencies.updateStatus({
                    offline: true,
                    lastReadAt: cached.lastReadAt,
                    copiedAt: cached.copiedAt,
                    message: null,
                });
                return cached.data;
            }

            dependencies.updateStatus({
                offline: true,
                message: 'Sem conexão e não há uma cópia local válida para esta consulta.',
            });
            throw new Error('Sem conexão e não há uma cópia local válida para esta consulta.');
        }

        throw new Error('A alteração não foi confirmada porque não foi possível conectar ao servidor.');
    }

    const body = await response.json().catch(() => null);

    dependencies.updateStatus({ offline: false, message: null });

    if (!response.ok) {
        const message = typeof body?.detail === 'string'
            ? body.detail
            : Array.isArray(body?.detail)
                ? body.detail
                    .map((error: { msg?: string }) => error.msg ?? 'Campo inválido.')
                    .join(' ')
                : 'Não foi possível concluir a operação.';
        throw new Error(message);
    }

    if (isRead) {
        try {
            const cached = await dependencies.cache.save(cacheKey, body);
            dependencies.updateStatus({
                lastReadAt: cached.lastReadAt,
                copiedAt: cached.copiedAt,
            });
        } catch {
            dependencies.updateStatus({
                message: 'Leitura confirmada, mas não foi possível atualizar a cópia local.',
            });
        }
    } else {
        try {
            await dependencies.cache.invalidateUser(session?.usuarioId ?? null);
        } catch {
            dependencies.updateStatus({
                message: 'Alteração confirmada, mas não foi possível atualizar a cópia local.',
            });
        }
    }

    return body as T;
}
