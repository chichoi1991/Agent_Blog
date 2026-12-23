---
name: catblog-sync
description: The Custom Engine(microsoft/mcscatblog) 공개 블로그의 신규 글을 한글·영문 두 벌로 Agent_Blog 의 catblog 챕터(_chapters/catblog*.md + _chapters_en/catblog*.md)로 게시한다. USE WHEN "CAT 블로그 업데이트", CAT 블로그 신규 글 번역·게시, incoming 스테이징 글을 번역, catblog 메뉴에 글 추가가 필요할 때. 키워드 catblog, CAT 블로그, mcscatblog, The Custom Engine, 번역 게시, incoming, state.json, 원문 출처, 영문판, i18n.
---

# catblog-sync — CAT 블로그 신규 글 한/영 게시 스킬

공개 블로그 **The Custom Engine**(microsoft/mcscatblog)의 신규 글을 **한국어판과 영문판 두 벌**로
게시한다.

* 한국어판: `Agent_Blog/_chapters/catblog-<slug>.md` → 사이드바 **"CAT 블로그 업데이트"**
* 영문판: `Agent_Blog/_chapters_en/catblog-<slug>.md` → `/en/` 사이드바 **"CAT Blog Updates"**
  (기존 글의 `catblogNN-<slug>.md` 파일명도 그대로 유효하다. 신규 글은 번호를 붙이지 않는다.)

둘 다 `category: catblog` 이고 **파일명이 반드시 같아야 한다**(언어 토글이 파일명으로 짝을 찾는다).

> **원문이 영어라는 점이 핵심이다.** 영문판은 한국어판을 다시 영어로 되옮기지 말고,
> **원문(EN)을 블로그 구조에 맞게 정리해서** 만든다. 저자의 원래 표현이 그대로 살아난다.


> **역할 분담**: 감지·스테이징·이미지 다운로드는 자동(`fetch.mjs` + `catblog-sync.yml`).
> 번역은 두 방식으로 수행할 수 있다:
> - **A 방식(완전 자동, 현재 기본)**: 워크플로가 신규 글을 master 에 스테이징한 뒤
>   `assign-copilot.mjs` 로 **글 1건당 이슈 1개**를 만들어 **Copilot coding agent(copilot-swe-agent)**
>   에게 할당 → Copilot 이 번역 PR(ko·en 2파일만)을 생성 → `catblog-publish.yml` 이 검증을 통과한 PR 을
>   사람 없이 병합한다(통과하지 못하면 `@copilot` 수정 요청 → 재시도 → 실패 알림).
> - **B 방식(반자동)**: 사람이 VS Code 에서 이 스킬을 호출해 incoming 글을 직접 번역.
>   A 가 실패하거나 수동 보정이 필요할 때 사용.

## 언제 쓰나
- "catblog-sync 로 신규 글 번역해줘"
- "CAT 블로그 최신 글 한글로 올려줘"
- 번역 이슈(본문에 `catblog-sync:slug=` 마커)를 Copilot 이 처리할 때

## 구성 (산출물 위치)
- 감지·스테이징·이미지 다운로드: `tools/catblog-sync/fetch.mjs` (Node 18+, 의존성 없음)
- Copilot 위임(A): `tools/catblog-sync/assign-copilot.mjs` — 번역 이슈 생성 + Copilot 할당
- 상태(진실원천): `tools/catblog-sync/state.json` — 이미 게시한 slug 목록
- 스테이징: `tools/catblog-sync/incoming/<slug>.md`(원문 EN) + `incoming/_manifest.json`(메타·이미지)
- 감지·위임 워크플로: `.github/workflows/catblog-sync.yml` (cron 감지 → main 커밋 → Copilot 이슈)
- 게시물(KO): `_chapters/catblog-<slug>.md` (`category: catblog`)
- 게시물(EN): `_chapters_en/catblog-<slug>.md` (`category: catblog`, `lang: en`, 파일명 동일)
- 검증·자동 병합: `tools/catblog-sync/validate.mjs`(게시 전 검증 — `lib/frontmatter.mjs`·`lib/html.mjs`·`lib/bodyscan.mjs`·`lib/policy.mjs`·`lib/assets.mjs`) · `check-render.mjs`(빌드 산출 HTML 불변식) · `autofix.mjs`(교정 제안·힌트 전용) · `publish.mjs`(select/finish) · `reconcile.mjs`, 워크플로 `catblog-publish.yml`·`catblog-reconcile.yml`·`catblog-revert.yml`
- 원문 이미지: `assets/catblog/<slug>/` (한/영 공용 — 영문판도 같은 경로를 참조한다)

## 전체 흐름

```
mcscatblog feed.xml ──cron──▶ fetch.mjs (신규 감지) ──▶ incoming/<slug>.md (EN) → master 스테이징
                                                              │  글 1건 = 이슈 1개(Copilot 할당)
                                                              │  ← 이 스킬(Copilot 이 한/영 두 벌 생성)
                                                              ▼
                          _chapters/catblog-<slug>.md (KO)
                          _chapters_en/catblog-<slug>.md (EN)      ← PR 에는 이 2파일만
                                                              │  validate.mjs + Jekyll 빌드 통과 → 봇이 병합(사람 없음)
                                                              ▼
                                          Deploy Jekyll site to Pages → 블로그 반영
                          (병합 후 master 의 reconcile 이 state.json 갱신·incoming 제거)
```

## 워크플로 (스킬 실행 순서)

### 1) 신규 글 확인 / 스테이징
```pwsh
cd "c:/Users/chiwonchoi/OneDrive - Microsoft/Develop/chichoi1991/Agent_Blog"
node tools/catblog-sync/fetch.mjs --check     # 신규 목록만(드라이런)
node tools/catblog-sync/fetch.mjs             # incoming/ 에 원문 스테이징
```
- 자동 흐름에서는 이미 master 에 `incoming/<slug>.md` 가 스테이징돼 있다 → 바로 2)로.

### 2) 게시물 생성 (Copilot 이 각 incoming 글을 한/영 두 벌로 처리)
`incoming/_manifest.json` 의 각 item 에 대해:
1. `incoming/<slug>.md` 원문을 읽는다(원문 frontmatter 에 title·date·author·categories 있음).
2. **order**: 원문 발행일(`source_published`)을 숫자 8자리로 쓴다(예: 2026-12-16 → `order: 20261216`).
   기존 최댓값+1 로 계산하지 않는다 — PR 이 동시에 여러 개 열려도 충돌·중복이 생기지 않게 하기 위함.
3. `_chapters/catblog-<slug>.md` 생성(한국어, **파일명에 번호를 붙이지 않는다**) — 아래 **출력 규칙** 준수.
4. `_chapters_en/catblog-<slug>.md` 생성(영어, **파일명 동일**) — 아래 **영문판 규칙** 준수.
5. **이 두 파일 외에는 아무것도 추가·수정·삭제하지 않는다.** `incoming/**`, `state.json`, `_manifest.json`, `.github/**`,
   다른 챕터는 건드리지 않는다. 게시 후 정리(state 갱신·incoming 삭제)는 master 의 `reconcile` 이 수행한다.
6. `node tools/catblog-sync/validate.mjs --slug <slug>` 와 `node tools/i18n/check-parity.mjs` 가 통과하는지 확인한다.
   (자동 게시 봇이 같은 검증을 돌려 통과하면 사람 없이 병합한다. 통과하지 못하면 PR 에 오류 목록이 댓글로 달린다.)

> **한 벌만 만들고 끝내지 않는다.** 영문판이 빠지면 `/en/` 사이드바에 글이 나타나지 않고
> 한국어판의 언어 토글이 영문 홈으로 폴백된다. `i18n-parity` 체크가 이를 잡아낸다.

### 3) 빌드 검증 (필수)
```pwsh
node tools/i18n/check-parity.mjs        # 한/영 짝 누락 확인
bundle exec jekyll build
```
- `_chapters/catblog*.md` 와 `_chapters_en/catblog*.md` 가 **같은 파일명으로 둘 다** 생성됐는지 확인.
- 리터럴 `**`/`##` 누출 0 확인.
- ⚠️ 서버를 끈 뒤 `_site` 삭제 후 빌드(파일 잠금 → 스타일 깨짐 방지).

### 4) 반영
- 로컬 작업이면 커밋·푸시 → `Deploy Jekyll site to Pages` 자동 배포.
- Copilot PR 브랜치면 같은 브랜치에 push(허용된 2개 파일만) → 자동 검증을 통과하면 봇이 병합한다.

## 출력 규칙 — 한국어판 (_chapters/catblog-<slug>.md)

### frontmatter (원문 출처·원저자 필수)
```yaml
---
layout: "chapter"
date: <source_published, YYYY-MM-DD>
title: "<한글 번역 제목>"
short_title: "<사이드바용 짧은 제목>"
description: "<한글 요약 1문장>"
order: <source_published 를 숫자 8자리로, 예: 20261216>
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/<slug>/"
source_author: "<원저자 — 원문 author 그대로>"
source_published: "<YYYY-MM-DD>"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/<slug>/"
source_sha: "<manifest 의 source_sha — 이슈에 적힌 값 그대로>"
---
```
- `date` 는 **필수**(홈·목록 정렬이 이 값에 기댄다). `source_published` 와 같아야 한다.
- `order` 는 **따옴표 없는 정수**(문자열이면 Liquid `sort` 가 10<2 로 깨짐). 8자리(YYYYMMDD)면 사이드바가 번호를 붙이지 않고 발행일 순으로 정렬한다.
- `source_url`·`source_author`·`source_published` 는 `_manifest.json`/원문 frontmatter 값 사용.
- **쓸 수 있는 키는 위 목록(+ 영문판 `lang`, 선택 `image`)뿐이다.** `permalink`·`redirect_from` 등 다른 키는 사이트 URL·동작을 바꾸므로 금지(자동 검증이 거부).
- **값은 한 줄 `key: "값"`** 형식만 쓴다(큰따옴표 문자열, 이스케이프는 `\"` 와 `\\` 만). `date`(YYYY-MM-DD)·`order`(정수)·`lang`(en/ko)만 따옴표 없이 쓴다. 들여쓴 줄·`>`/`|` 블록·여러 줄 따옴표·작은따옴표·앵커/태그·중복 키는 거부된다.
- **값에 `<`·`>`·`{{`·`{%` 를 넣지 않는다.** 템플릿이 `title`·`short_title`·`description`·`source_author` 를 이스케이프 없이 출력하고 `short_title` 은 모든 페이지의 사이드바에 나가므로, 글 1편의 값이 사이트 전체의 스크립트 실행 경로가 될 수 있다. `source_author` 는 문자·숫자·공백·`. _ ' ’ , & -` 만 쓴다.
- **`image:` 는 쓰지 않거나 한 줄 문자열로만 쓴다** — `image: "/assets/catblog/<slug>/<파일>"`. 원문 형식(`image:` 아래 `path:`·`alt:` 중첩 매핑)을
  그대로 옮기면 카드 썸네일 src 가 Ruby Hash 문자열로 렌더돼 깨지고 Pages 배포의 이미지 검사가 실패한다.
- 값은 항상 큰따옴표로 감싼다(`: ` 나 ` #` 가 있으면 YAML 이 깨져 Jekyll 빌드가 실패한다).

### 본문 최상단 — 원문 안내 콜아웃 (필수)
frontmatter 바로 다음, 본문 맨 위에 삽입:
```markdown
<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/)
(Microsoft Copilot Studio CAT)의 <원저자>(@<author>) 원문
[<원문 제목>](<source_url>)(<YYYY-MM-DD>)을 한글로 옮긴 것입니다. 원문 표현이 우선합니다.
</div>
```

### 본문 번역 규칙
- 원문의 `## 제목` 섹션 구조·표·코드블록·순서를 유지한 채 **자연스러운 한국어**로 번역.
- 원문 frontmatter(`layout: post` 등)와 Jekyll 전용 태그는 **본문에서 제거**한다:
  - `{: .shadow }`, `{: .prompt-warning }`, `{: .text-center }` 등 Chirpy kramdown IAL → 제거.
  - **이미지**: `fetch.mjs` 가 원문 이미지를 `assets/catblog/<slug>/<file>` 로 이미 내려받아
    `_manifest.json` 의 `images[]`(`{ src, local }`)에 기록해 둔다. 각 이미지는 기존 컨벤션대로
    `<figure class="screenshot">` 로 삽입하고 캡션(`_..._`)은 `<figcaption>` 으로 한글 번역:
    ```html
    <figure class="screenshot">
      <img src="{{ '/assets/catblog/<slug>/<file>.png' | relative_url }}" alt="<한글 alt>" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
      <figcaption><한글 캡션></figcaption>
    </figure>
    ```
    캡션에는 `markdown="1"` 을 붙이지 않고 글자만 쓴다(강조는 `<strong>`). `<figcaption markdown="1">캡션</figcaption>` 처럼 같은 줄에서 닫으면 kramdown 이 끝 태그를 글자로 남겨
    뒤의 본문이 캡션 안으로 말려 든다(게시본 catblog22 의 figcaption 28곳이 이렇게 깨져 있다 — 별도 정리 대상).
    `_manifest.json` 에 해당 이미지가 없으면(다운로드 실패) `> 🖼️ (원문 이미지: <원문 링크>)` 로 대체.
  - `{% post_url YYYY-MM-DD-slug %}` 링크 → 해당 원문 절대 URL(`https://microsoft.github.io/mcscatblog/posts/<slug>/`)로 치환.
  - **영상(`<video>`·`<source>`)은 쓰지 않는다** — 일반 https 링크 `[영상 보기](https://…mp4)` 로 쓴다(영상 요소는 금지, `<source>` 가 있으면
    Pages 배포의 이미지 검사(`tools/check-images.mjs`)가 이미지로 검사해 배포도 실패한다).
- `mermaid` 코드블록: 그대로 두면 렌더 안 됨 → **ASCII 다이어그램으로 재작도**하거나
  핵심을 한글 설명 + 표로 대체(newcs-sync 규칙과 동일).
- 고유명사(Copilot Studio, Skill, MCP, orchestrator 등)는 원어 유지하되 첫 등장 시 병기 가능.
- 코드·명령·경로·JSON 키는 번역하지 않는다.

## 출력 규칙 — 영문판 (_chapters_en/catblog-<slug>.md)

**파일명은 한국어판과 완전히 동일해야 한다.** 언어 토글이 파일명(slug)으로 짝을 찾기 때문이다.

영문판은 한국어판을 되옮기지 않는다. **`incoming/<slug>.md` 원문(EN)을 직접 정리**해서 만든다.
구조·이미지·순서는 한국어판과 1:1로 맞추되, 문장은 원저자의 영어 표현을 그대로 살린다.

### frontmatter
```yaml
---
layout: "chapter"
lang: en
date: <한국어판과 동일>
title: "<원문 제목 그대로 또는 자연스러운 영문 제목>"
short_title: "<사이드바용 짧은 영문 제목>"
description: "<영문 요약 1문장>"
order: <한국어판과 동일한 숫자(YYYYMMDD)>
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/<slug>/"
source_author: "<원저자 — 원문 author 그대로>"
source_published: "<YYYY-MM-DD>"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/<slug>/"
source_sha: "<한국어판과 동일>"
---
```
- **`lang: en` 필수.** 없으면 영문 레이아웃·사이드바가 적용되지 않는다.
- `order`·`category`·`source_*`·`canonical_url` 은 한국어판과 **동일한 값**이어야 한다.
  (order 가 어긋나면 한/영 사이드바 정렬이 달라진다.)

### 본문 최상단 — 원문 안내 콜아웃 (필수)
```markdown
<div class="info-box note" markdown="1">
**Translated article** — This article is based on [<원문 제목>](<source_url>) by <원저자>
on [The Custom Engine](https://microsoft.github.io/mcscatblog/) (<YYYY-MM-DD>).
The original wording takes precedence.
</div>
```

### 본문 규칙
- 한국어판과 **동일한 섹션 구조·표·코드블록·이미지 순서**를 유지한다.
- 이미지는 한국어판과 **같은 `assets/catblog/<slug>/` 경로**를 참조한다. 영문 이미지를 따로 두지 않는다.
  `alt` 와 `<figcaption>` 만 영문으로 작성한다.
- 사이트 내부 링크는 **`/en` 접두사**를 붙인다: `/chapters/<slug>/` → `/en/chapters/<slug>/`.
  슬러그 자체는 절대 바꾸지 않는다.
- Chirpy IAL(`{: .shadow }` 등) 제거, `{% post_url %}` → 절대 URL 치환, mermaid → ASCII/표 대체는
  한국어판과 동일하게 적용한다.

## state.json / incoming 규칙 (자동 게시 모드)
- **번역 PR 은 `state.json`·`incoming/**`·`_manifest.json` 을 절대 수정하지 않는다.** 이 파일들의 쓰기 주체는 master 의
  `fetch.mjs`(스테이징)와 `reconcile.mjs`(게시 확인 후 정리) 뿐이다. 그래야 PR 이 며칠 쌓여도 서로 충돌하지 않는다.
- 게시(ko/en 짝이 master 에 존재)가 확인되면 `reconcile.mjs` 가 `processed` 에 slug 추가, manifest 항목 제거, `incoming/<slug>.md` 삭제를 한다.
- 재번역이 필요하면: `gh workflow run catblog-sync.yml -f force_slug=<slug>` (또는 `node tools/catblog-sync/fetch.mjs --force <slug>`).
- 게시 취소: `gh workflow run catblog-revert.yml -f slug=<slug> -f reason="..."`.

## 자동 게시 운영 (저장소 변수)

| 변수 | 값 | 동작 |
|---|---|---|
| `CATBLOG_SYNC` | 미설정·그 외 | 감지·계획만(드라이런) — 스테이징 커밋·이슈 생성 없음 |
| | `on` | 신규 글 스테이징 + 글 1건당 이슈 생성·Copilot 할당 |
| | `off` | 완전 중지(수동 `dry_run=true` 점검만 허용) |
| `CATBLOG_AUTOPUBLISH` | 미설정 | 스케줄·이벤트 실행은 건너뜀(자동으로 아무것도 돌지 않음). 수동 실행의 `dry_run=true` 만 판정 전용으로 동작 |
| | `dry`(on·off·canary 가 아닌 값) | 판정만 — 병합·닫기·댓글 같은 쓰기는 코드로 차단(검증 결과는 `would-merge`/`would-reject` 로 표시) |
| | `canary:<PR번호>` | 그 PR 만 실병합, 나머지는 판정만 |
| | `on` | 적격 PR 전부 실병합 |
| | `off` | 완전 중지(스케줄·이벤트 실행은 잡이 건너뜀) |

- **전체 가동은 변수를 지우는 것이 아니라 `on` 으로 설정**하는 것이다(미설정은 자동 실행 없음, `dry` 는 판정만이다). 수동 실행의 `dry_run` 기본값은 `true` 이다.
- 롤아웃 순서: ① 이 PR 병합(`CATBLOG_AUTOPUBLISH` 가 미설정이면 `catblog-publish` 의 스케줄·이벤트 실행은 건너뛰고 `catblog-sync` 는 비활성이라 아무것도 자동으로 돌지 않는다) → ② `catblog-publish` 를 `build_selftest=true` 로 수동 실행(PR 없이 master 로 운영 배포 잡과 같은 빌드·이미지 검사를 리허설) → ③ 섀도: `CATBLOG_AUTOPUBLISH=dry` 로 설정(판정만, 쓰기 차단) → ④ `catblog-sync` 활성화 + `CATBLOG_SYNC=on`(처음에는 `CATBLOG_MAX_NEW=1`)으로 첫 글 1건을 위임하고, 열린 PR 의 판정(`would-merge`)과 실패 사유를 확인 → ⑤ 그 PR 번호로 `CATBLOG_AUTOPUBLISH=canary:<PR번호>` 설정 → 실병합·배포·reconcile 확인(운영 URL 은 `https://chichoi1991.github.io/Agent_Blog/chapters/catblog-<slug>/`, 영문은 `/Agent_Blog/en/chapters/catblog-<slug>/`) → ⑥ 문제 없으면 `on`.
- 중지: `gh variable set CATBLOG_AUTOPUBLISH --body off` 후 진행 중인 실행을 취소한다 — `gh run list --workflow catblog-publish.yml --status in_progress --json databaseId --jq '.[].databaseId'` 로 번호를 얻어 각각 `gh run cancel <번호>`. 글 단위 보류는 PR 또는 이슈에 `hold` 라벨, 게시된 글 내리기는 `catblog-revert.yml`.
- 라벨 `catblog-sync`·`automated`·`catblog-status`·`catblog-failed`·`hold` 는 **봇이 없을 때만 만든다**(멱등). `catblog-publish` 의 `select` 는 `CATBLOG_AUTOPUBLISH` 가 `dry`·`canary:N`·`on` 일 때, `catblog-sync` 는 `CATBLOG_SYNC=on` 일 때 만든다 —
  판정만 하는(dry) 상태에서도 허용되는 유일한 쓰기다. PAT 에 라벨 쓰기 권한이 없으면 경고만 남기므로 그때는 `gh label create <이름>` 으로 직접 만든다. 미설정·`off`·수동 `dry_run`·PAT 없음에서는 만들지 않는다.
- 선택 변수: `CATBLOG_MAX_PER_DAY`(24시간 Copilot 세션 예산, 기본 6)·`CATBLOG_MAX_FIX_ROUNDS`(수정 요청 횟수, 기본 2)·`CATBLOG_MAX_ATTEMPTS`(글당 시도, 기본 3)·`CATBLOG_MAX_NEW`·`CATBLOG_MAX_IN_FLIGHT`·`CATBLOG_MAX_STAGE`(실행당 스테이징 상한, 기본 5)·`CATBLOG_AGENT_MODEL`·`CATBLOG_REVIEW_WINDOW_HOURS`·`CATBLOG_SKIP_BUILD`(판정만 하는 실행에서만 유효).
- 동시성: `catblog-sync`·`catblog-publish`·`catblog-reconcile` 은 같은 그룹 `catblog-state` 에 `queue: max` 를 둔다(기본은 대기 1건만 남기고 새 대기가 이전 대기를 취소하므로 서로의 대기를 지우지 않게 100건까지 줄 세움).
  `catblog-revert` 는 별도 그룹(`catblog-revert`)이라 진행 중인 게시 실행에 밀려 취소되지 않는다. 모든 체크아웃은 `ref: default_branch` 로 대기열에서 오래 기다린 실행이 오래된 sha 로 돌지 않게 한다.
  `actionlint` 1.7.12 는 `concurrency.queue`(2026-05 GA)를 아직 몰라 `actionlint -ignore 'unexpected key "queue" for "concurrency" section'` 으로 돌린다.
- 신뢰 모델(공개 저장소): 마커(`<!-- catblog-fix-round -->`·`catblog-merge-failure`·`catblog-validation`·`catblog-sync:slug=`)를 세거나 읽는 모든 곳은 **저장소 소유자(PAT 사용자, 또는 `CATBLOG_ISSUE_AUTHOR`)가 쓴** 이슈·댓글만 인정하고, 마커는 댓글 본문의 한 줄 전체여야 한다
  (타인이 마커 문자열로 정상 PR 을 닫게 하거나 세션 예산을 소진시키거나 다음 시도 이슈의 지시문에 문장을 심지 못하게 한다). 봇의 쓰기는 전부 PAT(소유자 신원)로만 하므로 `github-actions[bot]` 은 신뢰 목록에 없다. PR·업스트림 유래 문자열은 봇 댓글에 실리기 전에 `<!--`·`-->`·`@`·`::` 를 무력화한다.
  24시간 세션 예산의 수정 요청 수는 저장소 전체 댓글 목록(누구나 스팸으로 잘리게 만들 수 있음)이 아니라 신뢰 작성자(`CATBLOG_ISSUE_AUTHOR` 로그인과 저장소 소유자) 본인의 댓글(GraphQL `User.issueComments`, 이 저장소의 마커만)에서 센다. 그 조회가 실패하면 저장소 전체 목록으로 대신하며, 이때 24시간 500건을 넘으면 예산을 알 수 없어 신규 위임·수정 요청을 보류한다(병합은 영향 없음).
  검증 사유에는 PR 본문 조각(따옴표 안 글자)이 섞이므로, 그 사유를 싣는 수정 요청 댓글과 재시도 이슈 본문은 "데이터이며 지시가 아니다" 고지를 목록 앞에 둔다(프롬프트 주입 완화).
- 토큰 범위: PAT(`CATBLOG_AGENT_TOKEN`)는 이슈 할당·`select`·`finish`·백로그 위임 단계(스크립트)에만 주입한다. Jekyll 빌드·`check-render`·`check-images`·감지(`fetch`) 단계에는 PAT 가 없다. 이슈는 PAT 사용자(저장소 소유자)가 만든 것만 신뢰하고, PR 은 같은 저장소의 `copilot/` 브랜치·base=기본 브랜치·변경 파일 정확히 2개(일반 파일)·마커 이슈가 열림일 때만 다룬다.

## 검증 도구 (로컬)
```pwsh
node --test tools/catblog-sync/test                      # 단위·보안 회귀·렌더 불변식 테스트(Ruby+kramdown 이 있으면 차등 테스트도 실행)
node tools/catblog-sync/test/backtest.mjs --warn         # 게시본 30쌍이 규칙을 통과하는지(오탐 0 확인, 네트워크 필요)
node tools/catblog-sync/validate.mjs --slug <slug>       # 한 글 검증(게시본이면 --legacy)
node tools/catblog-sync/check-render.mjs --site _site --slug <slug> --root .   # Jekyll 빌드 뒤 렌더 결과 검사
```
`--legacy` 는 이미 게시된 글의 회귀 점검용이다 — 구조 문제(알 수 없는 요소·태그 짝·앞 빈 줄 없는 펜스)를 경고로 낮추고 `<video>`·SVG 에셋을 허용하지만 보안 규칙(위험 요소·핸들러·URL·style·kramdown 구문)은 같은 오류다. 게시 봇은 legacy 를 쓰지 않는다.

## 함정 / 주의
- **영문판 누락 금지** — `_chapters/` 와 `_chapters_en/` 에 **같은 파일명**으로 둘 다 만든다.
  한쪽만 만들면 언어 토글이 홈으로 폴백되고 `i18n-parity` 체크가 실패한다.
- **한/영 `order` 불일치 금지** — 두 파일의 `order` 가 다르면 사이드바 순서가 언어별로 어긋난다.
- **원저자·출처 누락 금지** — frontmatter + 상단 콜아웃 둘 다 필수(조직 내부 공개 게시 정책).
- **order**: 신규 글은 `YYYYMMDD`(발행일)로 쓴다. 기존 글(1~30)의 순번 `order` 는 그대로 둔다(레거시 파일명 `catblogNN-` 도 유효).
- **원문의 `<style>`·`<script>` 블록은 가져오지 않는다.** 코드/예시에 `{{`·`{%` 가 있으면 `{% raw %}…{% endraw %}` 로 감싼다(Jekyll 빌드 보호).
- **`<tenant-id>` 같은 꺾쇠 플레이스홀더는 코드 스팬(`` `<tenant-id>` ``)이나 코드펜스 안에만 쓴다.** 밖에 쓰면 HTML 태그로 해석돼 글이 깨지고 검증이 거부한다.
- **코드펜스 앞에는 빈 줄**을 둔다. 정보 문자열은 언어 이름 한 단어(`json`·`bash` …)만 쓴다. div 같은 HTML 블록 안에서 마크다운·펜스를 쓰려면 그 요소에 `markdown="1"` 을 주고 **시작 태그와 끝 태그를 각자 한 줄에** 쓴다
  (`<div markdown="1">내용</div>` 처럼 같은 줄에서 닫으면 kramdown 이 끝 태그를 짝으로 읽지 않는다). 코드펜스는 인용문(`>`)·목록 표식과 같은 줄에서 시작하지 않고, 링크 URL 은 한 줄 안에서 닫는다.
- **class·id**: `class` 는 `screenshot`·`info-box`·`note`·`tip`·`warning`·`language-*`(+ 게시본의 무해한 유틸리티 이름 `mb-0`·`mb-3`·`mb-4`·`mt-0`·`border`·`rounded-3`·`list-unstyled`·`gap-3`)만 쓴다. 사이트 UI 클래스는 화면 전체를 덮는 링크(클릭재킹)를 만들 수 있어 소스 검증과
  렌더 결과 검사 양쪽에서 거부한다. `id` 는 제목(h1~h6)에만, 레이아웃 예약 이름(`toc`·`toc-widget`·`overlay`·`sidebar`·`blog-search`·`search-results` 등)은 금지.
- **자동 검증이 거부하는 것**: 허용 파일 2개 외의 변경(심볼릭 링크·서브모듈 포함), front matter 규칙 위반(누락·허용되지 않은 키·중첩 값·블록 스칼라·`<>`·Liquid), 출처 콜아웃·원저자 누락, 코드펜스 불균형·앞 빈 줄 없음, 허용 목록 밖의 HTML 요소·속성(이벤트 핸들러·`style` 의 위험 속성·`<video>`·`<source>`·`<iframe>`·`<script>`·`<style>`·`<svg>` 등), 위험한 URL 스킴, 외부 이미지, kramdown 전용 구문(`{:`·`{::`·`{#`)·`$$`·HTML 주석, 허용되지 않은 Liquid(공백 제어 `{%-`·짝 없는 `endraw` 포함), 허용 목록 밖의 class·id, 인용문·목록 표식 줄에서 시작하는 코드펜스, 여러 줄에 걸친 링크 목적지, markdown="1" 블록 요소의 같은 줄 닫기, 한 줄 20000자·링크 목적지 2048자 초과, 이미지 누락, 한/영 구조 불일치, Jekyll 빌드·렌더 결과 불변식(허용 요소·class·id 목록·위조 nav·외부 이미지)·이미지 검사 실패.
  봇은 **PR 브랜치에 아무것도 쓰지 않는다**(autofix 는 수정 요청 댓글에 넣을 교정 안내와 로컬 제안용). 처음부터 규칙대로 쓰는 것이 원칙이다.
- **slug 파일명**: `_posts` 날짜-slug 규칙. raw 404 나면 published 날짜와 `_posts` 파일명이
  다른 경우 → `fetch.mjs` 의 날짜(`published`)를 실제 `_posts` 날짜로 맞춰 재시도.
- **빌드 스타일 깨짐**: 서버 끄고 → `_site` 삭제 → 빌드 순서 엄수.
- **CRLF/BOM**: 원문이 CRLF 여도 무방하나, 생성 파일은 LF 로 저장 권장.
