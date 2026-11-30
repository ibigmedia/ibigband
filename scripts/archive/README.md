# 지난 일회성 스크립트 보관함

2026-11-30 리뉴얼 4단계에서 저장소 맨 위에 흩어져 있던 일회성 스크립트를 이 폴더로 옮겼습니다.
사이트 빌드·배포에는 쓰이지 않습니다. 대부분 예전 파일 경로(`src/app/music` 등)를 가리키므로 **그대로 다시 실행하지 마세요.**

| 파일 | 하던 일 |
|---|---|
| `setAdmin.js` | 회원 한 명을 관리자로 지정 (서비스 계정 키 파일 필요) |
| `check_db.js`, `check_sheet_title.js`, `check_sheets_titles.js` | Firestore 악보 데이터 확인 |
| `fix_music.js`, `modify.py`, `modify_modal.py` | 예전 음악 페이지·플레이어 코드 일괄 수정 |
| `replace_colors.js`, `update_seekers.js`, `update_seekers_v2.js` | 예전 Seekers 페이지 색·코드 일괄 수정 |
| `sandbox.js`, `test-jsmediatags.js`, `test_font.js`, `update_methods.js` | 라이브러리 시험용 |
