import cors from 'cors';
import crypto from 'node:crypto';
import express, { NextFunction, Request, RequestHandler, Response } from 'express';
import { mutateDb, readDb } from './db.js';
import { ChangelogEntry, DatabaseSchema, DiagramEntry, DocPage, Microservice, Project } from './types.js';
import {
  assertUniqueIds,
  HttpError,
  optColor,
  optContent,
  optId,
  sanitizeDiagramFields,
  optStatus,
  optStr,
  optStrArray,
  optText,
  optUrl,
  optYaml,
  reqId,
  reqStr,
  sanitizeArray,
  sanitizeChangelog,
  sanitizeDoc,
  sanitizeSpec,
  today,
} from './validation.js';

const PORT = Number(process.env.PORT) || 4000;
// Default to loopback so the unauthenticated dev server is not exposed on the LAN.
const HOST = process.env.HOST || '127.0.0.1';
const API_KEY = process.env.API_KEY?.trim() || '';
const CORS_ORIGINS = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const app = express();
app.disable('x-powered-by');

/* ---------- helpers ---------- */

/** Express 4 does not catch rejected promises; forward them to the error handler. */
const handle =
  (fn: (req: Request<Record<string, string>>, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => {
    fn(req as Request<Record<string, string>>, res).catch(next);
  };

function findProject(db: DatabaseSchema, projectId: string): Project {
  const project = db.projects.find((p) => p.id === projectId);
  if (!project) throw new HttpError(404, 'Loyiha topilmadi');
  return project;
}

function findService(db: DatabaseSchema, projectId: string, serviceId: string): Microservice {
  const svc = findProject(db, projectId).microservices.find((s) => s.id === serviceId);
  if (!svc) throw new HttpError(404, 'Mikroservis topilmadi');
  return svc;
}

/** Keeps the legacy `openApiYaml` field equal to the first spec. */
function syncPrimaryYaml(svc: Microservice) {
  svc.openApiYaml = svc.openApiSpecs?.[0]?.yaml || '';
}

function recordChangelog(svc: Microservice, type: ChangelogEntry['type'], message: string, version?: string) {
  const date = today();
  const ver = version?.trim() || svc.version || 'v1.0.0';
  if (!Array.isArray(svc.changelog)) svc.changelog = [];

  const latest = svc.changelog[0];
  if (latest && latest.version === ver && latest.date === date && latest.type === type) {
    if (!latest.changes.includes(message)) latest.changes.unshift(message);
    return;
  }
  svc.changelog.unshift({ version: ver, date, type, changes: [message] });
}

/* ---------- middleware ---------- */

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
  next();
});

app.use(
  cors({
    origin: CORS_ORIGINS.includes('*') ? true : CORS_ORIGINS,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'X-API-Key'],
  })
);

app.use(express.json({ limit: '5mb' }));

// Optional write protection: when API_KEY is set, every non-GET request must send it.
app.use('/api', (req, _res, next) => {
  if (!API_KEY || req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const given = Buffer.from(String(req.header('x-api-key') || ''));
  const expected = Buffer.from(API_KEY);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    next(new HttpError(401, 'Yozish uchun ruxsat yo‘q (X-API-Key noto‘g‘ri)'));
    return;
  }
  next();
});

/* ---------- read ---------- */

app.get(
  '/api/health',
  handle(async (_req, res) => {
    const db = await readDb();
    res.json({ status: 'ok', projectsCount: db.projects.length, updatedAt: db.updatedAt });
  })
);

app.get(
  '/api/projects',
  handle(async (_req, res) => {
    const db = await readDb();
    res.json({ projects: db.projects, updatedAt: db.updatedAt });
  })
);

app.get(
  '/api/projects/:projectId',
  handle(async (req, res) => {
    const db = await readDb();
    res.json({ project: findProject(db, req.params.projectId) });
  })
);

/* ---------- projects ---------- */

app.post(
  '/api/projects',
  handle(async (req, res) => {
    const body = req.body ?? {};
    const id = reqId(body.id);
    const microservices = sanitizeArray(body.microservices, 'microservices', sanitizeServiceInput, 100);
    assertUniqueIds(microservices, 'microservices');

    const newProject: Project = {
      id,
      slug: optStr(body.slug, 'slug') || id,
      name: reqStr(body.name, 'name'),
      description: optText(body.description, 'description') || '',
      accentColor: optColor(body.accentColor) || '#2563eb',
      badge: optStr(body.badge, 'badge')?.trim() || 'Service',
      version: optStr(body.version, 'version', 50)?.trim() || 'v1.0.0',
      repoUrl: optUrl(body.repoUrl, 'repoUrl') || undefined,
      microservices,
    };

    const project = await mutateDb((db) => {
      if (db.projects.some((p) => p.id === id)) throw new HttpError(409, 'Bunday id li loyiha mavjud');
      db.projects.push(newProject);
      return newProject;
    });
    res.status(201).json({ project });
  })
);

app.patch(
  '/api/projects/:projectId',
  handle(async (req, res) => {
    const body = req.body ?? {};
    const patch = {
      name: body.name !== undefined ? reqStr(body.name, 'name') : undefined,
      slug: optStr(body.slug, 'slug'),
      description: optText(body.description, 'description'),
      accentColor: optColor(body.accentColor),
      badge: optStr(body.badge, 'badge'),
      version: optStr(body.version, 'version', 50),
      repoUrl: optUrl(body.repoUrl, 'repoUrl'),
    };
    const project = await mutateDb((db) => {
      const target = findProject(db, req.params.projectId);
      for (const [k, v] of Object.entries(patch)) {
        if (v !== undefined) (target as any)[k] = v;
      }
      return target;
    });
    res.json({ project });
  })
);

app.delete(
  '/api/projects/:projectId',
  handle(async (req, res) => {
    await mutateDb((db) => {
      const idx = db.projects.findIndex((p) => p.id === req.params.projectId);
      if (idx === -1) throw new HttpError(404, 'Loyiha topilmadi');
      db.projects.splice(idx, 1);
    });
    res.status(204).send();
  })
);

/* ---------- microservices ---------- */

function sanitizeServiceInput(raw: any): Microservice {
  const id = reqId(raw?.id);
  const name = reqStr(raw.name, 'name');
  const version = optStr(raw.version, 'version', 50)?.trim() || 'v1.0.0';
  const legacyYaml = optYaml(raw.openApiYaml, 'openApiYaml') || '';

  let openApiSpecs = sanitizeArray(raw.openApiSpecs, 'openApiSpecs', sanitizeSpec, 50);
  if (openApiSpecs.length === 0 && legacyYaml.trim()) {
    openApiSpecs = [{ id: `${id}-spec-1`, name: `${name} API`, version, yaml: legacyYaml, updatedAt: today() }];
  }
  const docs = sanitizeArray(raw.docs, 'docs', sanitizeDoc);
  assertUniqueIds(openApiSpecs, 'openApiSpecs');
  assertUniqueIds(docs, 'docs');

  return {
    id,
    slug: optStr(raw.slug, 'slug') || id,
    name,
    description: optText(raw.description, 'description') || '',
    version,
    status: optStatus(raw.status) || 'beta',
    techStack: optStrArray(raw.techStack, 'techStack') || [],
    baseUrl: optStr(raw.baseUrl, 'baseUrl', 500) || '',
    ownerTeam: optStr(raw.ownerTeam, 'ownerTeam')?.trim() || 'Platform Team',
    docs,
    openApiYaml: openApiSpecs[0]?.yaml || '',
    openApiSpecs,
    diagrams: [],
    changelog: sanitizeArray(raw.changelog, 'changelog', sanitizeChangelog),
  };
}

app.post(
  '/api/projects/:projectId/services',
  handle(async (req, res) => {
    const newService = sanitizeServiceInput(req.body ?? {});
    const service = await mutateDb((db) => {
      const project = findProject(db, req.params.projectId);
      if (project.microservices.some((s) => s.id === newService.id)) {
        throw new HttpError(409, 'Bunday id li mikroservis mavjud');
      }
      project.microservices.push(newService);
      return newService;
    });
    res.status(201).json({ service });
  })
);

app.patch(
  '/api/projects/:projectId/services/:serviceId',
  handle(async (req, res) => {
    const body = req.body ?? {};
    const patch = {
      name: body.name !== undefined ? reqStr(body.name, 'name') : undefined,
      slug: optStr(body.slug, 'slug'),
      description: optText(body.description, 'description'),
      version: body.version !== undefined ? reqStr(body.version, 'version', 50) : undefined,
      status: optStatus(body.status),
      techStack: optStrArray(body.techStack, 'techStack'),
      baseUrl: optStr(body.baseUrl, 'baseUrl', 500),
      ownerTeam: optStr(body.ownerTeam, 'ownerTeam'),
    };

    const service = await mutateDb((db) => {
      const svc = findService(db, req.params.projectId, req.params.serviceId);
      const oldVersion = svc.version;
      const oldStatus = svc.status;
      for (const [k, v] of Object.entries(patch)) {
        if (v !== undefined) (svc as any)[k] = v;
      }
      if (svc.version !== oldVersion) {
        recordChangelog(svc, 'minor', `Mikroservis versiyasi yangilandi: ${oldVersion} → ${svc.version}`, svc.version);
      }
      if (svc.status !== oldStatus) {
        recordChangelog(svc, 'patch', `Mikroservis statusi o‘zgartirildi: ${oldStatus} → ${svc.status}`, svc.version);
      }
      return svc;
    });
    res.json({ service });
  })
);

app.delete(
  '/api/projects/:projectId/services/:serviceId',
  handle(async (req, res) => {
    await mutateDb((db) => {
      const project = findProject(db, req.params.projectId);
      const idx = project.microservices.findIndex((s) => s.id === req.params.serviceId);
      if (idx === -1) throw new HttpError(404, 'Mikroservis topilmadi');
      project.microservices.splice(idx, 1);
    });
    res.status(204).send();
  })
);

/* ---------- OpenAPI specs ---------- */

app.post(
  '/api/projects/:projectId/services/:serviceId/specs',
  handle(async (req, res) => {
    const newSpec = sanitizeSpec(req.body ?? {});
    const result = await mutateDb((db) => {
      const svc = findService(db, req.params.projectId, req.params.serviceId);
      if (!Array.isArray(svc.openApiSpecs)) svc.openApiSpecs = [];
      if (svc.openApiSpecs.some((sp) => sp.id === newSpec.id)) {
        newSpec.id = `${newSpec.id}-${Date.now().toString(36)}`;
      }
      svc.openApiSpecs.push(newSpec);
      syncPrimaryYaml(svc);
      recordChangelog(svc, 'minor', `Yangi OpenAPI YAML qo‘shildi: "${newSpec.name}" (${newSpec.version})`, newSpec.version);
      return { spec: newSpec, service: svc };
    });
    res.status(201).json(result);
  })
);

app.patch(
  '/api/projects/:projectId/services/:serviceId/specs/:specId',
  handle(async (req, res) => {
    const body = req.body ?? {};
    const name = optStr(body.name, 'name')?.trim();
    const version = optStr(body.version, 'version', 50)?.trim();
    const yaml = optYaml(body.yaml, 'yaml');

    const result = await mutateDb((db) => {
      const svc = findService(db, req.params.projectId, req.params.serviceId);
      const spec = svc.openApiSpecs?.find((sp) => sp.id === req.params.specId);
      if (!spec) throw new HttpError(404, 'YAML spetsifikatsiya topilmadi');
      if (name) spec.name = name;
      if (version) spec.version = version;
      if (yaml !== undefined) spec.yaml = yaml;
      spec.updatedAt = today();
      syncPrimaryYaml(svc);
      recordChangelog(svc, 'patch', `OpenAPI YAML tahrirlandi: "${spec.name}" (${spec.version})`, spec.version);
      return { spec, service: svc };
    });
    res.json(result);
  })
);

app.delete(
  '/api/projects/:projectId/services/:serviceId/specs/:specId',
  handle(async (req, res) => {
    const service = await mutateDb((db) => {
      const svc = findService(db, req.params.projectId, req.params.serviceId);
      const idx = svc.openApiSpecs?.findIndex((sp) => sp.id === req.params.specId) ?? -1;
      if (idx === -1) throw new HttpError(404, 'YAML spetsifikatsiya topilmadi');
      const [removed] = svc.openApiSpecs!.splice(idx, 1);
      syncPrimaryYaml(svc);
      recordChangelog(svc, 'patch', `OpenAPI YAML o‘chirildi: "${removed.name}"`);
      return svc;
    });
    res.json({ service });
  })
);

/* ---------- doc pages ---------- */

app.post(
  '/api/projects/:projectId/services/:serviceId/docs',
  handle(async (req, res) => {
    const newDoc: DocPage = sanitizeDoc(req.body ?? {});
    const result = await mutateDb((db) => {
      const svc = findService(db, req.params.projectId, req.params.serviceId);
      if (svc.docs.some((d) => d.id === newDoc.id)) throw new HttpError(409, 'Bunday id li sahifa mavjud');
      svc.docs.push(newDoc);
      recordChangelog(svc, 'minor', `Yangi hujjat sahifasi yaratildi: "${newDoc.title}" (${newDoc.category})`);
      return { doc: newDoc, service: svc };
    });
    res.status(201).json(result);
  })
);

app.patch(
  '/api/projects/:projectId/services/:serviceId/docs/:docId',
  handle(async (req, res) => {
    const body = req.body ?? {};
    const patch = {
      title: body.title !== undefined ? reqStr(body.title, 'title') : undefined,
      slug: optStr(body.slug, 'slug'),
      category: body.category !== undefined ? reqStr(body.category, 'category') : undefined,
      content: optContent(body.content, 'content'),
      author: optStr(body.author, 'author'),
    };
    const result = await mutateDb((db) => {
      const svc = findService(db, req.params.projectId, req.params.serviceId);
      const target = svc.docs.find((d) => d.id === req.params.docId);
      if (!target) throw new HttpError(404, 'Hujjat sahifasi topilmadi');
      for (const [k, v] of Object.entries(patch)) {
        if (v !== undefined) (target as any)[k] = v;
      }
      target.updatedAt = today();
      recordChangelog(svc, 'patch', `Hujjat sahifasi yangilandi: "${target.title}"`);
      return { doc: target, service: svc };
    });
    res.json(result);
  })
);

app.delete(
  '/api/projects/:projectId/services/:serviceId/docs/:docId',
  handle(async (req, res) => {
    const service = await mutateDb((db) => {
      const svc = findService(db, req.params.projectId, req.params.serviceId);
      const idx = svc.docs.findIndex((d) => d.id === req.params.docId);
      if (idx === -1) throw new HttpError(404, 'Hujjat sahifasi topilmadi');
      const [removed] = svc.docs.splice(idx, 1);
      recordChangelog(svc, 'patch', `Hujjat sahifasi o‘chirildi: "${removed.title}"`);
      return svc;
    });
    res.json({ service });
  })
);

/* ---------- diagrams ---------- */

const diagramsOf = (svc: Microservice): DiagramEntry[] => {
  if (!Array.isArray(svc.diagrams)) svc.diagrams = [];
  return svc.diagrams;
};

function assertUniqueDiagramName(svc: Microservice, name: string, excludeId?: string) {
  const lower = name.toLowerCase();
  if (diagramsOf(svc).some((d) => d.name.toLowerCase() === lower && d.id !== excludeId)) {
    throw new HttpError(409, `"${name}" nomli diagramma allaqachon mavjud`);
  }
}

app.get(
  '/api/projects/:projectId/services/:serviceId/diagrams',
  handle(async (req, res) => {
    const db = await readDb();
    res.json({ diagrams: diagramsOf(findService(db, req.params.projectId, req.params.serviceId)) });
  })
);

app.get(
  '/api/projects/:projectId/services/:serviceId/diagrams/:diagramId',
  handle(async (req, res) => {
    const db = await readDb();
    const svc = findService(db, req.params.projectId, req.params.serviceId);
    const diagram = diagramsOf(svc).find((d) => d.id === req.params.diagramId);
    if (!diagram) throw new HttpError(404, 'Diagramma topilmadi');
    res.json({ diagram });
  })
);

app.post(
  '/api/projects/:projectId/services/:serviceId/diagrams',
  handle(async (req, res) => {
    const fields = sanitizeDiagramFields(req.body, false);
    const requestedId = optId(req.body?.id);
    const result = await mutateDb((db) => {
      const svc = findService(db, req.params.projectId, req.params.serviceId);
      const list = diagramsOf(svc);
      assertUniqueDiagramName(svc, fields.name!);
      let id = requestedId || `diagram-${Date.now().toString(36)}`;
      if (list.some((d) => d.id === id)) id = `${id}-${crypto.randomBytes(3).toString('hex')}`;
      const now = new Date().toISOString();
      const diagram: DiagramEntry = {
        id,
        name: fields.name!,
        description: fields.description || undefined,
        mermaidCode: fields.mermaidCode!,
        nodePositions: fields.nodePositions || {},
        nodeMetadata: fields.nodeMetadata || {},
        edgeMetadata: fields.edgeMetadata || {},
        createdAt: now,
        updatedAt: now,
      };
      list.push(diagram);
      recordChangelog(svc, 'minor', `Yangi diagramma qo‘shildi: "${diagram.name}"`);
      return { diagram, service: svc };
    });
    res.status(201).json(result);
  })
);

app.patch(
  '/api/projects/:projectId/services/:serviceId/diagrams/:diagramId',
  handle(async (req, res) => {
    const fields = sanitizeDiagramFields(req.body, true);
    const result = await mutateDb((db) => {
      const svc = findService(db, req.params.projectId, req.params.serviceId);
      const target = diagramsOf(svc).find((d) => d.id === req.params.diagramId);
      if (!target) throw new HttpError(404, 'Diagramma topilmadi');
      if (fields.name) assertUniqueDiagramName(svc, fields.name, target.id);
      for (const [k, v] of Object.entries(fields)) {
        if (v !== undefined) (target as any)[k] = v;
      }
      target.updatedAt = new Date().toISOString();
      recordChangelog(svc, 'patch', `Diagramma yangilandi: "${target.name}"`);
      return { diagram: target, service: svc };
    });
    res.json(result);
  })
);

app.delete(
  '/api/projects/:projectId/services/:serviceId/diagrams/:diagramId',
  handle(async (req, res) => {
    const service = await mutateDb((db) => {
      const svc = findService(db, req.params.projectId, req.params.serviceId);
      const list = diagramsOf(svc);
      const idx = list.findIndex((d) => d.id === req.params.diagramId);
      if (idx === -1) throw new HttpError(404, 'Diagramma topilmadi');
      const [removed] = list.splice(idx, 1);
      recordChangelog(svc, 'patch', `Diagramma o‘chirildi: "${removed.name}"`);
      return svc;
    });
    res.json({ service });
  })
);

/* ---------- fallbacks ---------- */

app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Endpoint topilmadi')));

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  // body-parser errors (invalid JSON, payload too large) carry a status code
  const status = (err as { status?: number })?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    res.status(status).json({ error: status === 413 ? 'So‘rov hajmi juda katta' : 'Noto‘g‘ri so‘rov formati' });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Serverda ichki xatolik' });
});

app.listen(PORT, HOST, () => {
  console.log(`TrastPay Docs Backend listening on http://${HOST}:${PORT}`);
  if (!API_KEY) console.log('API_KEY o‘rnatilmagan — yozish so‘rovlari himoyasiz (faqat lokal ishlab chiqish uchun).');
});
