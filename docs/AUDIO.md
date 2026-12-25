# 오디오 목록

외부 음원 파일은 하나도 연결하지 않았다. 모든 소리는 `src/audio/audio.ts`가 실행 중에 WebAudio로 합성하는 **임시음**이다.

| 이벤트 ID | 파일 | 제작자 | 사용 범위 | 출처 |
|---|---|---|---|---|
| §8의 전체 이벤트, 목소리, 음악, 파도 | 없음(코드 합성) | 이 프로젝트 | 제한 없음 | `src/audio/audio.ts` |

녹음본으로 교체할 때는 `GameAudio.onEvent`의 해당 `case`만 바꾸고 이 표에 파일명, 제작자, 사용 범위, 출처를 적는다.
글꼴: Gothic A1, Cinzel, Dokdo (SIL OFL 1.1). 라이선스는 `src/assets/`에 있다.
