type CacheEntry<T> = {
    expiresAt: number | null;
    value: Promise<T>;
};

export function createQueryCache<T>(ttlMs: number, now: () => number = Date.now) {
    const entries = new Map<string, CacheEntry<T>>();
    let generation = 0;

    return {
        getOrLoad(key: string, load: () => Promise<T>): Promise<T> {
            const currentTime = now();
            for (const [entryKey, entry] of entries) {
                if (entry.expiresAt !== null && entry.expiresAt <= currentTime) {
                    entries.delete(entryKey);
                }
            }

            const cached = entries.get(key);
            if (cached) {
                return cached.value;
            }

            const loadGeneration = generation;
            const entry: CacheEntry<T> = {
                expiresAt: null,
                value: Promise.resolve().then(load),
            };
            entry.value = entry.value.then(
                (value) => {
                    if (generation === loadGeneration && entries.get(key) === entry) {
                        entry.expiresAt = now() + ttlMs;
                    }
                    return value;
                },
                (error: unknown) => {
                    if (entries.get(key) === entry) entries.delete(key);
                    throw error;
                },
            );
            entries.set(key, entry);
            return entry.value;
        },

        clear(): void {
            generation += 1;
            entries.clear();
        },
    };
}
