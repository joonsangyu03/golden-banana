# GOLDEN BANANA

여섯이 함께 길을 열고, 한 명만 열기구로 탈출하는 3D 물리 코미디. 설계 기준은 `CLAUDE.md`.
혼자(봇 5)와 온라인 최대 6인. PC 키보드·마우스, 게임패드, 휴대폰(세로와 가로)을 지원한다.

## 실행

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # 규칙·합격 기준·사운드 이벤트 테스트
npm run sim      # 시드 20개 봇 경기를 끝까지
npm run server   # 온라인 판정 서버(로컬 8787). dev와 함께 켜면 온라인을 시험할 수 있다
npm run build    # dist/index.html 한 파일. 더블클릭으로도 열린다
```

개발 서버 전용 입구(빌드에는 없음): `?dev=p0`은 t=295 결말 검증, `?dev=play&seed=3`은 시드 고정, `&auto=1`은 내 자리도 봇.
브라우저 자동 플레이: 개발 서버를 켠 채 `node tools/e2e.mjs` (Playwright 필요. `tools/pw.mjs`의 경로를 설치 위치에 맞춘다).

## 조작

| 키보드·마우스 | 패드 | 동작 |
|---|---|---|
| WASD / 마우스(또는 방향키) | 왼쪽 / 오른쪽 스틱 | 이동 / 시점 |
| Space | A | 점프, 잡혔을 때 탈출, 매달렸을 때 놓기 |
| E | X | 줄, 도르래, 구조, 줍기, 탑승 |
| 좌클릭 | RT | 밀기, 들고 있으면 던지기 |
| 우클릭 | LT | 잡기. 이어서 좌클릭으로 던지기 |
| R | B | 간식 쓰기 |
| 1 2 3 4 | 십자키 | 감정 표현 |
| Q | Y | 핑 |
| Esc · P | Start | 멈춤, 설정 |

휴대폰: 왼쪽 화면을 끌어 이동, 오른쪽 빈 곳을 끌어 시점, 나머지는 버튼. 밀기·잡기·코코넛은 가까운 상대에게 자동 조준된다.

## 경기 방식과 무기

- **팀전**: 3대3(기본, `mode: 'trio'`)과 2대2(`mode: 'duo'`, 5·6번 자리는 비운다). 앞 번호 절반이 노을팀, 나머지가 파도팀. 정의는 `src/sim/config.ts`의 `MODES`.
- **개인전**: 기존 6인 규칙. `mode: 'solo'`.
- 무기 수치는 `src/sim/config.ts`의 `ARMS`, 상자 위치는 `src/sim/world.ts`의 `CRATES`, 모델과 효과는 `src/render/arms.ts`.
- 열기구는 바나나가 나온 뒤 `T.balloonWait`(30초)에 열린다.
- 규칙 검증은 `tests/p4.test.ts`, 봇 경기 균형은 `npm run sim`(세 방식 각 20판, 결과는 `/tmp/soak-*.json`).

## 온라인 방

- 초대 링크(`?room=코드`)를 열면 이름을 묻지 않고 바로 입장한다. 이름은 방 안에서 바꾼다. 경기 중이면 봇 자리를 이어받는다.
- 방 목록은 `GET /api/server`가 켜져 있는 서버에서 공개 방만 모아 준다. 목록만 보는 동안에는 서버를 새로 켜지 않는다. 방을 만들 때 "방 목록에 보이기"를 끄면 코드와 링크로만 들어올 수 있다.
- `npm run server`와 `npm run dev`를 켠 뒤 `node tools/lobby.mjs`로 확인한다. 세로 조작은 `node tools/mobile.mjs`, 가로는 `node tools/mobile.mjs land`.

## 공유 이미지

`public/og.jpg`(1200x630)는 개발 서버를 켠 뒤 `node tools/og.mjs`로 다시 만든다. 바꾸면 `index.html`의 `og.jpg?v=` 숫자를 올려야 메신저가 새 그림을 받아 간다. 주소가 바뀌면 `index.html`의 og:image와 twitter:image도 고친다.

## 시작 영상

처음 시작할 때 `public/intro.mp4`(휴대폰은 `intro-720.mp4`)가 재생된다. 10초를 본 뒤 버튼, Enter, Space, Esc로 건너뛴다(`src/ui/intro.ts`의 `SKIP_AFTER`). 한 번 봤으면 새로고침 전까지 다시 틀지 않으며, 로비의 "영상 보기"로 언제든 볼 수 있다.

## 재미 요소

- **간식 상자**: 매운 고추(가속), 풋바나나 껍질(미끄러짐), 코코넛(투척), 거품(1회 방어). 한 번에 하나, 바나나 소지자는 못 쓴다. 바나나 전에는 고추와 거품만 나온다.
- **버섯 점프대** 3곳, **섬의 변덕**(둥실둥실·미끌미끌·돌풍, 10초씩), **감정 표현** 4종, 결과 화면 **칭호**.
- 바나나는 광장이 열리고 30초 뒤에 나온다(초안은 경기 시각 180초). `src/sim/config.ts`의 `bananaWait`.

## 온라인 구조

`브라우저 → /api/server(Vercel Function) → 판정 서버(Vercel Sandbox, 서울) ← WebSocket`

- 규칙은 `src/sim` 하나를 서버와 클라이언트가 같이 쓴다. 서버만 승패를 정한다.
- 클라이언트는 입력만 보낸다. 화면은 자기 입력을 먼저 예측하고 초당 15번 오는 스냅샷으로 되감아 맞춘다(`src/net`).
- 서버는 25분 단위로 하나씩 켜고, 방이 살아 있는 동안 6분씩 늘린다. Hobby 요금제 상한이 45분이라 아주 오래 연 방은 닫힐 수 있다.
- 함수 WebSocket을 쓰지 않은 이유: Hobby는 연결이 300초에 끊겨 390초 경기에 모자라고, 같은 인스턴스로 다시 붙는다는 보장이 없다.
- 서버 코드를 고치면 `npm run bundle`로 `api/_bundle.mjs`를 다시 만든다(빌드 때도 자동).

## 구조

| 폴더 | 책임 |
|---|---|
| `src/sim` | 수치(`config.ts`), 월드, 60Hz 규칙. 렌더러와 무관하고 같은 시드·입력이면 같은 결과 |
| `src/bots` | 길찾기, 봇, 슬롯별 컨트롤러(`match.ts`) |
| `src/render` | 원숭이 조각·털·포즈, 섬, 카메라, 입자 |
| `src/audio`, `src/ui` | 이벤트 구독 사운드, HUD, 입력, 설정 |
| `tests`, `tools` | 단계별 테스트, 브라우저 확인 도구 |

## 설계 초안에서 정한 것

- 울타리와 문의 정확한 위치, 엄폐물 배치는 §5 범위 안에서 새로 정했다(`world.ts`).
- "던지기 연습"은 코코넛 3개와 과녁 3개로 만들었다. 바나나가 나오면 사라진다.
- 매달린 상태에서 Space로 놓을 수 있다. 3초를 다 기다리지 않아도 된다.
- E 대상 판정의 정면은 몸 방향과 카메라 방향 중 하나만 맞아도 인정한다. 0.6m 이내는 방향을 묻지 않는다.
- 중력 30m/s². 점프 높이 1.2m는 그대로이고 체공이 짧아져 0.8m 틈 두 개를 연달아 건널 수 있다.

## 교체 목록(임시)

- 원숭이 3종: 감독 시트를 보고 코드로 조각한 모델. 정식 모델이 오면 `src/render/monkey.ts`의 `Monkey`를 바꾼다.
- 모든 소리: 코드 합성 임시음. `docs/AUDIO.md` 참조.
- 화면 문구를 바꾸면 `tools/fonts.py`로 글꼴을 다시 줄인다.

## 오픈월드 「둔갑한 두 원숭이의 여행」

- 첫 화면의 여행으로 들어간다. 원숭이 시합은 황금 바나나를 버는 곳이다(첫 화면의 시합, 또는 사공 두리).
- `src/open/`: `eco.ts` 재화·확률·상점·저장, `story.ts` 이야기와 퀘스트, `land.ts` 땅과 장애물, `trek.ts` 판정(화면 없이 시험), `world.ts` 풍경, `cast.ts` 인물과 기계, `art.ts` 그림 화면, `open.ts` 조작과 화면.
- 기록은 이 브라우저의 `localStorage`에만 남는다. 서버로 보내지 않는다.
- 시험: `npm test`(봇이 마루와 미호로 이야기를 끝까지 걷는다), `node tools/trek.mjs`(진짜 키 입력), `node tools/trek.mjs p`(세로 휴대폰), `node tools/land.mjs`(풍경 촬영).
- 주인공 시트는 `python3 tools/sprites.py 마루.png 미호.png`, 붓글씨 글자는 `tools/brush.txt`에 더하고 `tools/fonts.py`.
