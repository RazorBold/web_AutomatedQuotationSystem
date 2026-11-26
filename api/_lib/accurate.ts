/**
 * Accurate Online client (server only), API Token method:
 *   Authorization: Bearer <ACCURATE_API_TOKEN>, X-Api-Timestamp, X-Api-Signature (HMAC-SHA256 of the timestamp).
 * The database host comes from POST account.accurate.id/api/api-token.do and is cached per instance.
 * Env: ACCURATE_API_TOKEN, ACCURATE_SIGNATURE_SECRET, optional ACCURATE_HOST. Reference: docs/accurate-api.md.
 */
import { accurateSignature, accurateTimestamp, flattenParams, type AccurateValue } from '../../src/utils/accurate.js';

const ACCOUNT_URL = 'https://account.accurate.id';

export class AccurateError extends Error {
  constructor(
    message: string,
    public status: number,
    public body: unknown
  ) {
    super(message);
  }
}

export interface AccurateResponse<T = unknown> {
  s: boolean;
  d: T;
  r?: unknown;
  sp?: { page: number; pageSize: number; pageCount: number; rowCount: number };
}

export function accurateConfigured(): boolean {
  return Boolean(process.env.ACCURATE_API_TOKEN && process.env.ACCURATE_SIGNATURE_SECRET);
}

function findKey(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== 'object') return undefined;
  if (key in (obj as Record<string, unknown>)) return (obj as Record<string, unknown>)[key];
  for (const v of Object.values(obj as Record<string, unknown>)) {
    const f = findKey(v, key);
    if (f) return f;
  }
  return undefined;
}

export class AccurateClient {
  private host: string | null;

  constructor(
    private apiToken = process.env.ACCURATE_API_TOKEN ?? '',
    private signatureSecret = process.env.ACCURATE_SIGNATURE_SECRET ?? '',
    host = process.env.ACCURATE_HOST || null
  ) {
    if (!apiToken || !signatureSecret) throw new Error('Accurate belum disambungkan: ACCURATE_API_TOKEN dan ACCURATE_SIGNATURE_SECRET wajib diisi.');
    this.host = host ? AccurateClient.cleanHost(host) : null;
  }

  private static cleanHost(h: string) {
    const withScheme = /^https?:\/\//.test(h) ? h : `https://${h}`;
    return withScheme.replace(/\/+$/, '').replace(/\/accurate$/, '');
  }

  private async headers(): Promise<Record<string, string>> {
    const ts = accurateTimestamp();
    return {
      Authorization: `Bearer ${this.apiToken}`,
      'X-Api-Timestamp': ts,
      'X-Api-Signature': await accurateSignature(this.signatureSecret, ts),
      Accept: 'application/json',
    };
  }

  async raw<T = unknown>(method: 'GET' | 'POST' | 'DELETE', url: string, params?: Record<string, AccurateValue>): Promise<AccurateResponse<T>> {
    const init: RequestInit = { method, headers: await this.headers() };
    const form = new URLSearchParams(flattenParams(params ?? {}));
    if (method === 'POST') {
      (init.headers as Record<string, string>)['Content-Type'] = 'application/x-www-form-urlencoded; charset=UTF-8';
      init.body = form.toString();
    } else if ([...form].length) {
      url += (url.includes('?') ? '&' : '?') + form.toString();
    }
    const res = await fetch(url, init);
    const text = await res.text();
    let body: any;
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
    if (!res.ok || (body && typeof body === 'object' && body.s === false)) {
      const detail =
        body && typeof body === 'object'
          ? [body.d, body.error_description, body.error, body.message].flat().filter(x => typeof x === 'string').join('; ')
          : String(text).slice(0, 300);
      throw new AccurateError(`Accurate menolak (${res.status}) ${url.split('?')[0].replace(/^https:\/\/[^/]+/, '')}: ${detail || 'tanpa keterangan'}`, res.status, body);
    }
    return body as AccurateResponse<T>;
  }

  /** Database info for this token (includes the host). */
  tokenInfo() {
    return this.raw('POST', `${ACCOUNT_URL}/api/api-token.do`);
  }

  async resolveHost(): Promise<string> {
    if (this.host) return this.host;
    const info = await this.tokenInfo();
    const host = findKey(info, 'host');
    if (typeof host !== 'string' || !host) throw new Error('Host database Accurate tidak ditemukan di respons api-token.do.');
    this.host = AccurateClient.cleanHost(host);
    return this.host;
  }

  async call<T = unknown>(method: 'GET' | 'POST' | 'DELETE', moduleAction: string, params?: Record<string, AccurateValue>) {
    const host = await this.resolveHost();
    return this.raw<T>(method, `${host}/accurate/api/${moduleAction}.do`, params);
  }

  list<T = Record<string, unknown>[]>(
    module: string,
    opt: { fields?: string; page?: number; pageSize?: number; sort?: string; filter?: Record<string, { op?: string; val: string[] }> } = {}
  ) {
    return this.call<T>('GET', `${module}/list`, {
      fields: opt.fields,
      'sp.page': opt.page ?? 1,
      'sp.pageSize': opt.pageSize ?? 20,
      'sp.sort': opt.sort,
      filter: opt.filter as AccurateValue,
    });
  }

  detail<T = Record<string, unknown>>(module: string, id: number | string) {
    return this.call<T>('GET', `${module}/detail`, { id });
  }

  save<T = Record<string, unknown>>(module: string, data: Record<string, AccurateValue>) {
    return this.call<T>('POST', `${module}/save`, data);
  }

  remove(module: string, id: number | string) {
    return this.call('DELETE', `${module}/delete`, { id });
  }
}
