# Notice Bar (`rhymix-notice-bar`)

사이트 최상단에 부드러운 파스텔 톤의 한줄 공지바를 표시하는 **Rhymix 2.x 범용 애드온**입니다.  
별도 레이아웃 의존성 없이 단독으로 동작하며, Bubbly 레이아웃과 함께 사용할 경우 포인트 컬러와 라이트/다크 모드를 자동으로 연동합니다.

## 주요 기능

- **배지 + 한줄 공지 + 링크**: `NOTICE` / `공지` / `EVENT` 등의 알약형 배지와 클릭 이동(현재 창 / 새 탭) 지원
- **커스텀 HEX 색상 & 다크모드 지원**: 원하는 HEX 색상코드(`#F26B5B` 등)를 입력하면 배경 파스텔 틴트와 버튼 글자 대비색을 자동 계산하며, 비워두면 레이아웃 색상과 라이트·다크 모드를 자동 연동
- **닫기 기억 방식 선택**:
  - 브라우저 종료 시까지 숨김 (`sessionStorage`)
  - 24시간 동안 숨김 (`localStorage`)
  - 닫기 버튼 숨김 (상시 노출)
  - 공지 문구나 링크를 수정하면 해시 키가 갱신되어 모든 방문자에게 새 공지가 자동으로 다시 표시됩니다.
- **노출 대상 선택**: 전체 방문자 / 비로그인 방문자만 / 로그인 회원만
- **안전한 렌더링**: `after_module_proc` + `Context::addBodyHeader()`를 사용해 관리자 페이지·팝업·AJAX 응답을 건드리지 않고 일반 HTML 페이지 최상단에만 주입

## 디렉터리 구조

```text
addons/notice_bar/
├── conf/
│   └── info.xml          # 애드온 메타정보 및 관리자 설정 옵션
├── css/
│   └── notice.css        # 라이트/다크 모드 및 반응형 스타일시트
├── js/
│   └── notice.js         # 닫기 상태 저장(세션/24시간) 및 레이아웃 테마 동기화
├── notice_bar.addon.php  # 애드온 본체 (after_module_proc 훅)
├── LICENSE               # GPLv2
└── README.md
```

## 라이선스

[GNU General Public License v2.0 (GPLv2)](LICENSE)
