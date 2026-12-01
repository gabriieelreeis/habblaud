import { mkdirSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tempDir } from '../test/fixtures';
import { HABBO_ASSETS_ROUTE, HABBO_FURNI_ROUTE, createHabboAssetsHandler } from './habbo-assets';

describe('peças do Habbo', () => {
  const tmp = tempDir();
  const dir = join(tmp.dir, 'habbo-assets');
  let server: http.Server;
  let base = '';

  beforeAll(async () => {
    mkdirSync(join(dir, 'sub'), { recursive: true });
    writeFileSync(join(dir, 'hh_test.swf'), 'swf');
    writeFileSync(join(dir, 'figuremap.xml'), '<map/>');
    writeFileSync(join(dir, 'notes.txt'), 'x');
    writeFileSync(join(tmp.dir, 'secret.xml'), 'x');
    const serve = createHabboAssetsHandler(dir);
    server = http.createServer((req, res) => serve(req, res, new URL(req.url ?? '/', 'http://localhost').pathname));
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}${HABBO_ASSETS_ROUTE}`;
  });

  afterAll(() => {
    server.close();
    tmp.cleanup();
  });

  it('entrega .swf e .xml da pasta, com revalidação', async () => {
    const res = await fetch(`${base}hh_test.swf`);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('swf');
    const again = await fetch(`${base}hh_test.swf`, { headers: { 'If-None-Match': res.headers.get('etag')! } });
    expect(again.status).toBe(304);
    expect((await fetch(`${base}figuremap.xml`)).headers.get('content-type')).toContain('xml');
  });

  it('não sai da pasta nem entrega outro tipo', async () => {
    for (const name of ['..%2Fsecret.xml', '%2e%2e/secret.xml', 'sub/x.swf', 'notes.txt', 'faltando.swf', '']) {
      expect((await fetch(base + name)).status, name).toBe(404);
    }
    expect((await fetch(`${base}hh_test.swf`, { method: 'POST' })).status).toBe(404);
  });

  it('os mobis saem da própria pasta, no próprio caminho', async () => {
    const serve = createHabboAssetsHandler(dir, HABBO_FURNI_ROUTE);
    const furni = http.createServer((req, res) => serve(req, res, new URL(req.url ?? '/', 'http://localhost').pathname));
    await new Promise<void>((done) => furni.listen(0, '127.0.0.1', done));
    const res = await fetch(`http://127.0.0.1:${(furni.address() as AddressInfo).port}${HABBO_FURNI_ROUTE}hh_test.swf`);
    expect(await res.text()).toBe('swf');
    furni.close();
  });
});
