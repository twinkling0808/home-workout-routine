import json
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from fastapi import HTTPException
from fastapi.encoders import jsonable_encoder
from pydantic import ValidationError
from backend import main
class RoutineStorageTests(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        db_path = patch.object(main, "DB_PATH", str(Path(directory.name) / "app.db"))
        db_path.start()
        self.addCleanup(db_path.stop)
        main.init_db()
    def session(self, routine, run_id="run-1", completed_at="2026-07-14T00:30:00.123+09:00", elapsed=345):
        return main.SessionInput(routine=routine, run_id=run_id, completed_at=completed_at, elapsed=elapsed)
    def test_examples_seed_once_and_no_initial_records(self):
        routines = main.list_routines()
        self.assertEqual([(routine.name, routine.category) for routine in routines], [
            ("데일리 전신 루틴", "전신"),
            ("전신 밸런스 루틴", "전신"), ("상체 집중 루틴", "상체"),
            ("하체 강화 루틴", "하체"), ("코어 안정화 루틴", "코어"),
        ])
        self.assertEqual([e.animation for e in routines[0].exercises],
                         ['stepjack', 'kickback', 'wyraise', 'crosscrunch', 'goodmorning', 'wallsit'])
        self.assertEqual(routines[0].exercises[-1].duration, 20)
        self.assertEqual([exercise.name for exercise in routines[1].exercises],
                         ["스텝잭", "스쿼트", "니업", "런지", "암 서클", "사이드 스텝"])
        self.assertEqual(jsonable_encoder(routines[1].exercises[0]), {
            "name": "스텝잭", "animation": "stepjack", "reps": 30, "duration": 45, "rest": 15,
            "cue": "스텝잭, 좌우 30회 시작합니다.",
            "motion_speed": 1.0, "cue_speed": 1.0,
        })
        self.assertEqual(main.list_sessions(), [])
        for routine in routines:
            self.assertEqual(main.delete_routine(routine.id).status_code, 204)
        main.init_db()
        self.assertEqual(main.list_routines(), [])
    def test_existing_install_adds_motion_set_only_once(self):
        # Recreate the pre-upgrade state in this isolated temporary DB only.
        featured, *previous = main.list_routines()
        main.delete_routine(featured.id)
        with main.database() as conn:
            conn.execute("DELETE FROM routine_app_metadata WHERE key = 'seed_motion_v2' OR key LIKE 'motion_set:%'")
        saved = main.save_session(self.session(previous[0]))
        main.init_db()
        main.init_db()
        self.assertEqual(main.list_routines()[1:], previous)
        self.assertEqual(main.list_sessions(), [saved])
        self.assertEqual(len(main.list_routines()[0].exercises), 6)
    def test_edit_delete_keep_original_session_snapshot_and_retries(self):
        first = main.list_routines()[0]
        routine = main.create_routine(main.RoutineInput(
            name="나만의 루틴", category="전신", exercises=first.exercises,
        ))
        payload = self.session(routine)
        stored = main.save_session(payload)
        self.assertEqual(jsonable_encoder(stored), {"id": stored.id, **jsonable_encoder(payload)})
        self.assertIs(type(stored.elapsed), int)
        updated = main.update_routine(main.RoutineInput(
            name="이름 변경", category="하체", exercises=list(reversed(routine.exercises)),
        ), id=routine.id)
        self.assertEqual(main.list_routines()[-1], updated)
        self.assertEqual(main.save_session(self.session(updated, elapsed=12)), stored)
        main.delete_routine(routine.id)
        with self.assertRaises(HTTPException) as error:
            main.delete_routine(routine.id)
        self.assertEqual(error.exception.status_code, 404)
        main.init_db()
        self.assertEqual(main.list_sessions(), [stored])
    def test_date_uses_original_offset_and_order_uses_absolute_time(self):
        routine = main.list_routines()[0]
        korea = main.save_session(self.session(routine))
        utc = main.save_session(self.session(routine, "run-2", "2026-07-13T20:00:00Z", elapsed=42.5))
        self.assertEqual(utc.elapsed, 42.5)
        self.assertIs(type(utc.elapsed), float)
        self.assertEqual(main.list_sessions(), [utc, korea])
        self.assertEqual(main.list_sessions("2026-07-14"), [korea])
        self.assertEqual(main.list_sessions("2026-07-13"), [utc])
        self.assertEqual(main.list_sessions("2026-07-15"), [])
        for invalid_date in ("2026-07-32", "20260714", "", "2026-7-14"):
            with self.subTest(date=invalid_date), self.assertRaises(HTTPException) as error:
                main.list_sessions(invalid_date)
            self.assertEqual(error.exception.status_code, 422)
    def test_concurrent_retry_stores_one_record(self):
        payload = self.session(main.list_routines()[0])
        with ThreadPoolExecutor(max_workers=4) as pool:
            saved = list(pool.map(main.save_session, [payload] * 8))
        self.assertEqual(main.list_sessions(), [saved[0]])
        self.assertTrue(all(record == saved[0] for record in saved))
    def test_soundtrack_upgrade_and_restart_keep_existing_data(self):
        routines = main.list_routines()
        record = main.save_session(self.session(routines[0]))
        with main.database() as conn:
            # Simulate a pre-soundtrack installation in the isolated test database.
            conn.execute("DROP TABLE soundtrack_settings")
        main.init_db()
        self.assertEqual(jsonable_encoder(main.get_soundtrack()), {"track_id": "first-bounce"})
        for retired in ("pulse-drive", "sunbeam-pop", "neon-sprint", "break-point", "workout-loop"):
            with main.database() as conn:
                conn.execute("INSERT OR REPLACE INTO soundtrack_settings VALUES (1, ?)", (retired,))
            main.init_db()
            self.assertEqual(main.get_soundtrack().track_id, "first-bounce")
            with self.assertRaises(ValidationError):
                main.SoundtrackSetting(track_id=retired)
        for track_id in ("first-bounce", "core-flow", "final-lift"):
            with self.subTest(track_id=track_id):
                choice = main.SoundtrackSetting(track_id=track_id)
                self.assertEqual(main.save_soundtrack(choice), choice)
                self.assertEqual(main.get_soundtrack(), choice)
        main.init_db()
        self.assertEqual(jsonable_encoder(main.get_soundtrack()), {"track_id": "final-lift"})
        self.assertEqual(main.list_routines(), routines)
        self.assertEqual(main.list_sessions(), [record])
    def test_invalid_soundtrack_payload_keeps_previous_choice(self):
        choice = main.save_soundtrack(main.SoundtrackSetting(track_id="core-flow"))
        for payload in ({}, {"track_id": "workout-loop"}, {"track_id": "pulse-drive.mp3"},
                        {"track_id": ""}, {"track_id": None}, {"track_id": 1}, {"track_id": []}):
            with self.subTest(payload=payload), self.assertRaises(ValidationError):
                main.save_soundtrack(main.SoundtrackSetting(**payload))
        self.assertEqual(main.get_soundtrack(), choice)
    def test_independent_speeds_survive_edit_and_snapshot(self):
        routine = main.list_routines()[0]
        base = jsonable_encoder(routine.exercises[0])
        payload = main.RoutineInput(name='같은 동작 다른 템포', category='전신', exercises=[
            {**base, 'motion_speed': 0.75, 'cue_speed': 1.25},
            {**base, 'motion_speed': 1.25, 'cue_speed': 0.75},
        ])
        edited = main.update_routine(payload, routine.id)
        self.assertEqual(main.list_routines()[0], edited)
        main.save_session(self.session(edited, elapsed=60 + 10 + 36))
        main.update_routine(routine, routine.id)
        main.init_db()
        saved = main.list_sessions()[0]
        self.assertEqual(saved.routine, edited)
        self.assertEqual(saved.elapsed, 106)
    def test_read_legacy_speeds_without_rewriting_rows(self):
        routine = main.list_routines()[0]
        snapshot = jsonable_encoder(routine)
        for ex in snapshot['exercises']:
            del ex['motion_speed'], ex['cue_speed']
        old_steps, old_run = json.dumps(snapshot['exercises']), json.dumps(snapshot)
        record = main.save_session(self.session(routine))
        with main.database() as conn:
            conn.execute('UPDATE routines SET exercises_json=? WHERE id=?', (old_steps, routine.id))
            conn.execute('UPDATE sessions SET routine_json=? WHERE id=?', (old_run, record.id))
        main.init_db()
        self.assertEqual(main.list_routines()[0], routine)
        self.assertEqual(main.list_sessions(), [record])
        with main.database() as conn:
            self.assertEqual(conn.execute('SELECT exercises_json FROM routines WHERE id=?', (routine.id,)).fetchone()[0], old_steps)
            self.assertEqual(conn.execute('SELECT routine_json FROM sessions WHERE id=?', (record.id,)).fetchone()[0], old_run)
    def test_invalid_speed_rejected(self):
        ex = jsonable_encoder(main.list_routines()[0].exercises[0])
        for key in ('motion_speed', 'cue_speed'):
            for value in [0, -1, 1.5, True, '0.75', None, float('nan')]:
                with self.subTest(key=key, value=value), self.assertRaises(ValidationError):
                    main.Exercise(**{**ex, key: value})
    def test_invalid_payloads(self):
        routine = main.list_routines()[0]
        exercise = jsonable_encoder(routine.exercises[0])
        for change in ({"name": " "}, {"reps": "30"}, {"duration": 0}, {"rest": -1}, {"animation": "unknown"}):
            with self.subTest(exercise=change), self.assertRaises(ValidationError):
                main.Exercise(**{**exercise, **change})
        with self.assertRaises(ValidationError):
            main.RoutineInput(name="빈 루틴", category="전신", exercises=[])
        for change in ({"run_id": " "}, {"elapsed": -1}, {"elapsed": True}, {"elapsed": float("inf")},
                       {"completed_at": "2026-07-14T00:30:00"}, {"completed_at": "2026-02-30T00:30:00Z"},
                       {"completed_at": "2026-07-14T00:30:00+01:99"}):
            with self.subTest(session=change), self.assertRaises(ValidationError):
                main.SessionInput(**{**jsonable_encoder(self.session(routine)), **change})
        self.assertEqual(main.list_sessions(), [])
if __name__ == "__main__":
    unittest.main()
