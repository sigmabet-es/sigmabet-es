export class DgojRotation {
  constructor(state) {
    this.storage = state.storage;
  }

  async fetch(request) {
    const { id, commit } = await request.json();
    if (!/^[a-f0-9]{64}$/.test(id ?? '') || typeof commit !== 'boolean') {
      return new Response('Publicación no válida.', { status: 400 });
    }
    const index = await this.storage.transaction(async (storage) => {
      const key = `publication:${id}`;
      const assigned = await storage.get(key);
      if (assigned !== undefined) return assigned;
      const next = (await storage.get('next')) ?? 0;
      if (commit) {
        await storage.put(key, next);
        await storage.put('next', (next + 1) % 3);
      }
      return next;
    });
    return Response.json({ index }, { headers: { 'Cache-Control': 'private, no-store' } });
  }
}
