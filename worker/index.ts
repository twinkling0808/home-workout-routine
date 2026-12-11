/// <reference types="@cloudflare/workers-types" />

// Cloudflare Worker that replaces the former FastAPI backend.
// It serves /api/* from D1 (SQLite); every other path is served from the built frontend (dist/).

interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
}

const TRACK_IDS = ['first-bounce', 'core-flow', 'final-lift', 'golden-storm', 'positive-energy'] as const;
type TrackId = (typeof TRACK_IDS)[number];
const DEFAULT_TRACK_ID: TrackId = 'first-bounce';

const ANIMATIONS = [
  'stepjack', 'squat', 'kneeup', 'lunge', 'armcircle', 'sidestep',
  'kickback', 'wyraise', 'crosscrunch', 'goodmorning', 'wallsit',
] as const;
type Animation = (typeof ANIMATIONS)[number];

const SPEEDS = [0.75, 1, 1.25];
const MAX_ID = Number.MAX_SAFE_INTEGER;
const ISO_TIMESTAMP = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]+)?(?:Z|[+-](?:[01][0-9]|2[0-3]):[0-5][0-9])$/;
const ISO_PARTS = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:\d{2})$/;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

interface Exercise {
  name: string;
  reps: number;
  duration: number;
  rest: number;
  cue: string;
  animation: Animation;
  motion_speed: number;
  cue_speed: number;
}

interface RoutineInput {
  name: string;
  category: string;
  exercises: Exercise[];
}

interface Routine extends RoutineInput {
  id: number;
}

interface Session {
  id: number;
  run_id: string;
  routine: Routine;
  elapsed: number;
  completed_at: string;
}

interface SessionInput {
  run_id: string;
  routine: Routine;
  elapsed: number;
  completed_at: string;
}

interface RoutineRow {
  id: number;
  name: string;
  category: string;
  exercises_json: string;
}

interface SessionRow {
  id: number;
  run_id: string;
  routine_json: string;
  elapsed_json: string;
  completed_at: string;
}

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function invalid(message: string): never {
  throw new ApiError(422, message);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

// ---------- validation (mirrors the former pydantic models) ----------

function text(value: unknown, min: number, max: number, message: string, strip: boolean): string {
  if (typeof value !== 'string') invalid(message);
  const result = strip ? value.trim() : value;
  const length = [...result].length;
  if (length < min || length > max) invalid(message);
  return result;
}

function strictInt(value: unknown, min: number, message: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min) invalid(message);
  return value;
}

function speed(value: unknown): number {
  if (typeof value !== 'number' || !SPEEDS.includes(value)) {
    invalid('속도는 0.75배, 1배, 1.25배 중에서 선택해 주세요.');
  }
  return value;
}

function parseExercise(value: unknown): Exercise {
  if (!isObject(value)) invalid('운동 동작 형식이 올바르지 않아요.');
  if (typeof value.animation !== 'string' || !(ANIMATIONS as readonly string[]).includes(value.animation)) {
    invalid('동작 애니메이션을 목록에서 선택해 주세요.');
  }
  if (typeof value.cue !== 'string' || [...value.cue].length > 400) {
    invalid('안내 문구는 400자 이하로 입력해 주세요.');
  }
  return {
    name: text(value.name, 1, 120, '동작 이름은 1~120자로 입력해 주세요.', true),
    reps: strictInt(value.reps, 1, '반복 횟수는 1 이상의 정수여야 해요.'),
    duration: strictInt(value.duration, 1, '시간은 1 이상의 정수여야 해요.'),
    rest: strictInt(value.rest, 0, '휴식 시간은 0 이상의 정수여야 해요.'),
    cue: value.cue,
    animation: value.animation as Animation,
    motion_speed: value.motion_speed === undefined ? 1 : speed(value.motion_speed),
    cue_speed: value.cue_speed === undefined ? 1 : speed(value.cue_speed),
  };
}

function parseRoutineInput(value: unknown): RoutineInput {
  if (!isObject(value)) invalid('루틴 형식이 올바르지 않아요.');
  if (!Array.isArray(value.exercises) || value.exercises.length === 0) {
    invalid('운동 동작을 한 개 이상 등록해 주세요.');
  }
  return {
    name: text(value.name, 1, 120, '루틴 이름은 1~120자로 입력해 주세요.', true),
    category: text(value.category, 1, 60, '카테고리는 1~60자로 입력해 주세요.', true),
    exercises: value.exercises.map(parseExercise),
  };
}

function parseId(raw: string): number {
  if (!/^[0-9]+$/.test(raw)) invalid('올바른 ID가 아니에요.');
  const id = Number(raw);
  if (id < 1 || id > MAX_ID) invalid('올바른 ID가 아니에요.');
  return id;
}

function parseRoutine(value: unknown): Routine {
  if (!isObject(value)) invalid('루틴 형식이 올바르지 않아요.');
  const id = strictInt(value.id, 1, '루틴 ID가 올바르지 않아요.');
  if (id > MAX_ID) invalid('루틴 ID가 올바르지 않아요.');
  return { id, ...parseRoutineInput(value) };
}

// Returns the UTC instant as the same string format the former backend stored (microseconds, +00:00).
function toUtcTimestamp(value: string): string {
  const match = ISO_PARTS.exec(value);
  if (!match) invalid('완료 시각을 시간대가 포함된 ISO 8601 형식으로 입력해 주세요.');
  const [, y, mo, d, h, mi, s, fraction = '', zone] = match;
  const year = Number(y);
  const month = Number(mo);
  const day = Number(d);
  const hour = Number(h);
  const minute = Number(mi);
  const second = Number(s);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day
      || hour > 23 || minute > 59 || second > 59) {
    invalid('유효한 완료 시각을 입력해 주세요.');
  }
  let offsetMinutes = 0;
  if (zone !== 'Z') {
    const sign = zone.startsWith('-') ? -1 : 1;
    offsetMinutes = sign * (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(4, 6)));
  }
  const epoch = Date.UTC(year, month - 1, day, hour, minute, second) - offsetMinutes * 60_000;
  const base = new Date(epoch).toISOString().slice(0, 19);
  const micro = (fraction + '000000').slice(0, 6);
  return `${base}.${micro}+00:00`;
}

function parseSessionInput(value: unknown): SessionInput {
  if (!isObject(value)) invalid('기록 형식이 올바르지 않아요.');
  const run_id = text(value.run_id, 1, 160, '실행 ID는 1~160자로 입력해 주세요.', true);
  const routine = parseRoutine(value.routine);
  if (typeof value.elapsed !== 'number' || !Number.isFinite(value.elapsed) || value.elapsed < 0) {
    invalid('총 소요 시간은 0 이상의 유한한 초 단위 숫자여야 해요.');
  }
  if (typeof value.completed_at !== 'string' || !ISO_TIMESTAMP.test(value.completed_at)) {
    invalid('완료 시각을 시간대가 포함된 ISO 8601 형식으로 입력해 주세요.');
  }
  toUtcTimestamp(value.completed_at);
  return { run_id, routine, elapsed: value.elapsed, completed_at: value.completed_at };
}

function isCalendarDate(value: string): boolean {
  if (!DATE_ONLY.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  return check.getUTCFullYear() === y && check.getUTCMonth() === m - 1 && check.getUTCDate() === d;
}

// ---------- row mapping ----------

function routineFromRow(row: RoutineRow): Routine {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    exercises: (JSON.parse(row.exercises_json) as unknown[]).map(parseExercise),
  };
}

function sessionFromRow(row: SessionRow): Session {
  return {
    id: row.id,
    run_id: row.run_id,
    routine: parseRoutine(JSON.parse(row.routine_json)),
    elapsed: JSON.parse(row.elapsed_json) as number,
    completed_at: row.completed_at,
  };
}

// ---------- seed data (same examples the former backend inserted on first run) ----------

function example(name: string, reps: number, duration: number, rest: number,
                 animation: Animation, cue = ''): Exercise {
  return {
    name, reps, duration, rest,
    cue: cue || `${name}, ${reps}회 시작합니다.`,
    animation, motion_speed: 1, cue_speed: 1,
  };
}

const EXAMPLES: RoutineInput[] = [
  { name: '전신 밸런스 루틴', category: '전신', exercises: [
    example('스텝잭', 30, 45, 15, 'stepjack', '스텝잭, 좌우 30회 시작합니다.'),
    example('스쿼트', 20, 45, 15, 'squat'),
    example('니업', 30, 45, 15, 'kneeup'),
    example('런지', 20, 45, 15, 'lunge'),
    example('암 서클', 20, 45, 15, 'armcircle'),
    example('사이드 스텝', 30, 45, 0, 'sidestep'),
  ] },
  { name: '상체 집중 루틴', category: '상체', exercises: [
    example('암 서클', 20, 40, 15, 'armcircle'),
    example('스텝잭', 24, 40, 15, 'stepjack'),
    example('암 서클 역방향', 20, 40, 0, 'armcircle'),
  ] },
  { name: '하체 강화 루틴', category: '하체', exercises: [
    example('스쿼트', 20, 45, 15, 'squat'),
    example('런지', 20, 45, 15, 'lunge'),
    example('사이드 스텝', 24, 40, 15, 'sidestep'),
    example('니업', 24, 40, 0, 'kneeup'),
  ] },
  { name: '코어 안정화 루틴', category: '코어', exercises: [
    example('균형 니업', 16, 40, 15, 'kneeup'),
    example('균형 런지', 16, 40, 15, 'lunge'),
    example('천천히 스쿼트', 12, 40, 0, 'squat'),
  ] },
];

const MOTION_ROUTINE: RoutineInput = { name: '데일리 전신 루틴', category: '전신', exercises: [
  example('스텝잭', 30, 45, 10, 'stepjack', '스텝잭, 좌우 삼십 회 시작합니다.'),
  example('트라이셉스 킥백', 15, 35, 10, 'kickback', '트라이셉스 킥백, 열다섯 회 시작합니다.'),
  example('W–Y 암 레이즈', 15, 30, 10, 'wyraise', '더블유 와이 암 레이즈, 열다섯 회 시작합니다.'),
  example('스탠딩 크로스 크런치', 20, 40, 10, 'crosscrunch', '스탠딩 크로스 크런치, 좌우 스무 회 시작합니다.'),
  example('맨몸 굿모닝', 12, 35, 10, 'goodmorning', '맨몸 굿모닝, 열두 회 시작합니다.'),
  example('월 싯', 1, 20, 0, 'wallsit', '월 싯, 이십 초 동안 자세를 유지하세요.'),
] };

// ---------- database setup (runs once per Worker instance) ----------

function insertRoutine(db: D1Database, routine: RoutineInput) {
  return db.prepare('INSERT INTO routines (name, category, exercises_json) VALUES (?, ?, ?) RETURNING id')
    .bind(routine.name, routine.category, JSON.stringify(routine.exercises));
}

async function initDatabase(db: D1Database): Promise<void> {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS routines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      exercises_json TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id TEXT NOT NULL UNIQUE,
      routine_json TEXT NOT NULL,
      elapsed_json TEXT NOT NULL,
      completed_at TEXT NOT NULL,
      completed_date TEXT NOT NULL,
      completed_utc TEXT NOT NULL
    )`),
    db.prepare('CREATE INDEX IF NOT EXISTS sessions_by_date ON sessions (completed_date, completed_utc, id)'),
    db.prepare('CREATE INDEX IF NOT EXISTS sessions_by_time ON sessions (completed_utc, id)'),
    db.prepare('CREATE TABLE IF NOT EXISTS routine_app_metadata (key TEXT PRIMARY KEY)'),
    db.prepare(`CREATE TABLE IF NOT EXISTS app_lock (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      salt TEXT NOT NULL,
      hash TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS soundtrack_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      track_id TEXT NOT NULL
    )`),
  ]);

  // Retire obsolete song preferences without touching routines or workout records.
  await db.prepare(`UPDATE soundtrack_settings SET track_id = ? WHERE track_id NOT IN (${TRACK_IDS.map(() => '?').join(', ')})`)
    .bind(DEFAULT_TRACK_ID, ...TRACK_IDS).run();

  // Seed markers keep intentionally deleted examples deleted.
  const seeded = await db.prepare(`INSERT OR IGNORE INTO routine_app_metadata (key) VALUES ('seed_routines_v1')`).run();
  if (seeded.meta.changes === 1) {
    await db.batch(EXAMPLES.map(routine => insertRoutine(db, routine)));
  }

  const added = await db.prepare(`INSERT OR IGNORE INTO routine_app_metadata (key) VALUES ('seed_motion_v2')`).run();
  if (added.meta.changes === 1) {
    const row = await insertRoutine(db, MOTION_ROUTINE).first<{ id: number }>();
    if (!row) throw new Error('Motion routine seed returned no row');
    await db.prepare('INSERT INTO routine_app_metadata (key) VALUES (?)')
      .bind(`motion_set:${row.id}`).run();
  }

  // Triceps kickback is slow: one repetition every 2 seconds (15 reps need 35 seconds).
  const tuned = await db.prepare(`SELECT 1 AS done FROM routine_app_metadata WHERE key = 'kickback_pace_v1'`).first();
  if (!tuned) {
    const rows = await db.prepare(`SELECT id, exercises_json FROM routines WHERE EXISTS (
        SELECT 1 FROM routine_app_metadata WHERE key = 'motion_set:' || routines.id)`)
      .all<{ id: number; exercises_json: string }>();
    for (const row of rows.results) {
      const list = JSON.parse(row.exercises_json) as Exercise[];
      let changed = false;
      for (const item of list) {
        if (item.animation === 'kickback' && item.reps === 15 && item.duration === 30) {
          item.duration = 35;
          changed = true;
        }
      }
      if (changed) {
        await db.prepare('UPDATE routines SET exercises_json = ? WHERE id = ?')
          .bind(JSON.stringify(list), row.id).run();
      }
    }
    await db.prepare(`INSERT OR IGNORE INTO routine_app_metadata (key) VALUES ('kickback_pace_v1')`).run();
  }
}

let ready: Promise<void> | undefined;

function ensureDatabase(db: D1Database): Promise<void> {
  ready ??= initDatabase(db).catch(error => {
    ready = undefined;
    throw error;
  });
  return ready;
}

async function readBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    invalid('요청 본문은 JSON이어야 해요.');
  }
}

// ---------- handlers ----------

async function listRoutines(db: D1Database): Promise<Response> {
  const result = await db.prepare(`SELECT * FROM routines AS r ORDER BY EXISTS (
      SELECT 1 FROM routine_app_metadata WHERE key = 'motion_set:' || r.id
    ) DESC, r.id`).all<RoutineRow>();
  return json(result.results.map(routineFromRow));
}

async function createRoutine(db: D1Database, request: Request): Promise<Response> {
  const input = parseRoutineInput(await readBody(request));
  const row = await insertRoutine(db, input).first<{ id: number }>();
  if (!row) throw new Error('Routine insert returned no row');
  return json({ id: row.id, ...input }, 201);
}

async function updateRoutine(db: D1Database, id: number, request: Request): Promise<Response> {
  const input = parseRoutineInput(await readBody(request));
  const result = await db.prepare('UPDATE routines SET name = ?, category = ?, exercises_json = ? WHERE id = ?')
    .bind(input.name, input.category, JSON.stringify(input.exercises), id).run();
  if (result.meta.changes === 0) throw new ApiError(404, '루틴을 찾을 수 없어요.');
  return json({ id, ...input });
}

async function deleteRoutine(db: D1Database, id: number): Promise<Response> {
  const result = await db.prepare('DELETE FROM routines WHERE id = ?').bind(id).run();
  if (result.meta.changes === 0) throw new ApiError(404, '루틴을 찾을 수 없어요.');
  return new Response(null, { status: 204 });
}

async function deleteSession(db: D1Database, id: number): Promise<Response> {
  const result = await db.prepare('DELETE FROM sessions WHERE id = ?').bind(id).run();
  if (result.meta.changes === 0) throw new ApiError(404, '기록을 찾을 수 없어요.');
  return new Response(null, { status: 204 });
}

async function getSoundtrack(db: D1Database): Promise<Response> {
  const row = await db.prepare('SELECT track_id FROM soundtrack_settings WHERE id = 1')
    .first<{ track_id: string }>();
  return json({ track_id: row?.track_id ?? DEFAULT_TRACK_ID });
}

async function saveSoundtrack(db: D1Database, request: Request): Promise<Response> {
  const body = await readBody(request);
  if (!isObject(body) || typeof body.track_id !== 'string'
      || !(TRACK_IDS as readonly string[]).includes(body.track_id)) {
    invalid('배경 음악을 목록에서 선택해 주세요.');
  }
  await db.prepare(`INSERT INTO soundtrack_settings (id, track_id) VALUES (1, ?)
    ON CONFLICT(id) DO UPDATE SET track_id = excluded.track_id`).bind(body.track_id).run();
  return json({ track_id: body.track_id as TrackId });
}

async function saveSession(db: D1Database, request: Request): Promise<Response> {
  const input = parseSessionInput(await readBody(request));
  await db.prepare(`INSERT INTO sessions (run_id, routine_json, elapsed_json, completed_at, completed_date, completed_utc)
    VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(run_id) DO NOTHING`).bind(
    input.run_id,
    JSON.stringify(input.routine),
    JSON.stringify(input.elapsed),
    input.completed_at,
    input.completed_at.slice(0, 10),
    toUtcTimestamp(input.completed_at),
  ).run();
  // Return the originally saved record, even when a retry sent different data.
  const row = await db.prepare('SELECT * FROM sessions WHERE run_id = ?').bind(input.run_id).first<SessionRow>();
  if (!row) throw new Error('Session lookup failed');
  return json(sessionFromRow(row));
}

async function listSessions(db: D1Database, date: string | null): Promise<Response> {
  if (date !== null && !isCalendarDate(date)) {
    throw new ApiError(422, '조회 날짜를 YYYY-MM-DD 형식으로 입력해 주세요.');
  }
  const statement = date === null
    ? db.prepare('SELECT * FROM sessions ORDER BY completed_utc DESC, id DESC')
    : db.prepare('SELECT * FROM sessions WHERE completed_date = ? ORDER BY completed_utc DESC, id DESC').bind(date);
  const result = await statement.all<SessionRow>();
  return json(result.results.map(sessionFromRow));
}

// ---------- routing ----------

// ---------- owner lock ----------
// Until the owner sets a password every device reads and writes the server data (open mode).
// Once locked, only requests carrying the password count as the owner's.

interface Access { locked: boolean; owner: boolean }

const hex = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha256 = (text: string) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
const lockHash = async (salt: string, password: string) => hex(await sha256(`${salt}:${password}`));

async function readAccess(request: Request, db: D1Database): Promise<Access> {
  const row = await db.prepare('SELECT salt, hash FROM app_lock WHERE id = 1').first<{ salt: string; hash: string }>();
  if (!row) return { locked: false, owner: true };
  let given = request.headers.get('x-owner-key') ?? '';
  try { given = decodeURIComponent(given); } catch { /* use as sent */ }
  if (!given) return { locked: true, owner: false };
  const [a, b] = await Promise.all([sha256(await lockHash(row.salt, given)), sha256(row.hash)]);
  return { locked: true, owner: crypto.subtle.timingSafeEqual(a, b) };
}

async function setLock(db: D1Database, request: Request, access: Access): Promise<Response> {
  if (access.locked && !access.owner) throw new ApiError(403, '이 기기는 권한이 없어요.');
  const body = await readBody(request);
  const password = isObject(body) && typeof body.password === 'string' ? body.password : '';
  if (password.length < 8 || password.length > 128) invalid('비밀번호는 8~128자로 입력해 주세요.');
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
  const hash = await lockHash(salt, password);
  if (access.locked) {
    await db.prepare('UPDATE app_lock SET salt = ?, hash = ? WHERE id = 1').bind(salt, hash).run();
  } else {
    // Plain INSERT: if someone locked it a moment earlier, this fails instead of overwriting their lock.
    try {
      await db.prepare('INSERT INTO app_lock (id, salt, hash) VALUES (1, ?, ?)').bind(salt, hash).run();
    } catch {
      throw new ApiError(403, '이미 잠금이 설정되어 있어요.');
    }
  }
  return json({ locked: true });
}

async function removeLock(db: D1Database, access: Access): Promise<Response> {
  if (access.locked && !access.owner) throw new ApiError(403, '이 기기는 권한이 없어요.');
  await db.prepare('DELETE FROM app_lock WHERE id = 1').run();
  return json({ locked: false });
}

async function handleApi(request: Request, url: URL, db: D1Database, access: Access): Promise<Response> {
  const { pathname } = url;
  const method = request.method;

  if (pathname === '/api/health' && method === 'GET') return json({ ok: true });
  // Public: the starter routines every visitor begins with. Nothing here comes from the database.
  if (pathname === '/api/defaults' && method === 'GET') return json([MOTION_ROUTINE, ...EXAMPLES]);
  if (pathname === '/api/lock') {
    if (method === 'GET') return json(access);
    if (method === 'POST') return setLock(db, request, access);
    if (method === 'DELETE') return removeLock(db, access);
  }
  // Everything below reads or changes the owner's data.
  if (!access.owner) return json({ detail: '이 기기는 권한이 없어요.' }, 403);
  if (pathname === '/api/owner' && method === 'GET') return json({ ok: true });
  if (pathname === '/api/settings/soundtrack') {
    if (method === 'GET') return getSoundtrack(db);
    if (method === 'PUT') return saveSoundtrack(db, request);
  }
  if (pathname === '/api/routines') {
    if (method === 'GET') return listRoutines(db);
    if (method === 'POST') return createRoutine(db, request);
  }
  const routineMatch = /^\/api\/routines\/([^/]+)$/.exec(pathname);
  if (routineMatch) {
    const id = parseId(routineMatch[1]);
    if (method === 'PUT') return updateRoutine(db, id, request);
    if (method === 'DELETE') return deleteRoutine(db, id);
  }
  if (pathname === '/api/sessions') {
    if (method === 'GET') return listSessions(db, url.searchParams.get('date'));
    if (method === 'POST') return saveSession(db, request);
  }
  const sessionMatch = /^\/api\/sessions\/([^/]+)$/.exec(pathname);
  if (sessionMatch && method === 'DELETE') return deleteSession(db, parseId(sessionMatch[1]));

  return json({ detail: 'Not Found' }, 404);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }
    try {
      const open = url.pathname === '/api/health' || url.pathname === '/api/defaults';
      if (!open) await ensureDatabase(env.DB);
      const access = open ? { locked: true, owner: false } : await readAccess(request, env.DB);
      return await handleApi(request, url, env.DB, access);
    } catch (error) {
      if (error instanceof ApiError) {
        return json({ detail: error.message }, error.status);
      }
      console.error(error);
      return json({ detail: 'Internal Server Error' }, 500);
    }
  },
};
