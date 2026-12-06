/**
 * Storage port. Screens never read localStorage themselves.
 * `load` returns null when nothing is stored.
 * `save` writes the whole app state and returns a deep copy.
 * Phase 2 can replace this with Supabase or Firebase as long as load/save/clear stay async.
 */
export function createLocalRepository(storage, key = 'shih-lab-demo-v1') {
  return {
    async load() {
      const raw = storage.getItem(key);
      if (!raw) return null;
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    },
    async save(state) {
      const raw = JSON.stringify(state);
      storage.setItem(key, raw);
      return JSON.parse(raw);
    },
    async clear() {
      storage.removeItem(key);
    },
  };
}

export function createMemoryStorage() {
  const memory = new Map();
  return {
    getItem(key) {
      return memory.has(key) ? memory.get(key) : null;
    },
    setItem(key, value) {
      memory.set(key, String(value));
    },
    removeItem(key) {
      memory.delete(key);
    },
  };
}
