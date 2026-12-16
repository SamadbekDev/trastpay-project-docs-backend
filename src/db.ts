import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ApiSpecEntry, DatabaseSchema, Microservice, Project } from './types.js';
import { SEED_PROJECTS } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.resolve(__dirname, '../data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

let writeLock: Promise<void> = Promise.resolve();

function normalizeService(svc: Microservice): Microservice {
  if (Array.isArray(svc.openApiSpecs) && svc.openApiSpecs.length > 0) return svc;
  const specs: ApiSpecEntry[] = svc.openApiYaml?.trim()
    ? [
        {
          id: `${svc.id}-spec-1`,
          name: `${svc.name} API`,
          version: svc.version || '1.0.0',
          yaml: svc.openApiYaml,
          updatedAt: new Date().toISOString().slice(0, 10),
        },
      ]
    : [];
  return { ...svc, openApiSpecs: specs };
}

function normalizeProjects(projects: Project[]): Project[] {
  return projects.map((proj) => ({
    ...proj,
    microservices: (proj.microservices || []).map(normalizeService),
  }));
}

async function writeAtomic(db: DatabaseSchema) {
  const tmpFile = `${DB_FILE}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  await fs.rename(tmpFile, DB_FILE);
}

async function loadDb(): Promise<DatabaseSchema> {
  await fs.mkdir(DATA_DIR, { recursive: true });

  let raw: string | null = null;
  try {
    raw = await fs.readFile(DB_FILE, 'utf-8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
  }

  if (raw !== null) {
    try {
      const parsed = JSON.parse(raw) as DatabaseSchema;
      if (Array.isArray(parsed.projects)) {
        return { ...parsed, projects: normalizeProjects(parsed.projects) };
      }
    } catch {
      // fall through
    }
    // Never silently overwrite user data: keep the broken file aside before re-seeding.
    const backup = `${DB_FILE}.corrupt-${Date.now()}`;
    await fs.copyFile(DB_FILE, backup);
    console.error(`db.json buzilgan — nusxasi saqlandi: ${backup}. Seed ma'lumotlari bilan qayta yaratilmoqda.`);
  }

  const initial: DatabaseSchema = {
    projects: normalizeProjects(structuredClone(SEED_PROJECTS)),
    updatedAt: new Date().toISOString(),
  };
  await writeAtomic(initial);
  return initial;
}

export async function readDb(): Promise<DatabaseSchema> {
  await writeLock;
  return loadDb();
}

export async function mutateDb<T>(mutator: (db: DatabaseSchema) => T | Promise<T>): Promise<T> {
  const task = writeLock.then(async () => {
    const db = await loadDb();
    const result = await mutator(db);
    db.updatedAt = new Date().toISOString();
    await writeAtomic(db);
    return result;
  });

  writeLock = task.then(
    () => undefined,
    () => undefined
  );
  return task;
}
