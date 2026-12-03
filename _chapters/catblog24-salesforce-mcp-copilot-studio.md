---
layout: "chapter"
date: 2026-10-14
title: "Salesforce의 호스팅 MCP 서버를 Copilot Studio에 연결하기"
short_title: "Salesforce MCP 서버"
description: "External Client App과 수동 OAuth로 Salesforce SObject All 호스팅 MCP 서버를 Copilot Studio 에이전트에 연결하고 읽기 및 통제된 업데이트를 검증하는 방법을 설명함."
order: 24
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/salesforce-mcp-copilot-studio/"
source_author: "Marcus Castro"
source_published: "2026-10-14"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/salesforce-mcp-copilot-studio/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/)(Microsoft Copilot Studio CAT)의 Marcus Castro(@MarcusCastroMSFT) 원문 [Connecting Salesforce's Hosted MCP Server to Copilot Studio](https://microsoft.github.io/mcscatblog/posts/salesforce-mcp-copilot-studio/)(2026-10-14)을 한글로 옮긴 것입니다. 원문 표현이 우선합니다.
</div>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/header.png' | relative_url }}" alt="OAuth 2.0 인증을 사용해 MCP로 연결된 Salesforce와 Copilot Studio" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
</figure>

영업팀은 채팅과 Salesforce를 오가지 않고 에이전트에 최신 영업 기회를 묻고, 마감일을 수정하고, 메모를 추가하고 싶어 함. 중요한 것은 단순히 CRM 데이터를 가져오는 데 그치지 않음. 에이전트가 올바른 사용자의 권한으로 해당 데이터에 작업을 수행하도록 보장하는 것임.

Salesforce의 호스팅 Model Context Protocol(MCP) 서버는 Salesforce 레코드를 다루는 도구를 제공함. 이 실습에서는 Salesforce **External Client App**과 **수동 OAuth 2.0 구성**을 사용해 **SObject All**을 Copilot Studio 에이전트에 직접 연결함. 그런 다음 읽기를 테스트하고, 통제된 업데이트를 수행하며, Salesforce에서 결과를 검증함.

> 스크린샷에서는 Copilot Studio의 [GitHub Copilot harness](https://learn.microsoft.com/en-us/microsoft-copilot-studio/harnesses-overview)를 사용함. 연결된 MCP 온보딩 문서는 Standard harness를 설명하므로 탐색 경로와 버튼 이름이 다를 수 있음. 이 실습은 캡처된 Build 환경을 따르며 OAuth 설정을 명시적으로 짚어 줌.

## 시작하기 전에

다음 항목이 필요함.

- External Client App을 만들고 호스팅 MCP 서버 설정에 접근할 수 있는 Salesforce System Administrator 또는 이에 준하는 권한.
- 대상 Copilot Studio 환경과 에이전트에 대한 접근 권한.
- 테스트에 필요한 개체, 필드, 레코드 접근 권한을 가진 Salesforce 사용자.
- 안전하게 수정할 수 있도록 통제된 테스트용 영업 기회.

Salesforce의 [조직 설정 가이드](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/setup-overview.html)는 인증 사전 요구 사항을 설명함. [SObject All 참조](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/sobject-all.html)는 도구, 엔드포인트, 권한 모델을 설명함.

**SObject All은 읽기와 쓰기를 지원**하며 삭제도 포함됨. Salesforce는 여전히 인증된 사용자의 개체 권한, 필드 수준 보안, 공유 규칙을 적용함. 테스트 전에는 에이전트에 노출되는 도구도 제한하겠음.

> 프로덕션 영업 기회로 시작해서는 안 됨. 통제된 레코드와 최소 권한의 Salesforce 계정을 사용해야 함. Consumer Secret, 액세스 토큰, 새로 고침 토큰이 스크린샷, 프롬프트, 소스 제어에 포함되지 않도록 해야 함.

### 올바른 엔드포인트 선택하기

여기서 소개하는 구현에는 Developer Edition 조직을 사용함. 프로덕션과 Developer Edition은 아래의 프로덕션 엔드포인트를 사용함. 샌드박스에서는 **MCP 서버 URL과 OAuth 엔드포인트를 모두** 변경해야 함.

| 설정 | 프로덕션 / Developer Edition | 샌드박스 |
|---|---|---|
| MCP 서버 URL | `https://api.salesforce.com/platform/mcp/v1/platform/sobject-all` | `https://api.salesforce.com/platform/mcp/v1/sandbox/platform/sobject-all` |
| Authorization URL | `https://login.salesforce.com/services/oauth2/authorize` | `https://test.salesforce.com/services/oauth2/authorize` |
| Token URL | `https://login.salesforce.com/services/oauth2/token` | `https://test.salesforce.com/services/oauth2/token` |
| Refresh token URL | `https://login.salesforce.com/services/oauth2/token` | `https://test.salesforce.com/services/oauth2/token` |
| Scopes | `mcp_api refresh_token` | `mcp_api refresh_token` |

MCP 엔드포인트의 출처는 [SObject All 참조](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/sobject-all.html)임. Salesforce는 [OAuth 웹 서버 흐름 가이드](https://help.salesforce.com/s/articleView?id=xcloud.remoteaccess_oauth_web_server_flow.htm&type=5)에서 프로덕션 및 샌드박스 로그인 호스트를 설명함.

## 1. Salesforce External Client App 만들기

External Client App은 Copilot Studio를 Salesforce의 OAuth 클라이언트로 등록함. 클라이언트 자격 증명을 제공하고 Salesforce가 인증 응답을 보낼 위치를 정의함.

아래 단계와 함께 Salesforce의 [External Client App 설정 지침](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/create-external-client-app.html)을 따라야 함. Salesforce는 호스팅 MCP 연결에 **External Client App**을 사용하도록 명시함. 이 흐름에서는 Connected Apps가 지원되지 않음.

### 기본 정보 입력하기

1. **Salesforce Setup**의 **Quick Find**에 **external**을 입력함.
2. **Apps > External Client Apps > External Client App Manager**를 선택함.
3. **New External Client App**을 선택함.
4. **External Client App Name**에 `Copilot Studio MCP Client`와 같은 이름을 입력함.
5. **API Name**에 `Copilot_Studio_MCP_Client`와 같은 값을 입력하고 **Contact Email**을 입력함.
6. 이 구성에서는 **Distribution State**를 **Local**로 유지함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/external-client-app-manager.png' | relative_url }}" alt="New External Client App이 강조된 Salesforce External Client App Manager" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>External Client App Manager를 열고 New External Client App을 선택함.</figcaption>
</figure>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/app-basic-information.png' | relative_url }}" alt="External Client App의 기본 정보 필드" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>Local 배포를 선택한 상태에서 앱 이름, API 이름, 연락처 이메일을 입력함.</figcaption>
</figure>

### OAuth 활성화 및 범위 선택하기

**API (Enable OAuth Settings)**를 펼치고 **Enable OAuth**를 선택함.

**Callback URL**은 필수이지만 Copilot Studio가 아직 리디렉션 URL을 생성하지 않은 상태임. 이 설정에서는 `https://microsoft.com`과 같은 임시 HTTPS 값을 사용함. 연결을 만들기 전에 이 값을 교체할 것임. 자리 표시자 값으로 인증을 시도해서는 안 됨.

다음 항목을 **Selected OAuth Scopes**로 이동함.

- **Perform requests at any time** (`refresh_token`, `offline_access`).
- **Access Salesforce hosted MCP servers** (`mcp_api`).

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/app-oauth-scopes.png' | relative_url }}" alt="임시 콜백 URL과 MCP 및 새로 고침 토큰 범위로 활성화된 OAuth" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>OAuth를 활성화하고 임시 콜백을 입력한 뒤 새로 고침 토큰 및 호스팅 MCP 범위를 선택함.</figcaption>
</figure>

### 보안 설정 확인하기

**Security**에서 **Issue JSON Web Token (JWT)-based access tokens for named users**를 선택함.

이 구성에서는 **Require Proof Key for Code Exchange (PKCE)**, **Enable Refresh Token Rotation**, **Limit idle Refresh Token Time-to-Live (TTL) to 30 Days**가 이미 선택되어 있었으며, UI에는 변경하려면 Salesforce 지원이 필요하다고 표시되었음. 이 설정을 유지해야 함. **Flow Enablement** 옵션은 선택하지 않은 상태로 두고 나머지 보안 옵션은 Salesforce 설정 가이드를 따라야 함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/app-security-settings.png' | relative_url }}" alt="JWT 기반 액세스 토큰이 선택된 External Client App 보안 옵션" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>이 구성에는 PKCE, 새로 고침 토큰 순환, JWT 기반 액세스 토큰, 유휴 새로 고침 토큰의 30일 TTL이 사용되었음.</figcaption>
</figure>

맨 아래로 스크롤한 뒤 **Create**를 선택해 앱을 저장함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/create-app.png' | relative_url }}" alt="Salesforce의 Cancel 및 Create 버튼" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>OAuth와 보안 설정을 완료한 뒤 Create를 선택함.</figcaption>
</figure>

### 클라이언트 자격 증명 가져오기

앱을 만든 뒤 **Settings** 탭을 열고 **OAuth Settings**를 펼친 다음 **App Settings** 아래의 **Consumer Key and Secret**을 선택함. Salesforce는 값을 표시하기 전에 신원 확인을 요청할 수 있음.

필드 이름은 Copilot Studio와 다음과 같이 대응됨.

| Salesforce | Copilot Studio |
|---|---|
| Consumer Key | Client ID |
| Consumer Secret | Client secret |

값은 안전하게 보관해야 함. 에이전트 지침이 아니라 Copilot Studio에 입력할 값임.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/consumer-key-and-secret.png' | relative_url }}" alt="Consumer Key and Secret 버튼이 강조된 OAuth Settings" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>Consumer Key and Secret 버튼을 누르면 자격 증명 값이 열림. 이 스크린샷에는 해당 값이 표시되지 않음.</figcaption>
</figure>

> Salesforce에 따르면 새 External Client App이 작동하기까지 **최대 30분**이 걸릴 수 있음. 테스트할 때 이 지연을 고려하되, 실패 원인이 전파 지연이라고 가정하기 전에 구성을 확인해야 함.

## 2. 호스팅 MCP 서버 활성화하기

**Salesforce Setup**에서 **MCP**를 검색하고 **Integrations > API Catalog** 아래의 **MCP Servers**를 엶.

**Salesforce Servers** 탭에서 **SObject All**을 찾음. 서버 또는 해당 행의 작업 메뉴를 열어 활성화함. 계속하기 전에 **Server Status**가 **Active**인지 확인해야 함. Salesforce의 [호스팅 MCP 문서](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/setup-overview.html)는 조직 설정의 출발점이며, [SObject All 참조](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/sobject-all.html)는 이 서버의 작업을 설명함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/active-sobject-all.png' | relative_url }}" alt="SObject All이 Active 상태로 표시된 Salesforce MCP Servers 페이지" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>서버 목록 맨 아래에 SObject All이 Active 상태로 표시됨.</figcaption>
</figure>

## 3. Copilot Studio 에이전트에 서버 추가하기

이제 Copilot Studio로 전환함. Microsoft의 [MCP 온보딩 가이드](https://learn.microsoft.com/en-us/microsoft-copilot-studio/mcp-add-existing-server-to-agent)는 Standard harness의 수동 OAuth 필드와 콜백 순서를 설명함. 아래 단계와 스크린샷은 이 구현에 사용한 GitHub Copilot harness 구성을 보여 줌.

MCP 온보딩에 대한 소개는 [첫 번째 MCP 커넥터 실습](https://microsoft.github.io/mcscatblog/posts/hello-world-mcp-copilot-studio/)을 참고하면 됨.

1. 대상 에이전트를 엶.
2. 여기에 표시된 UI에서는 **Build**를 열고 **Tools** 옆의 **+**를 선택함. 전용 **Tools** 페이지가 있는 환경에서는 그 페이지에서 **Add a tool**을 선택함.
3. **Add a tool**에서 **+ Add**를 선택한 뒤 **Model Context Protocol (MCP)**를 선택함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/add-mcp-tool.png' | relative_url }}" alt="MCP 옵션이 강조된 Copilot Studio Add a tool 대화 상자" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>Model Context Protocol 옵션을 사용해 호스팅 서버를 추가함.</figcaption>
</figure>

### 서버 및 인증 정보 입력하기

**Add MCP server**의 첫 번째 부분을 다음과 같이 작성함.

| 필드 | 값 |
|---|---|
| Server name | `Salesforce MCP Server` |
| Server URL | 앞선 표에서 해당 조직 유형에 맞는 MCP 엔드포인트 |
| Authentication | **OAuth 2.0** |
| Configuration type | **Manual** |
| Client ID | External Client App의 **Consumer Key** |
| Client secret | External Client App의 **Consumer Secret** |

에이전트가 서버를 언제 사용해야 하는지 알 수 있는 설명을 작성함. 예시는 다음과 같음.

> 이 Salesforce MCP 서버를 사용해 실시간 Salesforce CRM 데이터와 레코드를 다룸. 사용자가 계정, 연락처, 잠재 고객, 영업 기회, 사례, 관련 CRM 데이터를 비롯한 Salesforce 레코드를 검색, 조회, 생성 또는 업데이트해 달라고 요청할 때 사용함.

설명은 활성화하려는 도구와 일치시켜야 함. 설명은 권한 부여 통제 수단이 아님. 도구 권한은 별도로 구성할 것임.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/mcp-server-details.png' | relative_url }}" alt="Salesforce 엔드포인트와 수동 OAuth 구성이 입력된 Add MCP server 양식" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>서버 정보를 입력하고 OAuth 2.0과 Manual 구성을 선택함. 클라이언트 자격 증명은 마스킹되어 있음.</figcaption>
</figure>

아래로 스크롤한 뒤 엔드포인트 표의 **Authorization URL**, **Token URL**, **Refresh token URL**, 공백으로 구분한 **Scopes**를 입력함.

여기에 표시된 프로덕션 / Developer Edition 구성에서는 범위가 `mcp_api refresh_token`이며, 두 토큰 필드 모두 `https://login.salesforce.com/services/oauth2/token`을 사용함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/mcp-oauth-endpoints.png' | relative_url }}" alt="Salesforce 엔드포인트와 범위가 입력된 수동 OAuth 필드" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>OAuth 구성은 MCP 및 새로 고침 토큰 범위와 함께 Salesforce의 인증 및 토큰 엔드포인트를 사용함.</figcaption>
</figure>

**Add**를 선택해 서버 정의를 생성함. 현재 문서에서는 이 작업을 **Create**라고 표시할 수도 있음.

### 생성된 리디렉션 URL 복사하기

Copilot Studio에 **Save your redirect URL**이 표시됨. 화면에서 필드의 값이 잘려 보일 수 있으므로 **Copy**를 사용해 전체 URL을 복사해야 함.

**아직 Next를 선택해서는 안 됨.** 연결을 만들기 전에 Salesforce에 이 URL이 정확히 등록되어 있어야 함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/copy-redirect-url.png' | relative_url }}" alt="Copy가 강조된 Save your redirect URL 화면" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>생성된 리디렉션 URL을 복사함. 이 스크린샷에서는 인스턴스별 부분이 가려져 있으므로 스크린샷의 예시를 복사해서는 안 됨.</figcaption>
</figure>

## 4. 콜백 설정 완료 및 로그인하기

**Salesforce Setup > External Client App Manager**로 돌아가 앱을 열고 **Settings** 탭에서 **Edit**를 선택함.

**OAuth Settings**를 펼쳐 임시 **Callback URL**을 Copilot Studio에서 복사한 전체 리디렉션 URL로 교체함. **Save**를 선택함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/update-callback-url.png' | relative_url }}" alt="Copilot Studio 리디렉션 URL로 업데이트된 Salesforce 콜백 필드" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>자리 표시자를 자신의 Copilot Studio 리디렉션 URL로 교체하고 정확히 동일한 값을 유지함.</figcaption>
</figure>

그런 다음 Copilot Studio로 돌아옴.

1. **Save your redirect URL**에서 **Next**를 선택함.
2. 새 연결을 만듦.
3. 사용할 Salesforce 계정으로 로그인하고 요청된 접근 권한을 승인함.
4. UI에 해당 단계가 나타나면 **Add to agent**를 완료함.

### 리디렉션 오류가 나타나는 경우

콜백이 일치하지 않으면 Salesforce가 다음 오류를 반환할 수 있음.

```text
error=redirect_uri_mismatch&error_description=redirect_uri must match configuration
```

Salesforce 콜백과 Copilot Studio 리디렉션을 스킴, 경로, 끝의 슬래시까지 포함해 **한 글자씩** 비교해야 함. Copilot Studio에 입력한 Consumer Key에 해당하는 External Client App을 수정했는지도 확인해야 함.

> **Callback URL 업데이트가 항상 즉시 반영되는 것은 아님.** URL이 정확히 일치하고 방금 변경 사항을 저장했다면, 구성이 잘못되었다고 판단하기 전에 업데이트된 리디렉션 URL이 적용되도록 **최대 30분**을 기다려야 함. 이 테스트에서는 약 **10분** 후부터 작동했음. 실패한 로그인 창을 닫고 전파 시간을 충분히 둔 뒤 다시 시도함. 참고로 Salesforce의 [External Client App 설정 가이드](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/create-external-client-app.html)는 새로 생성한 앱을 사용할 수 있기까지 최대 30분이 걸릴 수 있다고 설명함.

이 오류 자체만으로 전파 지연이 원인이라고 입증되지는 않으므로 콜백과 클라이언트 자격 증명을 먼저 검증해야 함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/redirect-uri-mismatch.png' | relative_url }}" alt="redirect_uri_mismatch가 표시된 Salesforce 로그인 창" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>리디렉션 불일치는 연결 생성을 차단함. 다시 시도하기 전에 저장된 콜백을 검증해야 함.</figcaption>
</figure>

## 5. 검색된 도구 검토하기

인증에 성공하면 에이전트의 **Tools** 목록에서 MCP 서버를 엶.

**Edit tool** 패널에서 **Connection**이 연결 상태인지 확인하고 **Tool permissions**를 검토함. 이 구성에서는 다음과 같은 도구가 노출되었음.

- **Get object schema**, **Get user info**, **Find**, **Soql query**.
- **Get related records**, **List recent sobject records**.
- **Create sobject record**, **Update sobject record**, 관련 레코드 작업.
- **Delete sobject record**, **Delete related record**.

이 도구는 [SObject All 도구 참조](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/sobject-all.html)에 설명된 작업과 일치함.

이 실습에서는 읽기 및 스키마 도구를 먼저 활성화함. 통제된 쓰기 테스트에 필요한 생성/업데이트 도구만 활성화하고, 삭제 도구는 비활성화 상태로 유지해야 함. **Allow all**이 선택되어 있으면 개별 도구를 선택하기 전에 해제해야 함. **Done**을 선택해 저장함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/discovered-tools.png' | relative_url }}" alt="연결된 Salesforce MCP 서버와 검색된 도구를 보여 주는 Edit tool 패널" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>연결에 성공하면 SObject All 도구가 노출됨. 캡처된 구성에는 Allow all이 활성화되어 있지만, 자신의 테스트에서는 권한을 좁혀야 함.</figcaption>
</figure>

호스팅 서비스 온보딩의 다른 예제는 [Jira 원격 MCP 실습](https://microsoft.github.io/mcscatblog/posts/atlassian-jira-remote-mcp-copilot-studio/)을 참고하면 됨. OAuth 등록 방식이 다르므로 그 인증 설정을 Salesforce에 그대로 사용해서는 안 됨.

## 6. 읽기를 테스트한 뒤 통제된 쓰기 테스트하기

연결됨 상태도 유용하지만, 실제 검증은 예상한 Salesforce 조직을 대상으로 작업이 성공하는지 확인하는 것임.

### 최근 영업 기회 읽기

에이전트의 **Preview** 창에서 다음을 시도함.

```text
List the latest 10 opportunities we have, ordered by created date.
Include the account, amount, stage, close date, and created date.
```

결과가 의도한 조직의 데이터이며 로그인한 사용자가 접근할 수 있어야 하는 레코드인지 확인함.

### 테스트 영업 기회 업데이트하기

테스트 전용 레코드를 선택하고, 가능하면 레코드 ID를 사용해 모호함 없이 식별함. 에이전트에 단계와 마감일을 업데이트한 뒤 메모를 추가해 달라고 요청함. 예를 들어 자신의 테스트 영업 기회로 바꾼 뒤 다음과 같이 요청함.

```text
Update the test opportunity "Contoso - MCP Validation" to Closed Won
and set its Close Date to today. Add a note saying:
"Controlled MCP validation: stage and close date updated."
```

위 이름은 예시일 뿐, 실제로 존재할 것으로 기대해서는 안 되는 레코드임. 쓰기를 허용하기 전에 의도한 레코드가 선택되었는지 확인해야 함.

캡처된 실습에서는 영업 기회를 조회한 다음 **Microsoft - New Pilot**이라는 영업 기회를 업데이트하고 마감일을 변경한 뒤 메모를 추가했음. 스크린샷은 그 테스트 상호작용을 보여 주는 것이지, 재현해야 할 비즈니스 성과를 나타내는 것이 아님.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/opportunity-conversation.png' | relative_url }}" alt="영업 기회를 조회하고 업데이트를 확인하는 Copilot Studio 에이전트" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>원래 테스트 대화에는 읽기 이후 단계, 마감일, 메모를 업데이트하는 과정이 표시됨.</figcaption>
</figure>

### Salesforce에서 결과 검증하기

에이전트의 확인 메시지만 보고 끝내서는 안 됨. Salesforce에서 영업 기회를 열어 다음을 확인함.

- **Stage**가 **Closed Won**임.
- **Close Date**가 의도한 날짜와 일치함.
- 새 메모가 올바른 영업 기회에 첨부되어 있음.
- **Last Modified By**가 예상한 Salesforce 사용자를 가리킴.

아래 스크린샷은 10월 13일 테스트를 캡처한 것임. 표시된 날짜는 테스트 날짜이며, 자신의 레코드에 입력할 날짜가 아님.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/verified-opportunity.png' | relative_url }}" alt="Closed Won, 업데이트된 마감일, 첨부 메모가 표시된 Salesforce 영업 기회" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>영업 기회 레코드에서 에이전트 업데이트 후의 단계, 마감일, 첨부 메모를 확인할 수 있음.</figcaption>
</figure>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/verified-note.png' | relative_url }}" alt="테스트 대화에서 추가한 메모가 담긴 Salesforce 메모 레코드" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>메모 레코드에서 저장된 텍스트와 영업 기회에 연결된 관계를 검증할 수 있음.</figcaption>
</figure>

> 실제 접근 통제의 경계는 여전히 Salesforce 권한임. 에이전트의 성공 메시지와 레코드의 Last Modified By 필드는 유용한 확인 수단이지만, 어느 것도 실제로 지원하려는 사용자 권한으로 수행하는 테스트를 대체하지 못함.

## 최종 확인 및 문제 해결

에이전트를 다른 테스터에게 넘기기 전에 다음을 확인함.

- SObject All이 **Active** 상태임.
- External Client App이 `mcp_api`와 `refresh_token`을 부여함.
- 콜백에 정확한 Copilot Studio 리디렉션 URL이 들어 있음.
- MCP 및 OAuth 엔드포인트가 조직 유형과 일치함.
- 인증에 성공하고 예상한 도구가 나타남.
- 쓰기를 활성화하기 전에 읽기가 성공함.
- 통제된 쓰기를 Salesforce에서 검증했음.
- 불필요한 도구, 특히 삭제 도구가 비활성화되어 있음.

| 증상 | 확인할 사항 |
|---|---|
| `redirect_uri_mismatch` | 전체 콜백 URL과 리디렉션 URL을 비교하고 올바른 External Client App인지 확인한 뒤 저장하고 최근 변경 사항이 적용될 시간을 둠. |
| 로그인 시 사용자를 인식하지 못함 | 조직 유형과 OAuth 호스트가 `login.salesforce.com` 또는 `test.salesforce.com` 중 올바른 것인지 확인함. |
| OAuth는 성공하지만 도구 호출은 실패함 | MCP 엔드포인트, 서버 활성화, 앱 정책, 사용자의 Salesforce 권한을 확인함. |
| 도구가 나타나지 않음 | SObject All 엔드포인트와 Active 상태를 확인하고 연결 오류의 세부 정보를 검토함. |
| 토큰 만료 후 연결이 실패함 | 새로 고침 범위와 엔드포인트를 확인하고 Salesforce 토큰 정책을 검토함. 접근 권한이 철회되었거나 토큰이 만료되었다면 다시 인증함. |

핵심 순서는 간단함. **External Client App을 등록하고, SObject All을 활성화하고, 수동 OAuth를 구성하고, 정확한 콜백을 저장한 뒤, 쓰기를 테스트하기 전에 읽기로 도구를 검증하는 것임**.

이 과정이 작동하면 에이전트에는 채팅의 요청에서 Salesforce의 검증된 변경까지 이어지는 경로가 생김. 어떤 Salesforce 워크플로를 먼저 연결하고, 어떤 도구는 의도적으로 비활성화해 둘 것인가?
