# 데일리 무브셋 — 작업 메모

새 대화에서 이 저장소를 불러올 때 먼저 읽는 파일입니다.

## 개요
- 앱 이름: 데일리 무브셋 (홈트 루틴 웹앱, PWA)
- 저장소: `twinkling0808/home-workout-routine`
- 프론트: React + Vite + TypeScript, 화면은 모두 한국어
- 백엔드: Cloudflare Worker (`worker/index.ts`) + D1(SQLite)
- 빌드된 화면(`dist/`)은 Worker의 `ASSETS`로 제공, `/api/*`는 Worker가 먼저 처리

## 배포
- `main`에 푸시하면 Cloudflare Workers Builds가 자동 배포 (build `npm run build`, deploy `npx wrangler deploy`)
- Worker 이름은 Cloudflare 프로젝트 이름과 같아야 함: `home-workout-routine` (`wrangler.toml`)
- 주소: `home-workout-routine.aylalab.workers.dev`
- D1: `home-workout-routine` (database_id는 `wrangler.toml`)
- 작업 샌드박스에서는 Cloudflare API에 접근할 수 없어 직접 배포 불가 → 푸시로만 배포
- 로컬 확인: `npm run worker:dev` (8787), Vite 프록시가 여기로 연결됨
- 타입 검사: `npx tsc --noEmit -p .`, Worker는 `--lib ES2022 --types @cloudflare/workers-types --skipLibCheck`

## 구령·시간 규칙 (`src/lib`)
- 구령은 1~10까지 말하고 다시 1부터 (`spokenNumber`). 화면 큰 글씨도 같은 숫자, 작은 글씨는 실제 회차
- 속도는 하나로 통합: 영상·구령·운동 시간이 같이 변함 (벽 스쿼트 같은 유지 동작은 구령 속도만)
- 운동 편집에서는 "한 회당 시간(초)"을 입력하면 총 시간 자동 계산 (`durationForPace`)
- 트라이셉스 킥백: 15회 35초 (약 2초/회). 기존 DB는 `kickback_pace_v1` 마커로 한 번만 자동 수정
- 기록에 저장된 과거 스냅샷은 바뀌지 않음

## 데이터 저장 방식 (소유자 / 방문자)
- 모든 저장 호출은 `src/lib/store.ts` 한 곳을 거침. 접근 상태는 `src/lib/owner.ts` (`initAccess`가 첫 화면 전에 서버의 `/api/lock` 상태를 읽음)
- **잠금 꺼짐(기본)**: 모든 기기가 소유자 → 전부 서버(D1)에 저장·조회 (예전과 동일)
- **잠금 켜짐**: 비밀번호를 가진 기기만 소유자(서버 저장). 나머지 기기(방문자)는 루틴·기록·곡 선택을 그 기기 브라우저에만 저장하고 서버에는 아무것도 올리지 않음
- 잠금은 루틴 설정 화면 아래 "서버 기록 잠금"에서 켜고 끔 (비밀번호 8자 이상, "무작위" 버튼). 비밀번호는 솔트+SHA-256 해시로 D1 `app_lock` 테이블에 저장. 방문자 화면에는 잠금 메뉴가 보이지 않음. Cloudflare 대시보드 설정 불필요
- 서버는 `x-owner-key` 헤더(URL 인코딩된 비밀번호)가 맞는 요청만 루틴·기록·곡 설정을 읽고 쓰게 함. `/api/defaults`(기본 루틴), `/api/health`, `/api/lock`(상태 조회)만 공개
- 다른 기기 등록: 소유자 기기에서 "기기 등록 링크 복사" → 새 기기에서 `주소/?owner=비밀번호` 한 번 접속 (주소창에서 값은 지워짐). 비밀번호를 바꾸면 이전 기기는 자동으로 방문자 상태가 됨
- 비밀번호를 잊으면: Cloudflare D1 콘솔에서 `DELETE FROM app_lock;` 실행하면 잠금 꺼짐 상태로 복구
- 방문자는 설정 화면의 "백업 저장 / 백업 불러오기"로 JSON 파일에 옮길 수 있음
- "기본 루틴 되돌리기": 이름이 없는 기본 루틴만 다시 추가 (`store.restoreDefaults`, 직접 만든 루틴은 그대로). 기본 루틴은 서버의 `/api/defaults`에서 받음

## 자세 유지 동작 (월 싯)
- 유지 동작 앞에 5초 준비 구간(`HOLD_LEAD`)을 고정으로 둠. 이 동안 시작 안내가 나오고 타이머는 설정한 유지 시간(예: 20초)에 멈춰 "자세 준비"로 표시, 끝나면 유지 시간 카운트다운 시작
- 타이머·진행률·총 시간은 준비 구간 포함(`exerciseSeconds`), 화면에 보이는 동작 시간은 준비 제외(`workSeconds`). 횟수 동작은 영향 없음

## 설정 화면 (탭)
- 메뉴 이름은 '설정'. 탭 3개: 루틴(편집·기본 루틴 되돌리기) / 배경음악(곡 선택·내 음악 추가·음량) / 일반(서버 기록 잠금·백업·버전)
- 구현: `manage/Settings.tsx`(탭 상태), `manage/MusicSettings.tsx`. 곡 선택은 운동 화면의 사운드 설정과 같은 `TrackPicker`를 공유하고, 음량은 `sound.ts`의 `getMusicVolume`으로 양쪽이 공유
- 루틴을 열어 편집하면 항상 루틴 탭, 그 외에는 마지막 탭을 기억(`settings-tab-v1`, localStorage). 편집 중 탭을 바꾸면 '변경 사항 닫기' 확인

## 내 음악 추가 (기기별 저장)
- 사운드 설정의 "내 음악 추가"로 각자 mp3·m4a·wav 등을 넣음. 25MB 이하, 최대 10곡, 재생 가능 여부를 먼저 확인
- 파일은 이 기기의 IndexedDB(`daily-moveset-music`)에만 저장. 서버·D1에는 올라가지 않음. 백업 JSON에도 포함되지 않음
- 고른 곡은 `local-track-choice-v1`(localStorage)에 기억되며 서버 선택보다 우선. 기본 곡을 고르면 해제되고 서버에 저장
- 구현: `src/lib/localTracks.ts`(저장·재생 URL), `src/lib/tracks.ts`(`local-` 아이디와 정보), `useTrackSelection.ts`, `TrackPicker.tsx`
- 내 음악은 반복 재생이 이음새 없이 맞지 않을 수 있음(원곡 루프와 달리 직접 맞춘 루프가 아님)

## 배경음악
- 3곡(`first-bounce` 팝 펑크 140, `core-flow` 디스코 하우스 128, `final-lift` 일렉트로 댄스 138)은 `tools/make-tracks.py`로 합성한 오리지널 루프 (약 85~90초, 160kbps, -15.5 LUFS, 이음새 없이 반복)
- 추가 2곡(`golden-storm` 골든 스톰, `positive-energy` 포지티브 에너지)은 Mixkit 음원(Stock Music Free License: 웹 공개 재생·배포 허용, 게임·CD/DVD·방송·리믹스 불가, 출처 표기는 곡 설명에 'Mixkit'으로 표시). 원본 메타데이터 유지. `make-tracks.py`가 만들지 않으므로 별도 파일. -15.5 LUFS, 160kbps mp3로 인코딩. 장르·BPM 표기는 자동 분석 추정값
- 곡을 추가·제거할 때 같이 고칠 곳: `src/lib/tracks.ts`, `src/components/TrackSleeve.tsx`, `worker/index.ts`의 `TRACK_IDS`(서버가 없는 곡을 쓰던 기록은 기본 곡으로 바뀜)
- 다시 만들거나 손볼 때: `python3 tools/make-tracks.py` (numpy, scipy, ffmpeg 필요) → `public/media/sound/*.mp3` 덮어쓰기. 곡 이름·BPM·설명은 `src/lib/tracks.ts`
- 보류: 사용자가 음원 파일을 올려 쓰는 기능 (방문자 기기 IndexedDB에 저장하는 방식을 생각 중)

## 세트 수
- 스튜디오에서 시작 전에 루틴별 세트 수(1~20)를 정하는 ± 입력, 기기에 기억됨 (`src/lib/sets.ts`, localStorage)
- 세트 수만큼 루틴을 이어 붙여 한 번에 진행 (`expandSets`). 세트 사이 휴식은 마지막 동작 휴식과 30초 중 큰 값
- 기록에는 이어 붙인 루틴이 "루틴명 · N세트"로 저장 (서버 변경 없음). 진행 중에는 상태 칩에 "2/3세트" 표시

## 화면 꺼짐 방지
- 운동 시작 후 일시정지 포함, 완료·초기화 전까지 화면 자동 꺼짐을 막음 (`src/lib/useWakeLock.ts`, Screen Wake Lock API)
- 탭이 가려졌다 돌아오면 자동으로 다시 요청. 지원하지 않는 브라우저에서는 기기 설정을 따름

## 버전 표시
- 루틴 설정 화면 맨 아래에 "데일리 무브셋 v버전 · 빌드 날짜 · 커밋" 표시
- 버전은 `package.json`의 `version` 값 (현재 1.1.0), 올릴 때는 이 값만 수정
- 빌드 날짜(한국 시간)와 커밋은 `vite.config.ts`에서 빌드 때 주입. 커밋은 Cloudflare 배포 때만 표시 (`WORKERS_CI_COMMIT_SHA`)

## 서버 구조
- 별도 서버 없음: Cloudflare Worker가 API를 처리하고 D1이 데이터를 저장 (요청 시에만 실행, 관리할 서버 없음)

## DB 초기화
- 첫 API 호출 때 테이블 생성과 시드가 실행됨 (`initDatabase`), 시드 여부는 `routine_app_metadata` 키로 구분

## 보류 중
- **DayBook 연동**: 운동 완료 화면에 버튼을 두고, 누르면 DayBook이 열리며 홈트 기록이 자동 생성되게 함
  - 필요한 것: DayBook HTML 파일, 접속 주소, 기록을 넣을 카테고리
  - DayBook은 브라우저 로컬 저장소를 쓰는 단일 HTML 웹앱이라 링크로 값을 넘기는 방식으로 설계

## 디자인 취향
- 화면 설명 문구는 최소화, 값과 짧은 안내만
- 깔끔하고 촌스럽지 않게, 색은 시안 여러 개 중에서 고르는 방식
- 기존 색 테마 세트(이화그린+배꽃, 학교파랑+노랑, 데이북)는 앱 테마로 선택 가능해야 함
- 아이콘은 2색 미니멀. 앱 아이콘은 스텝잭 별 모양, 허브(`twinkling0808/mainhub`, "Ayla's Main Hub")는 허브 노드 모양

## 관련 저장소
- `twinkling0808/mainhub`: 허브 사이트 (아이콘·PWA 설정 완료)

## 코치 음성 (여성/남성)
- 구령은 Supertonic 2 (스타일 F1 여성, M1 남성)로 미리 만든 짧은 조각을 이어 재생한다: `name-<동작>` + `rep-<N>`(3~30, 40, 50회) 또는 `hold-<초>`(10·15·20·25·30·40·45·50·60초), 휴식은 `rest-<동작>`.
- 숫자 세기는 `count-1..10`만 있고 11 이후는 반복(`spokenNumber`).
- 조각에 없는 횟수나 직접 고친 구령 문구는 기기 음성(TTS)으로 읽는다.
- 선택은 이 기기에만 저장(`coach-voice-v1`, 기본 여성). 설정 > 일반, 소리 창에서 바꾼다.
- 다시 만들기: `python3 -I tools/voice/render.py <supertonic-2 스냅샷 경로> [--voice f m] [--only 키…]` → `public/media/coach/f|m/`.

## 버티기 구령과 종료 멘트
- 월 싯 같은 버티기 동작: 시작 안내 뒤 10초마다 "십 초, 이십 초…"(`mark-N`), 끝나기 3초 전부터 "셋, 둘, 하나". 끝나기 5초 안쪽의 10초 표시는 건너뛴다.
- 운동이 모두 끝나면 "오늘의 운동이 종료되었습니다. 수고하셨습니다!"(`finish`). 음성 안내를 끄면 나오지 않는다.
