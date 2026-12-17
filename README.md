# Notice Bar (`rhymix-notice-bar`)

![Notice Bar Light & Dark Mode Preview](docs/preview-banner.jpg)

사이트 최상단에 부드러운 파스텔 톤의 한줄 공지바를 띄워주는 **Rhymix 2.x 범용 애드온**입니다.  
별도의 레이아웃 수정 없이 어떤 Rhymix 레이아웃에서도 단독으로 동작하며, **Bubbly 레이아웃**과 함께 사용할 경우 포인트 컬러와 라이트/다크 모드를 실시간으로 연동합니다.

---

## 주요 기능

- **배지 + 한줄 공지 + 링크 이동**  
  `NOTICE`, `공지`, `EVENT`, `NEW` 등 원하는 문구의 알약형 배지와 함께 공지를 표시하며, 링크 클릭 시 현재 창 또는 새 탭으로 이동할 수 있습니다.
- **커스텀 HEX 색상 & 자동 파스텔 팔레트**  
  HEX 색상코드(`#F26B5B` 등)를 입력하면 배경 파스텔 그라데이션과 배지 글자 명도 대비색을 자동 계산합니다. 비워두면 사용 중인 레이아웃의 포인트 컬러를 따라갑니다.
- **라이트 / 다크 모드 자동 대응**  
  다크 모드 전환 시 눈부심 없는 반투명 파스텔 글로우 배경으로 부드럽게 전환됩니다.
- **스마트 닫기 상태 기억**  
  브라우저 세션 유지(`sessionStorage`), 24시간 숨김(`localStorage`), 또는 닫기 버튼 숨김(상시 노출) 중 선택할 수 있습니다. 공지 문구나 링크를 수정하면 식별 해시가 자동 갱신되어 모든 방문자에게 새 공지가 다시 노출됩니다.
- **노출 대상 분기**  
  전체 방문자 / 비로그인 방문자만 / 로그인 회원만 선택해 대상별 안내 배너로 활용할 수 있습니다.
- **안전한 페이지 주입**  
  `after_module_proc` 훅과 `Context::addBodyHeader()`를 사용해 관리자 페이지, 팝업, AJAX 및 비HTML 응답에는 영향을 주지 않습니다.

---

## 커스텀 HEX 컬러 프리뷰

![Notice Bar HEX Color Variations](docs/preview-colors.jpg)

---

## 설정 옵션

| 옵션명 | 설정 키 | 기본값 | 설명 |
| --- | --- | --- | --- |
| 공지 배지 텍스트 | `badge_text` | `NOTICE` | 공지 좌측 알약형 배지 문구 (`공지`, `EVENT`, `NEW` 등) |
| 공지 내용 | `notice_text` | *(비어있음)* | 상단 공지바에 표시할 한줄 문구 (비워두면 출력 안 함) |
| 클릭 이동 링크 | `notice_url` | *(선택)* | 공지 클릭 시 이동할 URL |
| 새 창으로 열기 | `open_new_tab` | `N` | 링크를 새 탭(`target="_blank"`)으로 열지 여부 |
| 강조 HEX 색상코드 | `accent_color` | *(선택)* | 직접 HEX 지정 시 파스텔 틴트 자동 생성 (비우면 레이아웃 색상 연동) |
| 닫기 버튼 동작 | `dismiss_mode` | `session` | `session`(세션 유지) / `day`(24시간 숨김) / `none`(닫기 버튼 숨김) |
| 노출 대상 | `display_target` | `all` | `all`(전체) / `guest`(비로그인) / `member`(로그인 회원) |

---

## 디렉터리 구조

```text
addons/notice_bar/
├── conf/
│   └── info.xml              # 애드온 메타정보 및 관리자 설정 옵션
├── css/
│   └── notice.css            # 라이트/다크 모드 및 반응형 스타일시트
├── docs/
│   ├── preview-banner.jpg    # 라이트/다크 모드 미리보기 이미지
│   └── preview-colors.jpg    # HEX 컬러 베리에이션 이미지
├── js/
│   └── notice.js             # 닫기 상태 저장(세션/24시간) 및 레이아웃 테마 동기화
├── notice_bar.addon.php      # 애드온 본체 (after_module_proc 훅)
├── LICENSE                   # GPLv2
└── README.md
```

## 라이선스

[GNU General Public License v2.0 (GPLv2)](LICENSE)
