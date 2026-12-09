# 루틴온 기본 음원
## 제작과 권리
- `workout-loop.mp3`: **〈움직임의 리듬〉** — 116 BPM, 4/4, 24마디, 약 49.7초. 앱을 위해 새로 구성한 보컬 없는 운동곡. 킥·스네어·하이햇·셰이커, 베이스, 전자 피아노, 패드와 플럭을 `render_music.py`가 직접 합성·편곡한다. 외부 곡, 샘플, 사운드폰트가 들어가지 않는다. 앱에 포함하고 배포할 수 있는 프로젝트 원본이다.
- 나머지 MP3: `phrases.json`의 문구를 제작 환경에서 로컬로 합성한다. [MeloTTS-Korean](https://huggingface.co/myshell-ai/MeloTTS-Korean)(MIT)을 우선 사용할 수 있고, 의존성을 최소화하려면 eSpeak NG의 한국어 음성(`ko`, 엔진 자체는 [GPL-3.0-or-later](https://github.com/espeak-ng/espeak-ng))도 선택할 수 있다. 엔진, 모델 가중치, 성우 원본 녹음은 앱과 배포하지 않는다. FFmpeg와 LAME도 제작 도구로만 사용한다. 최종 사용자의 한국어 음성이나 음성 API가 필요하지 않다.
- 사용자 지정 문구는 제공된 안내와 일치할 때만 파일을 쓰고, 그 외에는 사용 가능한 한국어 음성 합성을 사용한다. 언어 지원이 없거나 실패하면 텍스트를 표시하고 기본 시작 구령으로 전환한다. 내장 목록에 없는 휴식 전환은 동작명을 잘못 읽는 대신 화면에서 확인하도록 안내한다.
## 음원 만들기 (개발 환경에서 1회)
Python 3와 FFmpeg + libmp3lame을 설치한 환경에서 실행한다. 기본 음성 제작 경로는 eSpeak NG + Korean(`espeak-ng --voices=ko`)을 필요로 한다. 자연스러운 음성을 원하면 공식 MeloTTS를 별도 제작 환경에 설치한 다음 `python3 tools/audio/render_voice.py --engine melo`로 대신 생성한다. MeloTTS는 처음 초기화할 때 한국어 모델 파일을 내려받을 수 있지만 문장 합성은 로컬에서 실행한다. 앱을 배포할 때는 결과 MP3를 `public/media/sound/`에 포함하고, 어느 엔진을 썼는지 기록한다.
```sh
python3 tools/audio/render_voice.py
python3 tools/audio/render_music.py
python3 tools/audio/verify.py
```
## 앱 연동과 수동 확인
1. 운동 시작/재개 클릭 안에서 `unlockAudio()`를 호출한다. 실행 상태일 때 음악을 시작하고, 표시 단계가 바뀔 때 `speak(cue, .9, { rest, kind })`를 호출한다.
2. 새 예시의 여섯 구령은 `phrases.json` 처음 여섯 문장과 같은 의미의 표현을 사용한다. 이전 기본 예시의 숫자 표기도 지원한다. 목표가 바뀐 문구에는 이전 목표를 읽는 파일을 동작 종류만 보고 재사용하지 않는다.
3. `AUDIO_NOTICE_EVENT` (`studio-audio-notice`) 이벤트의 `CustomEvent<string>.detail`을 현재 화면의 상태 안내에 표시한다. 맞춤 구령 미지원, 로드·재생 실패, 재생 차단 메시지를 제공한다. 자동 재생이 차단된 기기에서 음성 안내나 음악 토글을 다시 켜면 클릭의 재생 권한으로 재시도한다.
4. 재생 확인: 기본 구령 시작 → 음악 자동 감쇠 → 복원, 운동/휴식 전환, 일시정지 → 소리 중지 → 재개 시 음악 위치 유지, 맞춤 구령을 한국어 음성이 없는 기기에서 미리 듣기, 사운드 토글을 따로 끄기. 모바일 Safari·Chrome에서도 같은 흐름을 확인한다.

이번 배포에는 eSpeak NG 한국어로 로컬 렌더링한 구령·전환 음성 35개와 원곡 1개를 포함했다. `verify.py`로 길이, 디코딩, 신호 레벨을 확인한다.
