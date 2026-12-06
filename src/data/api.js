import { createSeed } from './seed.js';
import { createLocalRepository } from './repository.js';

const KEY = 'shih-lab-demo-v1';

function repo() {
  return createLocalRepository(globalThis.localStorage, KEY);
}

export async function loadState() {
  const existing = await repo().load();
  if (!existing || existing.version !== 2) return repo().save(createSeed());
  return existing;
}

export async function resetDemo() {
  return repo().save(createSeed());
}

export async function commit(result) {
  if (!result.ok) return result;
  try {
    const state = await repo().save(result.state);
    return { ...result, state };
  } catch {
    return { ok: false, code: 'storage', error: 'error.storage' };
  }
}
