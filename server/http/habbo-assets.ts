// Peças originais do Habbo baixadas para o computador (`npm run habbo:assets`): o cliente monta os avatares com elas.
// Só entrega os .swf (lidos como dados) e os .xml da pasta, por nome simples, sem subpastas.
import { createReadStream, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import { etagOf, isNotModified } from './static';

export const HABBO_ASSETS_ROUTE = '/habbo-assets/';
const NAME = /^[\w-]+\.(swf|xml)$/;
const MIME: Record<string, string> = { swf: 'application/octet-stream', xml: 'application/xml; charset=utf-8' };

/** Os mobis do escritório (`npm run habbo:furni`). */
export const HABBO_FURNI_ROUTE = '/habbo-furni/';

export function createHabboAssetsHandler(dir: string, route: string = HABBO_ASSETS_ROUTE): (req: IncomingMessage, res: ServerResponse, pathname: string) => void {
  return (req, res, pathname) => {
    const name = pathname.slice(route.length);
    const kind = NAME.exec(name)?.[1];
    const path = join(dir, name);
    let st;
    try {
      st = kind && (req.method === 'GET' || req.method === 'HEAD') ? statSync(path) : undefined;
    } catch {
      st = undefined;
    }
    if (!kind || !st?.isFile()) {
      res.writeHead(404, { 'Cache-Control': 'no-cache' });
      res.end();
      return;
    }
    const etag = etagOf(st);
    // as peças não mudam: o navegador guarda por uma semana e depois só confirma
    const headers = { 'Cache-Control': 'private, max-age=604800', ETag: etag, 'X-Content-Type-Options': 'nosniff' };
    if (isNotModified(req, etag, st.mtimeMs)) {
      res.writeHead(304, headers);
      res.end();
      return;
    }
    res.writeHead(200, { ...headers, 'Content-Type': MIME[kind], 'Content-Length': st.size, 'Content-Disposition': 'attachment' });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    createReadStream(path)
      .on('error', () => res.destroy())
      .pipe(res);
  };
}
