# chichoi Tech Blog

- 한국어: https://chichoi1991.github.io/
- English: https://chichoi1991.github.io/en/

GitHub Pages 사용자 사이트 `chichoi1991/chichoi1991.github.io`의 `master`에서 배포한다.
`baseurl`은 빈 문자열이다. 내부 링크와 이미지에는 `relative_url`, 피드와 공유 URL에는 `absolute_url`을 사용한다.
이전 `/Agent_Blog/`에는 검색 제외한 이동 페이지 하나만 둔다. 이전 개별 주소는 공통 `404.html`에서
같은 출처의 대응 경로로 이동한다. 최초 응답은 HTTP 404이며 JavaScript가 없으면 홈·검색 링크를 제공한다.
기존 저장소 이름은 GitHub 리디렉션을 유지하기 위해 재사용하지 않는다.

## 한/영 이중 언어 구조

이 사이트는 한국어를 기본으로 하고, 영문판을 `/en/` 아래에 병행 게시한다.
헤더 우측의 **KO / EN** 토글이 같은 글의 반대 언어 페이지로 이동한다.

| | 한국어 | English |
|---|---|---|
| 홈 | `/` | `/en/` |
| 전체 글·워크샵·칼럼 | `/posts/`, `/workshops/`, `/column/` | `/en/posts/`, `/en/workshops/`, `/en/column/` |
| 챕터 소스 | `_chapters/<slug>.md` | `_chapters_en/<slug>.md` |
| 챕터 URL | `/chapters/<slug>/` | `/en/chapters/<slug>/` |
| 목록 페이지 | `updates.html`, `catblog.html`, `m365.html`, `scout.html`, `resources.html` | 같은 이름으로 `en/` 아래 |
| 리소스 허브 | `agent-resources.html`, `agent-resources/*.html` | `en/agent-resources.html`, `en/agent-resources/*.html` |
| 검색 인덱스 | `search.json` | `en/search.json` |

### 지켜야 할 규약

1. **언어별 `content_id`는 고유해야 한다.** 기본값은 파일명에서 확장자를 뺀 slug.
   파일명이 다른 한영 챕터에는 같은 `content_id`를 지정한다. 일반 페이지의 기본값은 파일명이다.
   실제 URL은 Jekyll에서 조회한다. 번역이 없으면 이동하지 않고 원문에서 안내한다.
2. **영문 챕터에는 `lang: en` 이 있어야 한다.** 없으면 영문 레이아웃·사이드바가 적용되지 않는다.
3. **`order` · `category` · `parent` · `is_parent` 는 한/영이 같은 값이어야 한다.**
   다르면 사이드바 계층과 정렬이 언어별로 어긋난다.
4. 새 직접 작성 글의 내부 챕터 링크는 `[제목]({% include content-url.html key="foo" %})`로 표시한다.
   기존 자동 게시 도구의 URL 규칙과 파일명은 그대로 유지한다.
5. **이미 영문인 이미지는 공유한다.** 실제 영문 UI를 별도로 촬영한 이미지는
   `assets/image/en/...`에 보관하고 영문 챕터에서만 참조한다. 한국어 원본 파일은
   덮어쓰지 않으며, `alt`와 `<figcaption>`도 실제 캡처 내용에 맞게 작성한다.

### 검사

```pwsh
node tools/i18n/check-parity.mjs           # 짝 누락 · 프론트매터 불일치 리포트
node tools/i18n/check-parity.mjs --strict  # 문제가 있으면 exit 1
python tools/i18n/publish.py check          # PyYAML 필요. 분류·번역 상태·본문 참조 확인
```

PR 에서는 `.github/workflows/i18n-parity.yml` 이 자동으로 돈다.
그 PR 에서 **새로 추가된** 챕터에 짝이 없으면 실패한다(기존 미번역분은 막지 않는다).

### 글 분류와 게시

`_data/navigation.yml`의 배열 순서대로 카드와 필터를 표시한다. `hidden: true`는 메뉴에서만 숨긴다.
기존 글은 `_data/classification.yml`에서 ID·시리즈·카테고리 순으로 조회하며 새 글의
`topics: [tips, architecture]`, `products: [studio, azure]`를 우선한다. 단, 출처와 공간은 다음 기준을 적용한다.

- `category: catblog`는 `catblog` 주제만 사용하되, 홈 최신 글에는 일반 글과 함께 게시일 역순으로 최대 5건을 표시한다. 제품 검색과 원문 출처는 유지한다.
- `workshop`은 일반 피드에서 제외하고 `parent`, `is_parent`, `order`로 묶는다. Academy 과정·랩은 항상 워크샵이다.
- 일반 주제에는 `category: article`, `author: chichoi`, `origin: author`를 갖춘 직접 작성 글과
  관리 근거를 확인한 `origin: managed` 매핑, 편집자가 ID별로 승인한 `editorial: true` 항목만 포함한다.
  편집 승인으로 저자를 추정하지 않는다. `column`은 직접 작성 글만 허용하고 제품은 생략 가능하다.
- 출처가 비어 있다고 직접 작성으로 간주하지 않는다. 미확정 글의 기존 원고와 분류는 유지하되
  확인 전까지 일반 주제에는 노출하지 않는다. 전체 글과 통합 검색, 제품별 탐색에서는 찾을 수 있다.

워크샵 목록은 검색어(`q`)와 제품 하나(`products`)만 유지한다. 과정 대표 글과 독립 랩의 `products`로
제품 버튼과 카드 태그를 표시한다. 검색은 과정의 개별 단계 본문까지 포함하고 단계 수와 이동은 상세에서 제공한다.
`guide` 카테고리는 별도 랜딩을 복제하지 않고 기존 0장을 시작점으로 삼아 0~8장을 한 과정으로 묶는다.

한영 `catalog.json`은 ID, 실제 URL, 분류와 제목을 제공하며 본문 검색 시에만 언어별 `search.json`을 읽는다.
같은 축의 여러 값은 OR, 서로 다른 축은 AND로 적용한다. `release_url`에는 공개 GitHub Releases 링크를 사용한다.
Word·Markdown 원고 준비와 Copilot 영문 사전 번역은 [blog-publish Skill](.github/skills/blog-publish/SKILL.md)을 따른다.

### RSS와 관련 글

`feed.xml`과 `en/feed.xml`은 홈과 같은 기준으로 최신 글 20개를 RSS 2.0으로 제공한다. CAT 번역은 포함하고
워크샵·시리즈 하위 장·미분류 글은 제외한다. 각 언어의 페이지에 자동 발견 링크와 푸터 구독 링크가 있다.
시각이 없는 게시일은 Scout처럼 `YYYY-MM-DD`로 기록해 UTC 빌드에서도 날짜가 바뀌지 않게 한다.

관련 글은 현재 언어와 같은 영역(글/워크샵)에서 과정·태그·제품·주제·제목의 특징적인 단어를 비교한다.
동점이면 최신순으로 정렬하고 현재 글과 중복 ID·URL을 빼고 최대 3개까지 표시한다. 관련 후보가 없으면 최신 글로 구분한다.

### 검색 엔진과 공유 카드

`_config.yml`의 `url`은 공개 호스트, `baseurl`은 프로젝트 경로다. `_includes/metadata.html`은 게시 언어별
실제 주소를 canonical·OG에 사용하고, `hreflang`은 실제로 짝이 있는 페이지만 연결한다. 외부 원문의
`source_url`·`canonical_url`은 출처 메타데이터로 보존한다. 공유 이미지는 `image: "/assets/…"`에 지정한
PNG/JPEG를 우선하며 없으면 `assets/share.png`(1200×630)를 사용한다. `sitemap.xml`은 JSON 검색 데이터,
자료 폴더 안내문과 `sitemap: false` 페이지를 제외한다.

### 조회수와 인기 게시물

운영 사이트에서만 `goatcounter_code`와 `goatcounter_enabled: true`로 조회수를 수집한다.
로컬·미리보기는 집계하지 않는다. 첫 통계가 반영되기 전에는 홈에 안내만 표시하고 글에는 조회수를 표시하지 않는다.

1. [GoatCounter](https://www.goatcounter.com/) 전용 사이트를 준비한다. 공개 사이트 코드만 `_config.yml`의
   `goatcounter_code: "사이트코드"`에 지정한다. 공개 도메인·개인정보 안내와 수집 설정을 확인한다.
   운영 빌드의 `https://chichoi1991.github.io/` 본문에서만 [픽셀](https://www.goatcounter.com/help/pixel)로
   `/blog/{ko|en}/{content_id}`를 보고한다. 검색어·제목·리퍼러를 보내지 않으며 DNT·GPC를 존중한다.
   서비스는 일반 HTTP 요청 메타데이터를 수신한다. 세션 단위 순방문자가 아닌 페이지뷰 기준이며,
   차단기·봇 필터링·수집 시작일에 따라 실제 열람 횟수와 다를 수 있다.
2. 통계 읽기 권한만 있는 [API 키](https://www.goatcounter.com/help/api)를 GitHub Actions **Secret**
   `GOATCOUNTER_TOKEN`으로만 등록한다. `blog-pageviews` 브랜치에 마지막 정상 집계 `pageviews.json`만 두고
   Actions 봇이 이 브랜치를 갱신할 수 있도록 한다. 브랜치가 없으면 최초 1회 초기화가 필요하다.
   계정·키를 준비하고 사용자 승인을 받은 후에만 `goatcounter_enabled: true`로 운영 사이트에 반영한다.
   글 하단의 한영 방문 통계 안내와 수집 범위를 확인한 뒤 Actions **Variable** `GOATCOUNTER_ENABLED=true`로 시간별 갱신을 켠다.
3. `Refresh article pageviews`는 매시 17분(`17 * * * *`) 또는 수동 실행 시 전용 경로의 누적 통계를 조회한다.
   2026-01-01 이후 조회를 공개 `catalog.json`에 있는 한영 ID별로 합산해 `blog-pageviews` 브랜치의
   [공개 JSON](https://raw.githubusercontent.com/chichoi1991/chichoi1991.github.io/blog-pageviews/pageviews.json)만 교체한다.
   통계 갱신은 `master`를 변경하거나 Pages 빌드를 호출하지 않는다. 실행 대기와 CDN 캐시(약 5분) 때문에 반영이 늦어질 수 있다.
   각 본문에 집계 시각(UTC)과 해당 ID의 합계를 표시한다. 집계에는 전체 순위를 보존하고, 한영 홈에서는 실습이나
   해당 언어에 없는 글을 제외한 뒤 조회수가 있는 글을 최대 5개 표시한다. 홈에는 집계 시각과 순위(1~5)·제목만
   표시하고, 누적 조회수는 글 본문에서만 공개한다.
   조회 실패·응답 누락·누적값 감소 시 이전 파일을 보존하며 보존 기간 변경이나 초기화는 별도 검토한다.
   홈과 글에서만 브라우저가 JSON을 읽는다. 읽기 실패 시 브라우저가 저장한 마지막 정상 통계를 우선하고
   저장본도 없으면 빌드에 포함된 `_data/pageviews.json`의 초기 집계로 돌아간다. 통계 조회는 방문을 추가하지 않는다.
   첫 갱신에서 같은 글의 `/blog/ko/{content_id}`, `/blog/en/{content_id}` 합계와 홈 순위·상세 집계 시각을 대조한다.
   시간별 작업 중단은 변수를 끄고, 수집 중단은 `goatcounter_enabled: false`로 다시 빌드한다.

### 이미지 경로와 공개 접근

GitHub 첨부 URL은 원본 저장소가 비공개이면 로그인하지 않은 독자에게 404를 반환할 수 있다.
게시할 수 있는 이미지는 이 저장소의 `assets/`에 보관하고, 두 언어에서
`{{ '/assets/...' | relative_url }}`로 참조한다. `/en/assets/`나 `../assets/`는 사용하지 않는다.
복구한 첨부 이미지의 원본 URL·SHA-256·크기는 `assets/image/github-attachments/manifest.json`에 기록한다.
비공개 원본에서 가져온 이미지는 개인정보·내부 정보와 공개 가능 여부를 확인한 뒤 게시한다.
실제 영문 재촬영본은 `assets/image/en/caldova/manifest.json`에 촬영 시각·크기·SHA-256을
기록한다. 픽셀 위 번역문 합성이나 미실행 결과를 실제 캡처처럼 사용하지 않는다.

```pwsh
bundle exec jekyll build
node tools/check-images.mjs --site _site           # 렌더된 모든 페이지의 로컬 이미지 경로 검사
node tools/check-images.mjs --site _site --remote  # 외부 URL의 비로그인 GET·이미지 응답도 검사
```

Pages 배포는 이미지 검사가 통과해야 진행된다. 파일명 대소문자, 누락 파일, 언어별
상대경로 오류와 접근 불가능한 외부 이미지를 검사하며, 실패한 이미지와 해당 페이지를 출력한다.
새 챕터·번역·동기화 PR에서도 같은 명령으로 검사한다.

### UI 문자열

레이아웃·인클루드의 화면 문구는 `_data/i18n.yml` 의 `ko` / `en` 사전에서 가져온다.
새 문구를 추가할 때는 반드시 양쪽에 모두 넣는다. 사이트맵은 `_includes/footer.html`에서
현재 언어의 기존 페이지를 참조하며 리소스와 글도 동일한 헤더와 푸터를 사용한다.

## 자동 동기화 파이프라인

세 개의 sync 파이프라인이 외부 소스를 감지해 챕터를 생성한다. **모두 한/영 두 벌을 만든다.**

| 파이프라인 | 소스 | 원문 언어 | 영문판 생성 방식 |
|---|---|---|---|
| `catblog-sync` | microsoft/mcscatblog | 영어 | 원문(EN)을 그대로 정리 — 되옮기지 않음 |
| `academy-sync` | microsoft/agent-academy | 영어 | 원문(EN)을 그대로 정리 — 되옮기지 않음 |
| `newcs-sync` | blog-content 허브 | 한국어 | 한국어판을 번역 (PR 본문의 체크리스트로 안내) |

각 파이프라인의 상세 규칙은 `.github/skills/<이름>/SKILL.md` 에 있다.

Academy 번역은 같은 모듈의 한영 파일에 `source_sha`를 모두 기록한다. 정리는 같은 저장소에서 `master`로
실제 병합된 번역 PR에 한정한다. `node tools/academy-sync/reconcile.mjs --pr NUMBER --merge-sha FULL_SHA --dry-run`
으로 대상만 확인한다. 기존 파일의 존재만으로 처리하지 않으며, 번역·원문·상태가 이후 바뀐 항목은 보류한다.
정리 워크플로가 비활성인 경우에도 같은 검사를 통과한 항목만 반영하고 푸시 경합 시 재검증한다.

`catblog-sync` 는 글 1건을 이슈 1개·PR 1개(ko/en 2파일만)로 처리하고, `catblog-publish` 워크플로가 검증
(`tools/catblog-sync/validate.mjs` + 운영 배포 잡과 같은 Jekyll 빌드 + 렌더 결과 검사 + 이미지 검사)을 통과한 PR 을 사람 없이 병합한다.
기본은 꺼짐이며 저장소 변수로 켠다: `CATBLOG_SYNC=on`(감지·이슈 위임), `CATBLOG_AUTOPUBLISH=dry`(판정만), `canary:<PR번호>`(그 PR 만 병합),
`on`(전부 병합), `off`(완전 중지). 변수가 미설정이면 `catblog-publish` 의 스케줄·이벤트 실행은 건너뛴다(전체 가동은 변수를 지우는 것이 아니라 `on`).
중지할 때는 `off` 로 바꾼 뒤 진행 중 실행을 `gh run cancel` 한다. 글 단위 보류는 PR·이슈의 `hold` 라벨, 게시 취소는 `catblog-revert.yml` 로 한다.
글 한 편이 사이트 전체의 스크립트 실행 경로가 되지 않도록 front matter·본문 HTML·에셋을 엄격하게 검사한다(상세·운영 절차는
`.github/skills/catblog-sync/SKILL.md`, 로컬 검증은 `node --test tools/catblog-sync/test`).
