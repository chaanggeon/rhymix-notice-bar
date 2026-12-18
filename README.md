# Notice Bar (`rhymix-notice-bar`)

![Notice Bar Light & Dark Mode Preview](docs/preview-banner.jpg)

사이트 최상단에 부드러운 파스텔 톤의 한줄 공지바를 띄워주는 **Rhymix 2.x 범용 애드온**입니다.  
별도의 레이아웃 수정 없이 어떤 Rhymix 레이아웃에서도 단독으로 동작하며, **Bubbly 레이아웃**과 함께 사용할 경우 포인트 컬러와 라이트/다크 모드를 실시간으로 연동합니다.

---

## 주요 기능

- **모바일 자동 전광판(Marquee) 흐름**  
  모바일 등 좁은 화면에서 공지 문구가 잘릴 때 자동으로 감지해 전광판처럼 부드럽게 흘러가며 끝까지 읽을 수 있게 표시합니다. 화면에 여유가 있으면 정적으로 깔끔하게 유지되며, 마우스 호버나 터치 시 일시정지됩니다.
- **최대 5개 공지 개별 설정 & 자동 로테이션**  
  공지 1~5 슬롯마다 **배지 텍스트, 공지 내용, 클릭 이동 링크**를 각각 따로 입력할 수 있습니다. 2개 이상 입력하면 설정한 간격마다 슬라이드 또는 페이드 효과로 자동 전환되며, 이전/다음 버튼과 카운터(`1/3`)로 직접 넘길 수 있습니다. 긴 문구가 전광판으로 흐르는 중에는 끝까지 노출된 뒤 다음 공지로 넘어갑니다.
- **커스텀 HEX 색상 & 자동 파스텔 팔레트**  
  HEX 색상코드(`#F26B5B` 등)를 입력하면 배경 파스텔 그라데이션과 배지 글자 명도 대비색을 자동 계산합니다. 비워두면 사용 중인 레이아웃의 포인트 컬러를 따라갑니다.
- **라이트 / 다크 모드 자동 대응**  
  다크 모드 전환 시 눈부심 없는 반투명 파스텔 글로우 배경으로 부드럽게 전환됩니다.
- **스마트 닫기 상태 기억**  
  브라우저 세션 유지(`sessionStorage`), 24시간 숨김(`localStorage`), 또는 닫기 버튼 숨김(상시 노출) 중 선택할 수 있습니다. 등록된 공지 배지·문구·링크 중 하나라도 변경되면 식별 해시가 자동 갱신되어 모든 방문자에게 새 공지가 다시 노출됩니다.
- **노출 대상 분기 및 안전한 주입**  
  전체 방문자 / 비로그인 방문자만 / 로그인 회원만 선택 가능하며, `after_module_proc` 훅과 `Context::addBodyHeader()`를 사용해 관리자 페이지·팝업·AJAX 응답에는 영향을 주지 않습니다.

---

## 커스텀 HEX 컬러 프리뷰

![Notice Bar HEX Color Variations](docs/preview-colors.jpg)

---

## 설정 옵션

| 옵션명 | 설정 키 | 기본값 | 설명 |
| --- | --- | --- | --- |
| [공지 1] 배지 / 내용 / 링크 | `badge_text`, `notice_text`, `notice_url` | `NOTICE` / *(비어있음)* | 첫 번째 공지 (기존 v1.0 설정 키와 100% 호환) |
| [공지 2~5] 배지 / 내용 / 링크 | `badge_text_2..5`, `notice_text_2..5`, `notice_url_2..5` | *(선택)* | 추가 로테이션 공지 슬롯 (배지 생략 시 공지 1 배지 사용, 내용 비우면 미사용) |
| 링크 새 창으로 열기 | `open_new_tab` | `N` | 링크를 새 탭(`target="_blank"`)으로 열지 여부 |
| 전광판 동작 | `marquee_mode` | `auto` | `auto`(잘릴 때만 자동 흐름) / `always`(항상 흐름) / `off`(말줄임표 유지) |
| 전광판 흐름 속도 | `marquee_speed` | `normal` | `slow`(천천히) / `normal`(보통) / `fast`(빠르게) |
| 로테이션 전환 간격 | `rotation_interval` | `5` | 2개 이상 등록 시 전환 간격 (`3` / `5` / `8` / `12`초) |
| 로테이션 전환 효과 | `rotation_effect` | `slide` | `slide`(위로 슬라이드) / `fade`(부드럽게 페이드) |
| 강조 HEX 색상코드 | `accent_color` | *(선택)* | 직접 HEX 지정 시 파스텔 틴트 자동 생성 (비우면 레이아웃 색상 연동) |
| 닫기 버튼 동작 | `dismiss_mode` | `session` | `session`(세션 유지) / `day`(24시간 숨김) / `none`(닫기 버튼 숨김) |
| 노출 대상 | `display_target` | `all` | `all`(전체) / `guest`(비로그인) / `member`(로그인 회원) |

---

## 디렉터리 구조

```text
addons/notice_bar/
├── conf/
│   └── info.xml              # 애드온 메타정보 및 관리자 설정 옵션 (공지 1~5 슬롯 포함)
├── css/
│   └── notice.css            # 전광판·로테이션·라이트/다크 모드 반응형 스타일시트
├── docs/
│   ├── preview-banner.jpg    # 라이트/다크 모드 미리보기 이미지
│   └── preview-colors.jpg    # HEX 컬러 베리에이션 이미지
├── js/
│   └── notice.js             # 자동 전광판 측정, 다중 로테이션, 닫기 상태 저장, 테마 동기화
├── notice_bar.addon.php      # 애드온 본체 (after_module_proc 훅 · 공지 1~5 슬롯 렌더러)
├── LICENSE                   # GPLv2
└── README.md
```

## 라이선스

[GNU General Public License v2.0 (GPLv2)](LICENSE)
