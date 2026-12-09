import json
import math
import os
import re
import sqlite3
from contextlib import asynccontextmanager, closing, contextmanager
from datetime import date as calendar_date, datetime, timezone
from typing import Literal, Optional, Union, get_args
from fastapi import FastAPI, HTTPException, Path, Response
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel, StrictFloat, StrictInt, StrictStr, conint, constr, validator
DB_PATH = os.environ.get("ROUTINE_DB_PATH", "/workspace/data/app.db")
MAX_SQLITE_ID = 2**63 - 1
ISO_TIMESTAMP = re.compile(
    r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}"
    r"(?:\.[0-9]+)?(?:Z|[+-](?:[01][0-9]|2[0-3]):[0-5][0-9])"
)
Animation = Literal["stepjack", "squat", "kneeup", "lunge", "armcircle", "sidestep",
                    "kickback", "wyraise", "crosscrunch", "goodmorning", "wallsit"]
TrackId = Literal["first-bounce", "core-flow", "final-lift"]
DEFAULT_TRACK_ID: TrackId = "first-bounce"
class SoundtrackSetting(BaseModel):
    track_id: TrackId
class Exercise(BaseModel):
    name: constr(strict=True, strip_whitespace=True, min_length=1, max_length=120)
    reps: conint(strict=True, gt=0)
    duration: conint(strict=True, gt=0)
    rest: conint(strict=True, ge=0)
    cue: constr(strict=True, max_length=400)
    animation: Animation
    motion_speed: float = 1.0
    cue_speed: float = 1.0
    @validator('motion_speed', 'cue_speed', pre=True)
    def supported_speed(cls, value):
        if type(value) not in (int, float) or value not in (0.75, 1, 1.25):
            raise ValueError('속도는 0.75배, 1배, 1.25배 중에서 선택해 주세요.')
        return value
class RoutineInput(BaseModel):
    name: constr(strict=True, strip_whitespace=True, min_length=1, max_length=120)
    category: constr(strict=True, strip_whitespace=True, min_length=1, max_length=60)
    exercises: list[Exercise]
    @validator("exercises")
    def require_exercises(cls, value):
        if not value:
            raise ValueError("운동 동작을 한 개 이상 등록해 주세요.")
        return value
class Routine(RoutineInput):
    id: conint(strict=True, gt=0, le=MAX_SQLITE_ID)
def utc_timestamp(value: str) -> str:
    if not ISO_TIMESTAMP.fullmatch(value):
        raise ValueError("완료 시각을 시간대가 포함된 ISO 8601 형식으로 입력해 주세요.")
    try:
        parsed = datetime.fromisoformat(value[:-1] + "+00:00" if value.endswith("Z") else value)
        return parsed.astimezone(timezone.utc).isoformat(timespec="microseconds")
    except (ValueError, OverflowError) as exc:
        raise ValueError("유효한 완료 시각을 입력해 주세요.") from exc
class SessionInput(BaseModel):
    run_id: constr(strict=True, strip_whitespace=True, min_length=1, max_length=160)
    routine: Routine
    elapsed: Union[StrictInt, StrictFloat]
    completed_at: StrictStr
    @validator("elapsed")
    def validate_elapsed(cls, value):
        if value < 0 or (isinstance(value, float) and not math.isfinite(value)):
            raise ValueError("총 소요 시간은 0 이상의 유한한 초 단위 숫자여야 해요.")
        return value
    @validator("completed_at")
    def validate_completed_at(cls, value):
        utc_timestamp(value)
        return value
class Session(SessionInput):
    id: int
def example(name: str, reps: int, duration: int, rest: int, animation: Animation, cue: str = ""):
    return Exercise(name=name, reps=reps, duration=duration, rest=rest,
                    cue=cue or f"{name}, {reps}회 시작합니다.", animation=animation)
EXAMPLES = [
    RoutineInput(name="전신 밸런스 루틴", category="전신", exercises=[
        example("스텝잭", 30, 45, 15, "stepjack", "스텝잭, 좌우 30회 시작합니다."),
        example("스쿼트", 20, 45, 15, "squat"),
        example("니업", 30, 45, 15, "kneeup"),
        example("런지", 20, 45, 15, "lunge"),
        example("암 서클", 20, 45, 15, "armcircle"),
        example("사이드 스텝", 30, 45, 0, "sidestep"),
    ]),
    RoutineInput(name="상체 집중 루틴", category="상체", exercises=[
        example("암 서클", 20, 40, 15, "armcircle"),
        example("스텝잭", 24, 40, 15, "stepjack"),
        example("암 서클 역방향", 20, 40, 0, "armcircle"),
    ]),
    RoutineInput(name="하체 강화 루틴", category="하체", exercises=[
        example("스쿼트", 20, 45, 15, "squat"),
        example("런지", 20, 45, 15, "lunge"),
        example("사이드 스텝", 24, 40, 15, "sidestep"),
        example("니업", 24, 40, 0, "kneeup"),
    ]),
    RoutineInput(name="코어 안정화 루틴", category="코어", exercises=[
        example("균형 니업", 16, 40, 15, "kneeup"),
        example("균형 런지", 16, 40, 15, "lunge"),
        example("천천히 스쿼트", 12, 40, 0, "squat"),
    ]),
]
MOTION_ROUTINE = RoutineInput(name="데일리 전신 루틴", category="전신", exercises=[
    example("스텝잭", 30, 45, 10, "stepjack", "스텝잭, 좌우 삼십 회 시작합니다."),
    example("트라이셉스 킥백", 15, 30, 10, "kickback", "트라이셉스 킥백, 열다섯 회 시작합니다."),
    example("W–Y 암 레이즈", 15, 30, 10, "wyraise", "더블유 와이 암 레이즈, 열다섯 회 시작합니다."),
    example("스탠딩 크로스 크런치", 20, 40, 10, "crosscrunch", "스탠딩 크로스 크런치, 좌우 스무 회 시작합니다."),
    example("맨몸 굿모닝", 12, 35, 10, "goodmorning", "맨몸 굿모닝, 열두 회 시작합니다."),
    example("월 싯", 1, 20, 0, "wallsit", "월 싯, 이십 초 동안 자세를 유지하세요."),
])
def get_db():
    os.makedirs(os.path.dirname(os.path.abspath(DB_PATH)), exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    return conn
@contextmanager
def database():
    with closing(get_db()) as conn, conn:
        yield conn
def json_text(value) -> str:
    return json.dumps(jsonable_encoder(value), ensure_ascii=False, separators=(",", ":"))
def routine_values(routine: RoutineInput) -> tuple[str, str, str]:
    return routine.name, routine.category, json_text(routine.exercises)
def init_db():
    with database() as conn:
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS routines (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                exercises_json TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                run_id TEXT NOT NULL UNIQUE,
                routine_json TEXT NOT NULL,
                elapsed_json TEXT NOT NULL,
                completed_at TEXT NOT NULL,
                completed_date TEXT NOT NULL,
                completed_utc TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS sessions_by_date ON sessions (completed_date, completed_utc, id);
            CREATE INDEX IF NOT EXISTS sessions_by_time ON sessions (completed_utc, id);
            CREATE TABLE IF NOT EXISTS routine_app_metadata (key TEXT PRIMARY KEY);
            CREATE TABLE IF NOT EXISTS soundtrack_settings (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                track_id TEXT NOT NULL
            );
        """)
        # Retire obsolete song preferences without changing any routine or workout record.
        tracks = get_args(TrackId)
        placeholders = ','.join('?' for _ in tracks)
        conn.execute(f"UPDATE soundtrack_settings SET track_id = ? WHERE track_id NOT IN ({placeholders})",
                     (DEFAULT_TRACK_ID, *tracks))
        # The marker and examples commit together, and intentionally deleted examples stay deleted.
        marker = conn.execute("INSERT OR IGNORE INTO routine_app_metadata (key) VALUES ('seed_routines_v1')")
        if marker.rowcount == 1:
            conn.executemany("INSERT INTO routines (name, category, exercises_json) VALUES (?, ?, ?)",
                             map(routine_values, EXAMPLES))
        added = conn.execute("INSERT OR IGNORE INTO routine_app_metadata (key) VALUES ('seed_motion_v2')")
        if added.rowcount == 1:
            row = conn.execute("INSERT INTO routines (name, category, exercises_json) VALUES (?, ?, ?)",
                               routine_values(MOTION_ROUTINE))
            conn.execute("INSERT INTO routine_app_metadata (key) VALUES (?)", (f"motion_set:{row.lastrowid}",))
@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield
app = FastAPI(lifespan=lifespan)
def routine_from_row(row: sqlite3.Row) -> Routine:
    return Routine(id=row["id"], name=row["name"], category=row["category"],
                   exercises=json.loads(row["exercises_json"]))
def session_from_row(row: sqlite3.Row) -> Session:
    return Session(id=row["id"], run_id=row["run_id"], routine=json.loads(row["routine_json"]),
                   elapsed=json.loads(row["elapsed_json"]), completed_at=row["completed_at"])
@app.get("/api/health")
def health():
    return {"ok": True}
@app.get("/api/settings/soundtrack", response_model=SoundtrackSetting)
def get_soundtrack():
    with database() as conn:
        row = conn.execute("SELECT track_id FROM soundtrack_settings WHERE id = 1").fetchone()
        return SoundtrackSetting(track_id=row["track_id"] if row else DEFAULT_TRACK_ID)
@app.put("/api/settings/soundtrack", response_model=SoundtrackSetting)
def save_soundtrack(setting: SoundtrackSetting):
    with database() as conn:
        conn.execute("""
            INSERT INTO soundtrack_settings (id, track_id) VALUES (1, ?)
            ON CONFLICT(id) DO UPDATE SET track_id = excluded.track_id
        """, (setting.track_id,))
    return setting
@app.get("/api/routines", response_model=list[Routine])
def list_routines():
    with database() as conn:
        rows = conn.execute("""SELECT * FROM routines AS r ORDER BY EXISTS (
            SELECT 1 FROM routine_app_metadata WHERE key = 'motion_set:' || r.id
        ) DESC, r.id""")
        return [routine_from_row(row) for row in rows]
@app.post("/api/routines", response_model=Routine, status_code=201)
def create_routine(routine: RoutineInput):
    with database() as conn:
        cursor = conn.execute("INSERT INTO routines (name, category, exercises_json) VALUES (?, ?, ?)",
                              routine_values(routine))
        return Routine(id=cursor.lastrowid, name=routine.name, category=routine.category, exercises=routine.exercises)
@app.put("/api/routines/{id}", response_model=Routine)
def update_routine(routine: RoutineInput, id: int = Path(..., gt=0, le=MAX_SQLITE_ID)):
    with database() as conn:
        cursor = conn.execute("UPDATE routines SET name = ?, category = ?, exercises_json = ? WHERE id = ?",
                              (*routine_values(routine), id))
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="루틴을 찾을 수 없어요.")
        return Routine(id=id, name=routine.name, category=routine.category, exercises=routine.exercises)
@app.delete("/api/routines/{id}", status_code=204, response_class=Response)
def delete_routine(id: int = Path(..., gt=0, le=MAX_SQLITE_ID)):
    with database() as conn:
        if conn.execute("DELETE FROM routines WHERE id = ?", (id,)).rowcount == 0:
            raise HTTPException(status_code=404, detail="루틴을 찾을 수 없어요.")
    return Response(status_code=204)
@app.post("/api/sessions", response_model=Session)
def save_session(session: SessionInput):
    with database() as conn:
        conn.execute("""
            INSERT INTO sessions (run_id, routine_json, elapsed_json, completed_at, completed_date, completed_utc)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(run_id) DO NOTHING
        """, (session.run_id, json_text(session.routine), json_text(session.elapsed), session.completed_at,
              session.completed_at[:10], utc_timestamp(session.completed_at)))
        # Return the originally committed snapshot even if retry data differs.
        row = conn.execute("SELECT * FROM sessions WHERE run_id = ?", (session.run_id,)).fetchone()
        return session_from_row(row)
@app.get("/api/sessions", response_model=list[Session])
def list_sessions(date: Optional[str] = None):
    if date is not None:
        try:
            if calendar_date.fromisoformat(date).isoformat() != date:
                raise ValueError
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="조회 날짜를 YYYY-MM-DD 형식으로 입력해 주세요.") from exc
    query = "SELECT * FROM sessions"
    params = ()
    if date is not None:
        query += " WHERE completed_date = ?"
        params = (date,)
    query += " ORDER BY completed_utc DESC, id DESC"
    with database() as conn:
        return [session_from_row(row) for row in conn.execute(query, params)]
