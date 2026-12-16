import { ApiSpecEntry, ChangelogEntry, DocPage, ServiceStatus } from './types.js';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

export const ID_RE = /^[A-Za-z0-9._-]{1,120}$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const STATUSES: ServiceStatus[] = ['stable', 'beta', 'deprecated'];
const CHANGE_TYPES: ChangelogEntry['type'][] = ['major', 'minor', 'patch'];

const MAX_SHORT = 200;
const MAX_TEXT = 5_000;
const MAX_CONTENT = 1_000_000;
const MAX_YAML = 4_000_000;

export const today = () => new Date().toISOString().slice(0, 10);

/** Optional string field: undefined stays undefined, wrong type / too long -> 400. */
export function optStr(value: unknown, field: string, max = MAX_SHORT): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw new HttpError(400, `"${field}" matn bo‘lishi kerak`);
  if (value.length > max) throw new HttpError(400, `"${field}" juda uzun (maks. ${max})`);
  return value;
}

export function reqStr(value: unknown, field: string, max = MAX_SHORT): string {
  const v = optStr(value, field, max);
  if (v === undefined || !v.trim()) throw new HttpError(400, `"${field}" majburiy`);
  return v.trim();
}

export function reqId(value: unknown, field = 'id'): string {
  const v = reqStr(value, field, 120);
  if (!ID_RE.test(v)) {
    throw new HttpError(400, `"${field}" faqat lotin harflari, raqam, ".", "_" va "-" dan iborat bo‘lishi kerak`);
  }
  return v;
}

export function optId(value: unknown, field = 'id'): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  return reqId(value, field);
}

export function optColor(value: unknown): string | undefined {
  const v = optStr(value, 'accentColor', 7);
  if (v !== undefined && !HEX_COLOR_RE.test(v)) throw new HttpError(400, '"accentColor" #RRGGBB formatida bo‘lishi kerak');
  return v;
}

/** Only http(s) links are accepted so the UI never renders javascript:/data: hrefs. */
export function optUrl(value: unknown, field: string): string | undefined {
  const v = optStr(value, field, 500);
  if (v === undefined || v === '') return v;
  try {
    const u = new URL(v);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error();
  } catch {
    throw new HttpError(400, `"${field}" http(s) URL bo‘lishi kerak`);
  }
  return v;
}

export function optStatus(value: unknown): ServiceStatus | undefined {
  if (value === undefined) return undefined;
  if (!STATUSES.includes(value as ServiceStatus)) {
    throw new HttpError(400, `"status" quyidagilardan biri bo‘lishi kerak: ${STATUSES.join(', ')}`);
  }
  return value as ServiceStatus;
}

export function optStrArray(value: unknown, field: string, maxItems = 50): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length > maxItems) {
    throw new HttpError(400, `"${field}" massiv bo‘lishi kerak (maks. ${maxItems})`);
  }
  return value.map((v, i) => reqStr(v, `${field}[${i}]`, MAX_SHORT));
}

export const optText = (v: unknown, f: string) => optStr(v, f, MAX_TEXT);
export const optContent = (v: unknown, f: string) => optStr(v, f, MAX_CONTENT);
export const optYaml = (v: unknown, f: string) => optStr(v, f, MAX_YAML);

export function sanitizeDoc(raw: any): DocPage {
  const id = reqId(raw?.id);
  return {
    id,
    slug: optStr(raw.slug, 'slug') || id,
    title: reqStr(raw.title, 'title'),
    category: optStr(raw.category, 'category')?.trim() || 'Guides',
    content: optContent(raw.content, 'content') || '',
    updatedAt: today(),
    author: optStr(raw.author, 'author')?.trim() || 'Developer',
  };
}

export function sanitizeSpec(raw: any): ApiSpecEntry {
  const yaml = optYaml(raw?.yaml, 'yaml');
  if (yaml === undefined) throw new HttpError(400, '"yaml" majburiy');
  return {
    id: optId(raw.id) || `spec-${Date.now().toString(36)}`,
    name: reqStr(raw.name, 'name'),
    version: optStr(raw.version, 'version', 50)?.trim() || '1.0.0',
    yaml,
    updatedAt: today(),
  };
}

export function sanitizeChangelog(raw: any): ChangelogEntry {
  const type = CHANGE_TYPES.includes(raw?.type) ? raw.type : 'minor';
  return {
    version: reqStr(raw?.version, 'version', 50),
    date: optStr(raw.date, 'date', 30) || today(),
    type,
    changes: optStrArray(raw.changes, 'changes', 200) || [],
  };
}

export function sanitizeArray<T>(value: unknown, field: string, fn: (raw: any) => T, max = 500): T[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > max) {
    throw new HttpError(400, `"${field}" massiv bo‘lishi kerak (maks. ${max})`);
  }
  return value.map(fn);
}

export function assertUniqueIds(items: { id: string }[], field: string) {
  const seen = new Set<string>();
  for (const it of items) {
    if (seen.has(it.id)) throw new HttpError(400, `"${field}" ichida takroriy id: ${it.id}`);
    seen.add(it.id);
  }
}
