# 한국어 코치 음원
기본 동작·휴식 안내 35개와 독립형 숫자 1~99의 **AI 합성 음성**을 앱 내부의 `public/media/coach/`에 배포한다. 전문 성우의 녹음이나 특정 실존 인물의 목소리 모사가 아니다. 사용자 구령과 개인 운동 기록은 제작에 쓰지 않으며, 앱에서 외부 TTS 서버에 전송하지 않는다.

제작 모델: [Supertone/supertonic-2](https://huggingface.co/Supertone/supertonic-2/tree/75e6727618a02f323c720cba9478152d4bc16ca4), 공식 예시 스타일 F1, 한국어, 추론 8스텝. 모델은 [OpenRAIL-M](https://huggingface.co/Supertone/supertonic-2/blob/75e6727618a02f323c720cba9478152d4bc16ca4/LICENSE)로 배포된다. 배포하는 것은 고정된 문장을 생성한 음원뿐으로, 가중치·화자 스타일·추론 프로그램을 웹앱에 포함하지 않는다. 라이선스 제6조에 따라 출력물에는 이용 조건이 적용되며, 라이선스 제공자는 출력에 관한 권리를 주장하지 않는다.

## 재생성
- Python 3, NumPy, ONNX Runtime, FFmpeg(libmp3lame) 설치
- 위 리비전의 `onnx/` 및 `voice_styles/F1.json`을 로컬 제작 디렉터리에 내려받기. 웹앱의 `public` 아래에 두지 않는다.
- `python tools/voice/render.py /path/to/snapshot` 실행. 특정 음원만 만들려면 `--only count-1 rest-stepjack` 등으로 지정한다.
- 한국어 문장과 띄어쓰기는 `tools/audio/phrases.json`, 숫자는 하나·둘·셋 등의 고유어를 쓴다. 시작/끝 무음을 짧게 다듬고 피크에 여유를 두어 32 kHz 모노 MP3로 인코딩한다. 100 이상의 숫자 및 임의의 맞춤 구령은 기기의 한국어 읽기 기능을 사용하므로 가용 여부가 다를 수 있다.

## 교체한 음악
〈펄스 드라이브〉 제작과 검증은 `tools/music/README.md` 참조. `tools/audio/`의 구 eSpeak·116 BPM 제작 방식은 과거 버전으로, 현행 기본 음원을 생성하지 않는다.
