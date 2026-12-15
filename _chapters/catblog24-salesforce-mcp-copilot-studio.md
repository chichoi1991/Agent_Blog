---
layout: "chapter"
title: "Salesforce 호스팅 MCP 서버를 Copilot Studio에 연결하기"
short_title: "Salesforce MCP 연결"
description: "External Client App과 수동 OAuth를 사용해 Salesforce SObject All 호스팅 MCP 서버를 Copilot Studio 에이전트에 연결하고 읽기와 통제된 업데이트를 검증함."
order: 24
date: 2026-10-14
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/salesforce-mcp-copilot-studio/"
source_author: "Marcus Castro"
source_published: "2026-10-14"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/salesforce-mcp-copilot-studio/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/)(Microsoft Copilot Studio CAT)의 Marcus Castro(@MarcusCastroMSFT) 원문 [Connecting Salesforce’s Hosted MCP Server to Copilot Studio](https://microsoft.github.io/mcscatblog/posts/salesforce-mcp-copilot-studio/)(2026-10-14)를 한글로 옮긴 것입니다. 원문 표현이 우선합니다.
</div>

영업팀이 채팅과 Salesforce를 오가지 않고 에이전트에게 최신 영업 기회를 물어보고, 마감일을 바꾸고, 메모를 추가하고 싶어 한다고 하자. 중요한 점은 단순히 CRM 데이터를 가져오는 데 있지 않다. 에이전트가 올바른 사용자의 권한으로 해당 데이터를 다룰 수 있게 하는 것이 핵심이다.

Salesforce의 호스팅 Model Context Protocol(MCP) 서버는 Salesforce 레코드 작업을 위한 도구를 제공한다. 이 안내에서는 Salesforce **External Client App**과 **수동 OAuth 2.0 구성**을 사용해 **SObject All**을 Copilot Studio 에이전트에 직접 연결한다. 그런 다음 읽기 작업을 테스트하고, 통제된 업데이트를 수행한 뒤, Salesforce에서 결과를 확인한다.

> 스크린샷은 Copilot Studio의 [GitHub Copilot harness](https://learn.microsoft.com/en-us/microsoft-copilot-studio/harnesses-overview)를 사용한다. 링크된 MCP 온보딩 문서에는 standard harness가 설명되어 있으므로 탐색 경로와 버튼 이름이 다를 수 있다. 이 안내는 캡처한 Build 환경을 따르며 OAuth 설정을 명시한다.

## 시작하기 전에

필요한 항목:

- External Client App을 만들고 호스팅 MCP 서버 설정에 접근할 수 있는 Salesforce System Administrator 권한 또는 동등한 권한
- 대상 Copilot Studio 환경 및 에이전트 접근 권한
- 테스트에 필요한 객체, 필드, 레코드 접근 권한을 가진 Salesforce 사용자
- 안전하게 수정할 수 있는 통제된 테스트 영업 기회

Salesforce의 [조직 설정 안내](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/setup-overview.html)에서 인증 사전 요구 사항을 확인할 수 있다. [SObject All 참조](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/sobject-all.html)에는 도구, 엔드포인트, 권한 모델이 설명되어 있다.

**SObject All은 삭제를 포함해 읽기와 쓰기를 지원한다.** Salesforce는 인증된 사용자의 객체 권한, 필드 수준 보안, 공유 규칙을 계속 적용한다. 테스트 전에 에이전트에 노출하는 도구도 제한한다.

> 프로덕션 영업 기회로 시작하지 않는다. 통제된 레코드와 최소 권한의 Salesforce 계정을 사용한다. 소비자 암호, 액세스 토큰, 새로 고침 토큰을 스크린샷, 프롬프트, 소스 제어에 남기지 않는다.

### 올바른 엔드포인트 선택

여기서 사용한 구현은 Developer Edition 조직이다. 프로덕션 및 Developer Edition에는 아래의 프로덕션 엔드포인트를 사용한다. 샌드박스라면 **MCP 서버 URL과 OAuth 엔드포인트를 모두** 바꾼다.

| 설정 | Production / Developer Edition | Sandbox |
|---|---|---|
| MCP 서버 URL | `https://api.salesforce.com/platform/mcp/v1/platform/sobject-all` | `https://api.salesforce.com/platform/mcp/v1/sandbox/platform/sobject-all` |
| Authorization URL | `https://login.salesforce.com/services/oauth2/authorize` | `https://test.salesforce.com/services/oauth2/authorize` |
| Token URL | `https://login.salesforce.com/services/oauth2/token` | `https://test.salesforce.com/services/oauth2/token` |
| Refresh token URL | `https://login.salesforce.com/services/oauth2/token` | `https://test.salesforce.com/services/oauth2/token` |
| Scopes | `mcp_api refresh_token` | `mcp_api refresh_token` |

MCP 엔드포인트는 [SObject All 참조](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/sobject-all.html)에 나와 있다. Salesforce는 [OAuth 웹 서버 흐름 안내](https://help.salesforce.com/s/articleView?id=xcloud.remoteaccess_oauth_web_server_flow.htm&type=5)에서 프로덕션 및 샌드박스 로그인 호스트를 설명한다.

## 1. Salesforce External Client App 만들기

External Client App은 Salesforce에 Copilot Studio를 OAuth 클라이언트로 등록한다. 클라이언트 자격 증명을 제공하고 Salesforce가 인증 응답을 보낼 위치를 지정한다.

아래 단계와 함께 Salesforce의 [External Client App 설정 안내](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/create-external-client-app.html)를 따른다. Salesforce는 호스팅 MCP 연결에 **External Client App**을 지정하며 이 흐름에서는 Connected Apps를 지원하지 않는다.

### 기본 정보 입력

1. **Salesforce Setup**에서 **Quick Find**에 `external`을 입력한다.
2. **Apps > External Client Apps > External Client App Manager**를 선택한다.
3. **New External Client App**을 선택한다.
4. `Copilot Studio MCP Client`와 같은 **External Client App Name**을 입력한다.
5. `Copilot_Studio_MCP_Client`와 같은 **API Name**과 **Contact Email**을 입력한다.
6. 이 구성에서는 **Distribution State**를 **Local**로 둔다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/external-client-app-manager.png' | relative_url }}" alt="New External Client App이 강조 표시된 Salesforce External Client App Manager." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>External Client App Manager를 열고 New External Client App을 선택한다.</figcaption>
</figure>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/app-basic-information.png' | relative_url }}" alt="External Client App 기본 정보 입력 필드." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>Local 배포를 선택하고 앱 이름, API 이름, 연락처 이메일을 입력한다.</figcaption>
</figure>

### OAuth 활성화 및 범위 선택

**API (Enable OAuth Settings)**를 펼치고 **Enable OAuth**를 선택한다.

**Callback URL**은 필수지만 Copilot Studio에서 리디렉션 URL을 아직 생성하지 않았다. 이 설정에서는 `https://microsoft.com`과 같은 임시 HTTPS 값을 사용한다. 연결을 만들기 전에 이 값을 교체한다. 자리 표시자 URL로 인증을 시도하지 않는다.

아래 항목을 **Selected OAuth Scopes**로 옮긴다.

- **Perform requests at any time** (`refresh_token`, `offline_access`)
- **Access Salesforce hosted MCP servers** (`mcp_api`)

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/app-oauth-scopes.png' | relative_url }}" alt="임시 콜백 URL과 MCP 및 refresh token 범위가 설정된 OAuth 활성화 화면." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>OAuth를 활성화하고 임시 콜백 URL을 입력한 뒤 refresh token과 호스팅 MCP 범위를 선택한다.</figcaption>
</figure>

### 보안 설정 확인

**Security**에서 **Issue JSON Web Token (JWT)-based access tokens for named users**를 선택한다.

이 구성에서는 **Require Proof Key for Code Exchange (PKCE)**, **Enable Refresh Token Rotation**, **Limit idle Refresh Token Time-to-Live (TTL) to 30 Days**가 이미 선택되어 있었으며, UI에는 변경하려면 Salesforce 지원이 필요하다고 표시되었다. 이 설정은 그대로 둔다. **Flow Enablement** 옵션은 선택하지 않고 나머지 보안 옵션은 Salesforce 설정 안내를 따른다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/app-security-settings.png' | relative_url }}" alt="JWT 기반 액세스 토큰이 선택된 External Client App 보안 옵션." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>사용한 구성은 PKCE, refresh token rotation, JWT 기반 액세스 토큰, 30일 유휴 refresh token TTL을 적용한다.</figcaption>
</figure>

아래로 스크롤해 **Create**를 선택하여 앱을 저장한다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/create-app.png' | relative_url }}" alt="Salesforce의 Cancel 및 Create 버튼." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>OAuth 및 보안 설정을 마친 후 Create를 선택한다.</figcaption>
</figure>

### 클라이언트 자격 증명 가져오기

앱을 만든 다음 **Settings** 탭을 열고 **OAuth Settings**를 펼친 뒤 **App Settings** 아래의 **Consumer Key and Secret**을 선택한다. Salesforce에서 값을 표시하기 전에 신원 확인을 요청할 수 있다.

필드 이름은 Copilot Studio에서 다음과 같이 대응한다.

| Salesforce | Copilot Studio |
|---|---|
| Consumer Key | Client ID |
| Consumer Secret | Client secret |

값을 안전하게 보관한다. 이 값은 Copilot Studio에 입력하며 에이전트 지침에는 넣지 않는다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/consumer-key-and-secret.png' | relative_url }}" alt="Consumer Key and Secret 버튼이 강조 표시된 OAuth Settings." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>Consumer Key and Secret 버튼을 누르면 자격 증명 값이 표시된다. 이 스크린샷에는 값이 보이지 않는다.</figcaption>
</figure>

> Salesforce 안내에 따르면 새 External Client App이 작동하기까지 **최대 30분**이 걸릴 수 있다. 테스트할 때 이 지연 시간을 고려하되, 전파 문제라고 단정하기 전에 구성을 확인한다.

## 2. 호스팅 MCP 서버 활성화

**Salesforce Setup**에서 **MCP**를 검색하고 **Integrations > API Catalog** 아래의 **MCP Servers**를 연다.

**Salesforce Servers** 탭에서 **SObject All**을 찾는다. 서버 또는 해당 행의 작업 메뉴를 열어 활성화한다. 계속하기 전에 **Server Status**가 **Active**인지 확인한다. Salesforce의 [호스팅 MCP 문서](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/setup-overview.html)는 조직 설정의 출발점이며, [SObject All 참조](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/sobject-all.html)에는 이 서버의 작업이 설명되어 있다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/active-sobject-all.png' | relative_url }}" alt="SObject All의 상태가 Active로 표시된 Salesforce MCP Servers 페이지." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>서버 목록 아래쪽에 Active 상태의 SObject All이 표시된다.</figcaption>
</figure>

## 3. Copilot Studio 에이전트에 서버 추가

이제 Copilot Studio로 이동한다. Microsoft의 [MCP 온보딩 안내](https://learn.microsoft.com/en-us/microsoft-copilot-studio/mcp-add-existing-server-to-agent)에는 standard harness의 수동 OAuth 필드와 콜백 절차가 설명되어 있다. 아래 단계와 스크린샷은 구현에서 사용한 GitHub Copilot harness 구성을 보여 준다.

MCP 온보딩 소개는 [첫 MCP 커넥터 안내](https://microsoft.github.io/mcscatblog/posts/hello-world-mcp-copilot-studio/)를 참고한다.

1. 대상 에이전트를 연다.
2. 여기에 표시된 UI에서는 **Build**를 열고 **Tools** 옆의 **+**를 선택한다. 전용 **Tools** 페이지가 있는 환경에서는 그 페이지에서 **Add a tool**을 선택한다.
3. **Add a tool**에서 **+ Add**를 선택한 다음 **Model Context Protocol (MCP)**를 선택한다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/add-mcp-tool.png' | relative_url }}" alt="MCP 옵션이 강조 표시된 Copilot Studio Add a tool 대화 상자." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>Model Context Protocol 옵션을 사용해 호스팅 서버를 추가한다.</figcaption>
</figure>

### 서버 및 인증 정보 입력

먼저 **Add MCP server**의 앞부분을 다음과 같이 작성한다.

| 필드 | 값 |
|---|---|
| Server name | `Salesforce MCP Server` |
| Server URL | 앞의 표에서 조직 유형에 맞는 MCP 엔드포인트 |
| Authentication | **OAuth 2.0** |
| Configuration type | **Manual** |
| Client ID | External Client App의 **Consumer Key** |
| Client secret | External Client App의 **Consumer Secret** |

에이전트가 언제 이 서버를 사용해야 하는지 알려 주는 설명을 입력한다. 예를 들면 다음과 같다.

> 이 Salesforce MCP 서버를 사용해 실제 Salesforce CRM 데이터와 레코드를 다룬다. 사용자가 계정, 연락처, 리드, 영업 기회, 케이스 및 관련 CRM 데이터의 검색, 조회, 생성, 업데이트를 요청하면 사용한다.

설명은 활성화하려는 도구와 일치시킨다. 설명은 권한 제어가 아니다. 도구 권한은 별도로 구성한다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/mcp-server-details.png' | relative_url }}" alt="Salesforce 엔드포인트와 수동 OAuth 구성이 입력된 Add MCP server 양식." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>서버 정보를 입력하고 OAuth 2.0 및 Manual 구성을 선택한다. 클라이언트 자격 증명은 마스킹되어 있다.</figcaption>
</figure>

아래로 스크롤해 엔드포인트 표에 나온 **Authorization URL**, **Token URL**, **Refresh token URL**, 공백으로 구분한 **Scopes**를 입력한다.

여기에 표시된 production / Developer Edition 구성에서는 범위가 `mcp_api refresh_token`이고 두 토큰 필드 모두 `https://login.salesforce.com/services/oauth2/token`을 사용한다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/mcp-oauth-endpoints.png' | relative_url }}" alt="Salesforce 엔드포인트와 범위가 입력된 수동 OAuth 필드." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>OAuth 구성은 Salesforce 인증 및 토큰 엔드포인트와 MCP 및 refresh token 범위를 사용한다.</figcaption>
</figure>

**Add**를 선택해 서버 정의를 만든다. 최신 문서에서는 이 작업을 **Create**라고 표시할 수도 있다.

### 생성된 리디렉션 URL 복사

Copilot Studio에 **Save your redirect URL** 화면이 표시된다. 화면에서 필드가 잘릴 수 있으므로 **Copy**를 사용해 전체 URL을 복사한다.

**아직 Next를 선택하지 않는다.** 연결을 만들기 전에 Salesforce에 이 URL을 정확히 등록해야 한다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/copy-redirect-url.png' | relative_url }}" alt="Copy가 강조 표시된 Save your redirect URL 화면." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>생성된 리디렉션 URL을 복사한다. 이 스크린샷에서는 인스턴스별 부분이 가려져 있으므로 예시 URL을 복사하지 않는다.</figcaption>
</figure>

## 4. 콜백 설정을 완료하고 로그인

**Salesforce Setup > External Client App Manager**로 돌아가 앱을 열고 **Settings** 탭에서 **Edit**를 선택한다.

**OAuth Settings**를 펼치고 임시 **Callback URL**을 Copilot Studio에서 복사한 전체 리디렉션 URL로 바꾼다. **Save**를 선택한다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/update-callback-url.png' | relative_url }}" alt="Copilot Studio 리디렉션 URL로 업데이트된 Salesforce 콜백 필드." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>자리 표시자를 고유한 Copilot Studio 리디렉션 URL로 바꾸고 문자 하나도 변경하지 않는다.</figcaption>
</figure>

그런 다음 Copilot Studio로 돌아간다.

1. **Save your redirect URL**에서 **Next**를 선택한다.
2. 새 연결을 만든다.
3. 사용할 Salesforce 계정으로 로그인하고 요청된 접근을 승인한다.
4. UI에 해당 단계가 나타나면 **Add to agent**를 완료한다.

### 리디렉션 오류가 표시되는 경우

콜백이 일치하지 않을 때 Salesforce에서 다음 오류를 반환할 수 있다.

```text
error=redirect_uri_mismatch&error_description=redirect_uri must match configuration
```

Salesforce 콜백과 Copilot Studio 리디렉션 URL을 스킴, 경로, 후행 슬래시까지 **문자 하나씩** 비교한다. Copilot Studio에 입력한 Consumer Key에 해당하는 External Client App을 편집했는지도 확인한다.

> **Callback URL 업데이트가 항상 즉시 적용되지는 않는다.** URL이 정확히 일치하고 방금 변경 사항을 저장했다면 설정이 잘못됐다고 판단하기 전에 업데이트가 적용될 때까지 **최대 30분** 기다린다. 테스트에서는 약 **10분** 후 작동하기 시작했다. 실패한 로그인 창을 닫고 전파 시간을 둔 다음 다시 시도한다. 참고로 Salesforce의 [External Client App 설정 안내](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/create-external-client-app.html)에는 새 앱을 사용할 수 있기까지 최대 30분이 걸릴 수 있다고 나와 있다.

오류만으로 전파 지연이 원인이라고 단정할 수는 없으므로 먼저 콜백과 클라이언트 자격 증명을 확인한다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/redirect-uri-mismatch.png' | relative_url }}" alt="redirect_uri_mismatch를 표시하는 Salesforce 로그인 창." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>리디렉션 불일치가 연결 생성을 막는다. 다시 시도하기 전에 저장된 콜백을 확인한다.</figcaption>
</figure>

## 5. 검색된 도구 검토

인증에 성공하면 에이전트의 **Tools** 목록에서 MCP 서버를 연다.

**Edit tool** 패널에서 **Connection**이 연결되었는지 확인하고 **Tool permissions**를 검토한다. 이 구성에서 노출된 도구는 다음과 같다.

- **Get object schema**, **Get user info**, **Find**, **Soql query**
- **Get related records**, **List recent sobject records**
- **Create sobject record**, **Update sobject record** 및 관련 레코드 작업
- **Delete sobject record**, **Delete related record**

이 도구는 [SObject All 도구 참조](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/sobject-all.html)에 설명된 작업과 일치한다.

이 안내에서는 먼저 읽기 및 스키마 도구를 활성화한다. 통제된 쓰기 테스트에 필요한 생성/업데이트 도구만 활성화하고 삭제 도구는 비활성화한다. **Allow all**이 선택되어 있다면 개별 도구를 고르기 전에 선택을 해제한다. **Done**을 선택해 저장한다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/discovered-tools.png' | relative_url }}" alt="Salesforce MCP 서버 연결 및 검색된 도구를 보여 주는 Edit tool 패널." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>연결에 성공하면 SObject All 도구가 표시된다. 캡처된 구성에서는 Allow all이 선택되어 있으므로 실제 테스트에서는 권한 범위를 좁힌다.</figcaption>
</figure>

호스팅 서비스를 연결하는 다른 예는 [Jira 원격 MCP 안내](https://microsoft.github.io/mcscatblog/posts/atlassian-jira-remote-mcp-copilot-studio/)에서 확인할 수 있다. 이 안내는 다른 OAuth 등록 방식을 사용하므로 Salesforce 인증 설정에 재사용하지 않는다.

## 6. 읽기를 테스트한 뒤 통제된 쓰기 수행

연결 상태도 유용하지만, 실제 테스트는 예상한 Salesforce 조직에서 작업이 성공하는지 확인하는 것이다.

### 최근 영업 기회 읽기

에이전트의 **Preview** 창에서 다음을 시도한다.

```text
List the latest 10 opportunities we have, ordered by created date.
Include the account, amount, stage, close date, and created date.
```

결과가 의도한 조직의 것이며 로그인한 사용자가 접근할 수 있는 레코드인지 확인한다.

### 테스트 영업 기회 업데이트

테스트 전용으로 예약된 레코드를 선택하고, 가능하면 레코드 ID를 사용해 대상을 명확히 식별한다. 에이전트에 단계와 마감일을 업데이트한 다음 메모를 추가하도록 요청한다. 예를 들어 테스트 영업 기회에 맞게 바꾼 후 다음과 같이 요청한다.

```text
Update the test opportunity "Contoso - MCP Validation" to Closed Won
and set its Close Date to today. Add a note saying:
"Controlled MCP validation: stage and close date updated."
```

위 이름은 예시일 뿐이므로 실제로 존재할 것이라고 기대하면 안 된다. 쓰기를 허용하기 전에 올바른 레코드가 선택되었는지 확인한다.

캡처한 안내에서는 영업 기회를 조회한 다음 **Microsoft - New Pilot**이라는 영업 기회를 업데이트하고 마감일을 변경한 뒤 메모를 추가했다. 스크린샷은 그 테스트 상호작용을 보여 주며 재현해야 할 비즈니스 결과를 나타내지 않는다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/opportunity-conversation.png' | relative_url }}" alt="영업 기회를 조회하고 업데이트를 확인하는 Copilot Studio 에이전트 대화." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>원래 테스트 대화에서는 조회 후 단계, 마감일, 메모를 업데이트한다.</figcaption>
</figure>

### Salesforce에서 결과 확인

에이전트의 확인 메시지만으로 끝내지 않는다. Salesforce에서 영업 기회를 열어 다음을 확인한다.

- **Stage**가 **Closed Won**인지 확인
- **Close Date**가 의도한 날짜와 일치하는지 확인
- 새 메모가 올바른 영업 기회에 연결되었는지 확인
- **Last Modified By**에 예상한 Salesforce 사용자가 표시되는지 확인

아래 스크린샷은 10월 13일 테스트를 캡처한 것이다. 여기에 표시된 날짜는 테스트 날짜이며 직접 레코드에 입력할 날짜가 아니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/verified-opportunity.png' | relative_url }}" alt="Closed Won 단계, 업데이트된 마감일, 연결된 메모를 보여 주는 Salesforce 영업 기회." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>에이전트 업데이트 후 영업 기회 레코드에서 단계, 마감일, 메모가 확인된다.</figcaption>
</figure>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/verified-note.png' | relative_url }}" alt="테스트 대화에서 추가한 메모가 포함된 Salesforce 메모 레코드." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>메모 레코드에서 저장된 내용과 영업 기회와의 연결을 확인할 수 있다.</figcaption>
</figure>

> Salesforce 권한이 최종적인 권한 경계다. 에이전트의 성공 메시지와 레코드의 Last Modified By 필드는 유용한 확인 수단이지만, 지원하려는 실제 사용자 권한으로 테스트하는 일을 대신하지는 않는다.

## 최종 확인 및 문제 해결

에이전트를 다른 테스터에게 전달하기 전에 다음을 확인한다.

- SObject All이 **Active** 상태인지
- External Client App에 `mcp_api`와 `refresh_token`이 허용되어 있는지
- 콜백에 Copilot Studio 리디렉션 URL이 정확히 들어 있는지
- MCP 및 OAuth 엔드포인트가 조직 유형과 일치하는지
- 인증이 성공하고 예상한 도구가 표시되는지
- 쓰기를 활성화하기 전에 읽기가 성공하는지
- 통제된 쓰기를 Salesforce에서 확인했는지
- 불필요한 도구, 특히 삭제 도구가 비활성화되어 있는지

| 증상 | 확인할 내용 |
|---|---|
| `redirect_uri_mismatch` | 전체 콜백 및 리디렉션 URL을 비교하고 올바른 External Client App인지 확인한다. 저장한 뒤 최근 변경 사항이 적용될 시간을 둔다. |
| 로그인 시 사용자를 인식하지 못함 | 조직 유형과 OAuth 호스트가 `login.salesforce.com` 또는 `test.salesforce.com`인지 확인한다. |
| OAuth는 성공하지만 도구 호출 실패 | MCP 엔드포인트, 서버 활성화, 앱 정책, Salesforce 사용자 권한을 확인한다. |
| 도구가 표시되지 않음 | SObject All 엔드포인트와 Active 상태를 확인하고 연결 오류 세부 정보를 검토한다. |
| 토큰 만료 후 연결 실패 | refresh 범위와 엔드포인트를 확인하고 Salesforce 토큰 정책을 검토한다. 접근이 취소되었거나 토큰이 만료되었다면 다시 인증한다. |

핵심 순서는 간단하다. **External Client App 등록, SObject All 활성화, 수동 OAuth 구성, 정확한 콜백 저장, 읽기로 도구를 확인한 후 쓰기 테스트** 순서다.

이 절차가 완료되면 에이전트는 채팅 요청에서 Salesforce의 검증된 변경까지 이어지는 경로를 갖게 된다. 어떤 Salesforce 워크플로를 먼저 연결하고, 어떤 도구는 의도적으로 비활성화해 둘 것인가?
