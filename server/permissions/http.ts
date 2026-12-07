// Rotas de /api/permissions (responder pelo escritório). A trava (bind local + Host local) já foi
// conferida em http/app.ts; o guard (http/guard.ts) já exigiu JSON e Origin local nos POST (contra CSRF).
//
//   GET  /api/permissions/settings        (página)  {returnWhenUnwatched}: a opção salva no servidor
//   POST /api/permissions/settings        (página)  {returnWhenUnwatched: boolean}: muda e salva a opção
//   POST /api/permissions                 (hook)    registra o pedido: 201 {id, expiresAt} ou 200 {skip}
//                                                   (o hook do Codex manda também provider: "codex", account e codexHome;
//                                                   numa thread do canal paralelo: 200 {skip: "parallel"})
//                                                   (os do OpenCode não passam por aqui: a fonte dele os registra)
//   GET  /api/permissions/:id/wait        (hook)    long-poll: {status: pending | decided | released}
//   GET  /api/permissions/:id             (página)  detalhe com os argumentos (comando, diff...)
//   POST /api/permissions/:id/decision    (página)  {behavior: allow | deny | terminal | answer, message?, answers?, forSession?, ...}
//                                                   (pedido 'parallel': a decisão vai ao app-server do Codex; 503 = canal fora)
//
// As chamadas do hook do Codex (o registro com provider "codex" e a espera dos pedidos que ele registrou) passam pela
// guarda do hook (verifyHookCall, codex/http.ts): de fora do loopback só com nonce e prova da chave local (senão 403,
// sem efeito nenhum), e com a prova a resposta leva a do servidor, sem a qual o hook não decide. As do hook do Claude
// nunca: no Docker elas também chegam pelo gateway e sem prova.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { type CodexHookAuth, verifyHookCall } from '../codex/http';
import { HttpError, readJson, sendJson } from '../http/app';
import { log } from '../log';
import { InvalidRequest, parseDecision, WAIT_MAX_MS, type PermissionRegistry } from './registry';
import type { PermissionSettingsStore } from './settings';
import { tr } from '../../shared/i18n';

const ITEM = /^\/api\/permissions\/([^/]+)(?:\/(wait|decision))?$/;
/** Sem a guarda do processo: só o loopback (nenhuma chave, nenhuma prova vale). */
const LOOPBACK_ONLY: CodexHookAuth = { key: undefined, check: () => false, inDocker: false };
/** Ids do hook do Codex lembrados, bem acima de MAX_PENDING: o mais antigo que sai já não espera nada. */
const CODEX_IDS_MAX = 1_024;

function methodNotAllowed(res: ServerResponse, allow: string): void {
  res.setHeader('Allow', allow);
  sendJson(res, 405, { error: tr('método não permitido') });
}

function fail(res: ServerResponse, err: unknown): void {
  if (res.headersSent) return void res.destroy();
  if (err instanceof HttpError) sendJson(res, err.status, { error: err.message });
  else if (err instanceof InvalidRequest) sendJson(res, 400, { error: err.message });
  else sendJson(res, 500, { error: tr('erro interno') });
}

/** Tempo de espera pedido em `?timeout=` (segundos), limitado a WAIT_MAX_MS. */
export function waitMs(url: URL): number {
  const raw = Number(url.searchParams.get('timeout'));
  if (!Number.isFinite(raw) || raw <= 0) return WAIT_MAX_MS;
  return Math.min(WAIT_MAX_MS, Math.max(50, raw * 1_000));
}

export function createPermissionRoutes(
  registry: PermissionRegistry,
  settings?: PermissionSettingsStore,
): (req: IncomingMessage, res: ServerResponse, path: string, codexHook?: CodexHookAuth) => void {
  /**
   * Pedidos que o hook do Codex registrou: a espera deles passa pela mesma guarda. O registro não serve para saber:
   * o detalhe some assim que há decisão, justamente a resposta que precisa da prova.
   */
  const codexIds = new Set<string>();

  /** Chamada do hook do Codex: false = recusada (já respondeu 403). Com a prova, a resposta já leva a do servidor. */
  const codexAllowed = (req: IncomingMessage, res: ServerResponse, codexHook: CodexHookAuth | undefined): boolean => {
    if (verifyHookCall(req, res, codexHook ?? LOOPBACK_ONLY) !== 'denied') return true;
    sendJson(res, 403, { error: tr('pedidos do hook do Codex só são aceitos pelo próprio computador (no Docker, com a prova da chave do hook)') });
    return false;
  };

  const register = async (req: IncomingMessage, res: ServerResponse, codexHook: CodexHookAuth | undefined) => {
    const body = await readJson(req);
    const codex = !!body && typeof body === 'object' && (body as { provider?: unknown }).provider === 'codex';
    if (codex && !codexAllowed(req, res, codexHook)) return;
    const r = registry.register(body);
    if ('skip' in r) return sendJson(res, 200, { skip: r.skip });
    if (codex) {
      codexIds.add(r.id);
      if (codexIds.size > CODEX_IDS_MAX) codexIds.delete(codexIds.values().next().value!);
    }
    sendJson(res, 201, r);
  };

  const wait = (req: IncomingMessage, res: ServerResponse, id: string, codexHook: CodexHookAuth | undefined) => {
    if (codexIds.has(id) && !codexAllowed(req, res, codexHook)) return;
    const w = registry.wait(id, waitMs(new URL(req.url ?? '/', 'http://localhost')));
    if (!w) {
      codexIds.delete(id);
      return sendJson(res, 404, { error: tr('pedido desconhecido') });
    }
    req.socket.setTimeout(0);
    // Conexão fechada antes da resposta (o hook morreu ou desistiu): larga a espera.
    res.on('close', () => {
      if (!res.writableEnded) w.cancel();
    });
    w.result.then(
      (result) => {
        if (result.status !== 'pending') codexIds.delete(id);
        if (!res.destroyed && !res.writableEnded) sendJson(res, 200, result);
      },
      (err) => fail(res, err),
    );
  };

  const decide = async (req: IncomingMessage, res: ServerResponse, id: string) => {
    const d = parseDecision(await readJson(req));
    if (!d) {
      throw new HttpError(400, 'esperado {behavior: "allow" | "deny" | "terminal", message?, interrupt?, suggestion?, forSession?} ou {behavior: "answer", answers: [{question, options?, other?}]}');
    }
    // Pedido do OpenCode: a decisão vai ao serviço dele antes de responder (decideAsync espera).
    const provider = registry.detail(id)?.provider;
    const r = await registry.decideAsync(id, d);
    if (typeof r === 'object') return sendJson(res, 502, { error: tr('o OpenCode não recebeu a resposta ({0}); responda no próprio OpenCode', [r.error]) });
    switch (r) {
      case 'ok':
        return sendJson(res, 200, { ok: true });
      case 'not-found':
        return sendJson(res, 404, { error: tr('pedido desconhecido: já foi respondido, expirou ou foi respondido no terminal') });
      case 'conflict':
        return sendJson(res, 409, { error: tr('este pedido já foi respondido') });
      case 'invalid':
        return sendJson(res, 400, { error: tr('sugestão de regra desconhecida (ou "nesta sessão") para este pedido') });
      case 'invalid-answer':
        return sendJson(res, 400, { error: tr('resposta que não serve para este pedido: pergunta se responde com "answer" (cada pergunta uma vez, com as opções dela); os outros pedidos, com "allow" ou "deny"') });
      case 'unsupported':
        if (provider === 'opencode') return sendJson(res, 400, { error: tr('o OpenCode não aceita interromper nem "responder no terminal" pelo Habblaud: aprove, recuse (com um motivo, se quiser) ou responda no próprio OpenCode') });
        return sendJson(res, 400, { error: tr('o Codex não aceita esta resposta pelo Habblaud (interromper, "sempre permitir" ou uma decisão que o pedido não oferece): aprove, recuse ou responda no terminal') });
      case 'unavailable':
        return sendJson(res, 503, { error: tr('o canal com o Codex não está disponível agora: responda no terminal') });
      default: {
        // Um DecideResult novo sem tratamento aqui: o tsc acusa (never), e a página nunca fica sem resposta.
        const unknown: never = r;
        log.warnOnce(`permissions-decide-result:${String(unknown)}`, tr('Pedidos de permissão: resultado de decisão sem tratamento na rota ({0}).', [String(unknown)]));
        return sendJson(res, 500, { error: tr('erro interno') });
      }
    }
  };

  const changeSetting = async (req: IncomingMessage, res: ServerResponse) => {
    const body = await readJson(req);
    const b = body as { returnWhenUnwatched?: unknown } | null;
    if (typeof b?.returnWhenUnwatched !== 'boolean') throw new HttpError(400, tr('esperado {returnWhenUnwatched: boolean}'));
    settings!.set(b.returnWhenUnwatched);
    sendJson(res, 200, { ok: true, ...settings!.get() });
  };

  return (req, res, path, codexHook) => {
    const method = req.method ?? 'GET';
    if (path === '/api/permissions/settings') {
      if (!settings) return sendJson(res, 404, { error: tr('rota desconhecida') });
      if (method === 'GET' || method === 'HEAD') return sendJson(res, 200, settings.get());
      if (method !== 'POST') return methodNotAllowed(res, 'GET, POST');
      return void changeSetting(req, res).catch((err) => fail(res, err));
    }
    if (path === '/api/permissions') {
      if (method !== 'POST') return methodNotAllowed(res, 'POST');
      register(req, res, codexHook).catch((err) => fail(res, err));
      return;
    }
    const m = ITEM.exec(path);
    if (!m) return sendJson(res, 404, { error: tr('rota desconhecida') });
    let id: string;
    try {
      id = decodeURIComponent(m[1]);
    } catch {
      return sendJson(res, 400, { error: tr('id inválido') });
    }
    if (m[2] === 'wait') {
      if (method !== 'GET') return methodNotAllowed(res, 'GET');
      return wait(req, res, id, codexHook);
    }
    if (m[2] === 'decision') {
      if (method !== 'POST') return methodNotAllowed(res, 'POST');
      decide(req, res, id).catch((err) => fail(res, err));
      return;
    }
    if (method !== 'GET' && method !== 'HEAD') return methodNotAllowed(res, 'GET');
    const detail = registry.detail(id);
    if (detail) sendJson(res, 200, detail);
    else sendJson(res, 404, { error: tr('pedido desconhecido') });
  };
}
