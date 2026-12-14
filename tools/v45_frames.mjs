import { randomUUID } from 'node:crypto';

// The V45 renderer reads the same pixels used by the determinism checks. Keep binary
// frames off the browser automation channel (PNG, base64, JSON and a second PNG decode).
// One outstanding POST per worker. The first QA frame must keep its own storage.
export function framePipe(width, height) {
  const endpoint = '/frames/' + randomUUID();
  const size = width * height * 4;
  let pixels = null,
    busy = false;
  return {
    endpoint,
    async receive(req, res) {
      if (
        req.method !== 'POST' ||
        busy ||
        pixels ||
        req.headers.origin !== 'http://127.0.0.1:' + req.socket.localPort ||
        Number(req.headers['content-length']) !== size
      ) {
        res.writeHead(400);
        res.end();
        return;
      }
      busy = true;
      try {
        const buf = Buffer.allocUnsafe(size);
        let offset = 0;
        for await (const bytes of req) {
          offset += bytes.copy(buf, offset);
        }
        if (offset !== size) throw Error('Truncated V45 frame');
        pixels = buf;
        res.writeHead(204);
        res.end();
      } catch {
        res.destroy();
      } finally {
        busy = false;
      }
    },
    take() {
      if (!pixels) throw Error('Missing V45 RGBA frame');
      const buffer = pixels;
      pixels = null;
      return buffer;
    },
  };
}
