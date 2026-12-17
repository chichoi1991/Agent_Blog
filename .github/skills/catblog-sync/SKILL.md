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
- 검증·자동 병합: `tools/catblog-sync/validate.mjs`(게시 전 검증) · `autofix.mjs` · `publish.mjs` · `reconcile.mjs`, 워크플로 `catblog-publish.yml`·`catblog-reconcile.yml`·`catblog-revert.yml`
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
- **쓸 수 있는 키는 위 목록(+ 영문판 `lang`, 선택 `image`)뿐이다.** `permalink` 등 다른 키는 사이트 URL·동작을 바꾸므로 금지(자동 검증이 거부).
- **`image:` 는 쓰지 않거나 한 줄 문자열로만 쓴다** — `image: "/assets/catblog/<slug>/<파일>"`. 원문 형식(`image:` 아래 `path:`·`alt:` 중첩 매핑)을
  그대로 옮기면 카드 썸네일 src 가 Ruby Hash 문자열로 렌더돼 깨지고 Pages 배포의 이미지 검사가 실패한다.
- 값에 `: ` 나 ` #` 가 있으면 큰따옴표로 감싼다(YAML — 아니면 Jekyll 빌드가 실패한다).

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
    `_manifest.json` 에 해당 이미지가 없으면(다운로드 실패) `> 🖼️ (원문 이미지: <원문 링크>)` 로 대체.
  - `{% post_url YYYY-MM-DD-slug %}` 링크 → 해당 원문 절대 URL(`https://microsoft.github.io/mcscatblog/posts/<slug>/`)로 치환.
  - **`<video>`**: `<source>` 자식 대신 `src` 속성을 쓴다 — `<video controls src="<.mp4 URL>" poster="…">`. `<source>` 가 있으면
    Pages 배포의 이미지 검사(`tools/check-images.mjs`)가 `<source>` 를 이미지로 검사해 배포가 실패한다.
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

## 함정 / 주의
- **영문판 누락 금지** — `_chapters/` 와 `_chapters_en/` 에 **같은 파일명**으로 둘 다 만든다.
  한쪽만 만들면 언어 토글이 홈으로 폴백되고 `i18n-parity` 체크가 실패한다.
- **한/영 `order` 불일치 금지** — 두 파일의 `order` 가 다르면 사이드바 순서가 언어별로 어긋난다.
- **원저자·출처 누락 금지** — frontmatter + 상단 콜아웃 둘 다 필수(조직 내부 공개 게시 정책).
- **order**: 신규 글은 `YYYYMMDD`(발행일)로 쓴다. 기존 글(1~30)의 순번 `order` 는 그대로 둔다(레거시 파일명 `catblogNN-` 도 유효).
- **원문의 `<style>`·`<script>` 블록은 가져오지 않는다.** 코드/예시에 `{{`·`{%` 가 있으면 `{% raw %}…{% endraw %}` 로 감싼다(Jekyll 빌드 보호).
- **자동 검증이 거부하는 것**: 허용 파일 2개 외의 변경, front matter 누락(date 포함)·허용되지 않은 키·중첩 `image:`·YAML 인용 오류, 출처 콜아웃·원저자 누락, 코드펜스 불균형, 허용되지 않은 HTML/Liquid, `<source>` 태그, 위험한 URL 스킴, 이미지 누락, 한/영 구조 불일치, Jekyll 빌드·이미지 검사 실패.
  `date` 누락·`order`·`onerror` 오타·원문 `<style>`·중첩 `image:`·`<video><source>` 는 봇이 결정적으로 보정(autofix)하지만, 처음부터 규칙대로 쓰는 것이 원칙이다.
- **slug 파일명**: `_posts` 날짜-slug 규칙. raw 404 나면 published 날짜와 `_posts` 파일명이
  다른 경우 → `fetch.mjs` 의 날짜(`published`)를 실제 `_posts` 날짜로 맞춰 재시도.
- **빌드 스타일 깨짐**: 서버 끄고 → `_site` 삭제 → 빌드 순서 엄수.
- **CRLF/BOM**: 원문이 CRLF 여도 무방하나, 생성 파일은 LF 로 저장 권장.
