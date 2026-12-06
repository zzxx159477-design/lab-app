export function ok(extra = {}) {
  return { ok: true, ...extra };
}

export function fail(code, error, extra = {}) {
  return { ok: false, code, error, ...extra };
}
