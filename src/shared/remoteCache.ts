export const REMOTE_CACHE_PREFIX = 'toolrent:remote-cache:v1:';
export const REMOTE_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export type RemoteCacheEntry<T> = {
    data: T;
    lastReadAt: number;
    copiedAt: number;
};

export type RemoteCacheStorage = {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
    removeItem(key: string): Promise<void>;
    getAllKeys(): Promise<string[]>;
};

function isRemoteCacheEntry(value: unknown): value is RemoteCacheEntry<unknown> {
    if (typeof value !== 'object' || value === null) {
        return false;
    }

    const entry = value as Record<string, unknown>;
    return 'data' in entry
        && typeof entry.lastReadAt === 'number'
        && Number.isFinite(entry.lastReadAt)
        && typeof entry.copiedAt === 'number'
        && Number.isFinite(entry.copiedAt);
}

export function remoteCacheKey(userId: string | null, endpoint: string): string {
    const scope = userId === null ? 'anonymous' : encodeURIComponent(userId);
    return `${REMOTE_CACHE_PREFIX}${scope}:${endpoint}`;
}

export function createRemoteCache(
    storage: RemoteCacheStorage,
    now: () => number = Date.now,
) {
    return {
        async get<T>(key: string): Promise<RemoteCacheEntry<T> | null> {
            const rawValue = await storage.getItem(key);
            if (rawValue === null) {
                return null;
            }

            let parsed: unknown;
            try {
                parsed = JSON.parse(rawValue);
            } catch {
                return null;
            }

            if (!isRemoteCacheEntry(parsed)) {
                return null;
            }

            const age = now() - parsed.copiedAt;
            if (age < 0 || age > REMOTE_CACHE_MAX_AGE_MS) {
                return null;
            }

            return parsed as RemoteCacheEntry<T>;
        },

        async save<T>(key: string, data: T): Promise<RemoteCacheEntry<T>> {
            const timestamp = now();
            const entry: RemoteCacheEntry<T> = {
                data,
                lastReadAt: timestamp,
                copiedAt: timestamp,
            };
            await storage.setItem(key, JSON.stringify(entry));
            return entry;
        },

        async invalidateUser(userId: string | null): Promise<void> {
            const scope = userId === null ? 'anonymous' : encodeURIComponent(userId);
            const userPrefix = `${REMOTE_CACHE_PREFIX}${scope}:`;
            const keys = (await storage.getAllKeys()).filter((key) => key.startsWith(userPrefix));
            if (keys.length > 0) {
                await Promise.all(keys.map((key) => storage.removeItem(key)));
            }
        },

        async clear(): Promise<void> {
            const keys = (await storage.getAllKeys())
                .filter((key) => key.startsWith(REMOTE_CACHE_PREFIX));
            if (keys.length > 0) {
                await Promise.all(keys.map((key) => storage.removeItem(key)));
            }
        },
    };
}
