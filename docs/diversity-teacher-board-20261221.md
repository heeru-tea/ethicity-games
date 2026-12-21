# 다양성 타운 · 교사 콘솔과 칠판 창 (구현 메모)

기준 커밋 `e2feb13`. 학생 화면(`student-retention.html`)·공용 런타임·Firebase Rules·어댑터는 변경하지 않았습니다.

## 파일

| 파일 | 역할 |
|---|---|
| `diversity-v2/classroom/teacher-console-model.js` | 화면 로직(단계 대응, 집계, 다음 행동, 버튼 용어, 칠판 허용 목록). DOM·Firebase 없음 → 단위 테스트 |
| `diversity-v2/classroom/teacher-console.js` / `.css` | 교사 화면 (교사 페이지에서만 로드) |
| `diversity-v2/classroom/board.html` / `board.js` / `board.css` / `board-render.js` | 칠판 창 (읽기 전용, Firebase·인증 없음) |
| `diversity-v2/classroom/teacher-retention.html` | 위 파일 로드 + 캐시 키 |
| `tests/diversity-teacher-console*.cjs` | 신규 테스트 |

기존 교사 엔진(`ui-retention.js`)은 그대로 두고, 엔진이 이미 읽은 데이터(`ClassroomLobby.render` 인자)와 엔진의 실제 버튼·확인란을 그대로 사용합니다. 권한·저장·확인란 범위 유지 로직이 바뀌지 않습니다.

## 실제 상태 ↔ 화면 단계

| Firebase `phase` (+조건) | 화면 단계 | 교사가 누르는 버튼 (엔진 id) |
|---|---|---|
| `issue` | 01 수업 입장 | 참여 승인 → **관찰·제안 활동 시작** (`proposal-phase`) |
| `proposal` | 02 관찰 / 03 제안 (한 phase, 칠판 안내만 전환) | **제안 마감 및 후보 검토** (`review-phase`) |
| `review`, 라운드 없음 | 03 제안 → 후보 | **선택 후보 확정** (`lock-candidates`) → **학생 선택 시작** (`start-selection`) |
| `vote` | 04 그림 선택 | **선택 마감 및 집계 준비** (`review-phase`) |
| `review` + `activeRound`, 자료 없음 | 04 선택 마감 | **선택 집계 및 실험 자료 확정** (`compile`) |
| `pool`, `draw`(결과 없음) | 05 모의실험 준비 | **모의실험 실행 및 결과 공개** (`run`) |
| `draw`(결과 있음) | 05 결과 | **성찰 활동 시작** (`reflect-phase`); 보조: 같은 자료로 다시 실험(`run`), 그림을 바꿔 새 실험(`new-round`) |
| `reflection` | 06 성찰 | **성찰 제출 마감** (`toggle`) → 수업 기록 내려받기(`export`) → **수업 종료**(`end`) |
| `ended` | 07 마무리 | 기록 내려받기, (위험 영역) 학습 기록 삭제 |

`review` + `activeRound` + 자료(pool) 있음은 “그림을 바꿔 새 실험” 이후이며 후보 확정부터 다시 시작합니다.

## 칠판 창 통신

- 교사 창이 `window.open(board.html#b=<무작위 id>)` (이름 있는 창 → 수업당 1개 재사용).
- 같은 출처 `BroadcastChannel('ethicity-diversity-board-<id>')`. URL·메시지에 교사 토큰, 인증 정보, 학생 uid를 넣지 않습니다. 칠판 창 URL에는 방/수업 ID도 없습니다.
- **예외:** 입장 단계의 QR을 만들기 위한 `view.joinUrl`(학생 참여 링크)에는 방 ID·수업 ID·초대 코드가 들어 있습니다. 학생에게 화면으로 공개하는 것과 같은 정보이며, 칠판은 이 값을 QR로만 사용합니다.
- 교사 → 칠판: `{t:'state', sid, gen, seq, view}`. `view`는 `TeacherConsoleModel.boardView()`가 필드별 허용 목록으로 만든 값만 포함합니다 (학생 번호·uid·검토 상태·교사 의견·전체 DB 객체 없음).
- 칠판은 `sid`(수업)·`gen`(수업 세대, 증가만 허용)·`seq`(수업 내 순서)로 늦게 온 메시지를 무시하고, 15초간 메시지가 없으면 QR·공유 답변을 지우고 “다시 연결하는 중”을 표시합니다. 교사 창은 Worker 타이머로 2초마다 상태를 다시 보냅니다(탭이 숨겨져도 유지).
- 칠판 → 교사: `hello`(연결·새로고침 시 현재 상태 요청), `ack`. 칠판에는 교사 조작 기능이 없습니다.

## 배경음악

상단 높이를 고정하기 위해 미리듣기는 [소리 테스트] 버튼 안에 `미리듣기 · 5초`로 표시하고, 차단·오류 안내만 버튼 아래에 띄웁니다.

음악은 교사 창의 `music-controller.js` 하나(오디오 객체 1개)만 재생합니다. 칠판 창에는 재생 코드가 없습니다. 콘솔은 기존 버튼 영역을 상단에 옮겨 쓰고(`EthicityMusic.dock`), 나가면 원래 헤더로 돌려놓습니다.

| 상태 (교사가 소리를 켠 경우) | 음악 |
|---|---|
| 교사 화면이 보임 | 재생 |
| 교사 화면 숨김 + 연결된 칠판이 보임 | 재생 |
| 교사 화면 숨김 + 칠판도 숨김·닫힘·6초 이상 무응답 | 일시 정지, 다시 보이면 이어서 재생 |
| 수업 종료(`ended`) · 나가기 · 로그아웃 · 교사 창 닫기 | 정지 |

- 칠판은 `hello` 메시지에 `visible`을 담아 보냅니다. 새로고침 중에는 숨김으로 알리지 않습니다.
- 교사가 끈 설정(`ethicity.diversity.teacher.audio.enabled=false`)은 어떤 상태 변화에도 다시 켜지지 않습니다.
- 새로고침으로 수업을 복구하면 저장 설정대로 재생을 시도하고, 브라우저가 막으면 [소리 테스트] 안내를 표시합니다.
- 새 동작은 다양성 게임의 교사 역할에만 적용됩니다. `student-retention.html`은 바꾸지 않아 이전 캐시 키(`be8b297f7d70b083`)를 그대로 가리킵니다. 학생 동작은 같습니다.
- **제한:** 교사 탭을 여러 개 열면 탭마다 재생됩니다. 필요하면 Web Locks로 한 탭만 재생하게 할 수 있습니다(미구현).

## DB 연결 상태

상단의 `연결됨 / 연결 끊김`은 엔진의 `.info/connected` 리스너(`ClassroomLobby.connection`)를 따릅니다. 데이터 갱신(`render`)에 의존하지 않으므로 끊기면 바로 바뀝니다. 끊긴 동안과, 재연결 후 새 데이터가 오기 전까지는 헤더 아래에 “마지막으로 받은 정보” 안내를 띄웁니다. 칠판 창 연결 표시는 별개입니다.

## 검증

```sh
node --test tests/diversity-*.cjs     # jsdom 필요 (NODE_PATH 지정)
```

Windows에서 `core.autocrlf=true`로 클론하면 캐시 키(해시) 테스트가 실패합니다. 작업 저장소에서 `git config core.autocrlf false` 후 체크아웃하세요.
