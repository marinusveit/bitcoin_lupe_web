/** Interner Pfad mit dem Basis-Pfad der Website davor: `/simulator/` wird bei `base: '/bitcoin/'` zu `/bitcoin/simulator/`. */
export function withBase(path: string, base: string = import.meta.env.BASE_URL): string {
  if (!path.startsWith('/') || path.startsWith('//')) return path;
  return base.replace(/\/$/, '') + path;
}
