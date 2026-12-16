---
layout: "chapter"
title: "Salesforce 호스팅 MCP 서버를 Copilot Studio에 연결하기"
short_title: "Salesforce 호스팅 MCP"
description: "External Client App과 수동 OAuth를 사용해 Salesforce SObject All 호스팅 MCP 서버를 Copilot Studio 에이전트에 연결하고 읽기와 제어된 업데이트를 검증합니다."
order: 24
category: "catblog"
date: 2026-10-14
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

영업팀이 채팅과 Salesforce 사이를 오가지 않고 에이전트에게 최신 영업 기회를 묻고, 마감일을 변경하고, 메모를 추가하고자 합니다. 흥미로운 점은 단순히 CRM 데이터를 조회하는 데 그치지 않습니다. 에이전트가 올바른 사용자의 권한으로 해당 데이터에 대해 작업하도록 보장하는 것이 중요합니다.

Salesforce의 호스팅 Model Context Protocol(MCP) 서버는 Salesforce 레코드를 다루는 도구를 제공합니다. 이 실습에서는 Salesforce **External Client App**과 **수동 OAuth 2.0 구성**을 사용해 **SObject All**을 Copilot Studio 에이전트에 직접 연결합니다. 그런 다음 읽기를 테스트하고, 제어된 업데이트를 수행한 뒤, Salesforce에서 결과를 확인합니다.

> 스크린샷은 Copilot Studio의 [GitHub Copilot 하네스](https://learn.microsoft.com/en-us/microsoft-copilot-studio/harnesses-overview)를 사용합니다. 링크된 MCP 온보딩 문서는 표준 하네스를 설명하므로 탐색 경로와 버튼 레이블이 다를 수 있습니다. 이 실습은 스크린샷에 담긴 Build 환경을 따르며 OAuth 설정을 명시적으로 설명합니다.

## 시작하기 전에

다음이 필요합니다.

- External Client App을 만들고 호스팅 MCP 서버 설정에 액세스할 수 있는 Salesforce System Administrator 또는 동등한 권한
- 대상 Copilot Studio 환경과 에이전트에 대한 액세스
- 테스트에 필요한 개체, 필드 및 레코드 액세스 권한이 있는 Salesforce 사용자
- 안전하게 수정할 수 있는, 제어된 테스트용 영업 기회

Salesforce의 [조직 설정 가이드](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/setup-overview.html)에서는 인증 사전 요구 사항을 설명합니다. [SObject All 참조 문서](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/sobject-all.html)에서는 도구, 엔드포인트 및 권한 모델을 설명합니다.

**SObject All은 삭제를 포함하여 읽기와 쓰기를 지원합니다.** Salesforce는 여전히 인증된 사용자의 개체 권한, 필드 수준 보안 및 공유 규칙을 적용합니다. 또한 테스트 전에 에이전트에 노출되는 도구를 제한합니다.

> 프로덕션 영업 기회로 시작하지 마세요. 제어된 레코드와 최소 권한의 Salesforce 계정을 사용하세요. Consumer Secret, 액세스 토큰 및 새로 고침 토큰을 스크린샷, 프롬프트, 소스 제어에 포함하지 마세요.

### 올바른 엔드포인트 선택

여기에서 설명하는 구현에는 Developer Edition 조직을 사용했습니다. Production과 Developer Edition은 아래의 프로덕션 엔드포인트를 사용합니다. 샌드박스에서는 **MCP 서버 URL과 OAuth 엔드포인트를 모두** 변경하세요.

| 설정 | Production / Developer Edition | Sandbox |
|---|---|---|
| MCP 서버 URL | `https://api.salesforce.com/platform/mcp/v1/platform/sobject-all` | `https://api.salesforce.com/platform/mcp/v1/sandbox/platform/sobject-all` |
| 권한 부여 URL | `https://login.salesforce.com/services/oauth2/authorize` | `https://test.salesforce.com/services/oauth2/authorize` |
| 토큰 URL | `https://login.salesforce.com/services/oauth2/token` | `https://test.salesforce.com/services/oauth2/token` |
| 새로 고침 토큰 URL | `https://login.salesforce.com/services/oauth2/token` | `https://test.salesforce.com/services/oauth2/token` |
| 범위 | `mcp_api refresh_token` | `mcp_api refresh_token` |

MCP 엔드포인트는 [SObject All 참조 문서](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/sobject-all.html)에 나와 있습니다. Salesforce는 [OAuth 웹 서버 흐름 가이드](https://help.salesforce.com/s/articleView?id=xcloud.remoteaccess_oauth_web_server_flow.htm&type=5)에서 프로덕션 및 샌드박스 로그인 호스트를 설명합니다.

## 1. Salesforce External Client App 만들기

External Client App은 Copilot Studio를 Salesforce의 OAuth 클라이언트로 등록합니다. 클라이언트 자격 증명을 제공하고 Salesforce가 권한 부여 응답을 보낼 위치를 정의합니다.

아래 단계와 함께 Salesforce의 [External Client App 설정 지침](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/create-external-client-app.html)을 따르세요. Salesforce는 호스팅 MCP 연결에 **External Client App**을 지정하며, 이 흐름에서는 Connected Apps를 지원하지 않습니다.

### 기본 정보 입력

1. **Salesforce Setup**의 **Quick Find**에 **external**을 입력합니다.
2. **Apps > External Client Apps > External Client App Manager**를 선택합니다.
3. **New External Client App**을 선택합니다.
4. `Copilot Studio MCP Client`와 같은 **External Client App Name**을 입력합니다.
5. `Copilot_Studio_MCP_Client`와 같은 **API Name**과 **Contact Email**을 입력합니다.
6. 이 구성에서는 **Distribution State**를 **Local**로 유지합니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/external-client-app-manager.png' | relative_url }}" alt="New External Client App이 강조 표시된 Salesforce External Client App Manager" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>External Client App Manager를 열고 New External Client App을 선택합니다.</figcaption>
</figure>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/app-basic-information.png' | relative_url }}" alt="External Client App 기본 정보 필드" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>앱 이름, API 이름, 연락처 이메일을 입력하고 배포 옵션에서 Local을 선택합니다.</figcaption>
</figure>

### OAuth 활성화 및 범위 선택

**API (Enable OAuth Settings)**를 펼치고 **Enable OAuth**를 선택합니다.

**Callback URL**은 필수지만 Copilot Studio가 아직 리디렉션 URL을 생성하지 않았습니다. 이 설정에서는 `https://microsoft.com`과 같은 임시 HTTPS 값을 사용합니다. 연결을 만들기 전에 이 값을 교체합니다. 이 자리 표시자 값으로 인증을 시도하지 마세요.

다음 항목을 **Selected OAuth Scopes**로 이동합니다.

- **Perform requests at any time** (`refresh_token`, `offline_access`)
- **Access Salesforce hosted MCP servers** (`mcp_api`)

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/app-oauth-scopes.png' | relative_url }}" alt="임시 콜백 URL과 MCP 및 새로 고침 토큰 범위로 활성화된 OAuth" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>OAuth를 활성화하고 임시 콜백을 입력한 뒤 새로 고침 토큰과 호스팅 MCP 범위를 선택합니다.</figcaption>
</figure>

### 보안 설정 확인

**Security**에서 **Issue JSON Web Token (JWT)-based access tokens for named users**를 선택합니다.

이 구성에서는 **Require Proof Key for Code Exchange (PKCE)**, **Enable Refresh Token Rotation**, **Limit idle Refresh Token Time-to-Live (TTL) to 30 Days**가 이미 선택되어 있었으며, UI에는 이를 변경하려면 Salesforce 지원이 필요하다고 표시되었습니다. 이러한 설정을 유지하세요. **Flow Enablement** 옵션은 선택하지 않은 채 두고 나머지 보안 옵션은 Salesforce 설정 가이드를 따르세요.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/app-security-settings.png' | relative_url }}" alt="JWT 기반 액세스 토큰이 선택된 External Client App 보안 옵션" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>이 구성은 PKCE, 새로 고침 토큰 회전, JWT 기반 액세스 토큰 및 30일 유휴 새로 고침 토큰 TTL을 사용했습니다.</figcaption>
</figure>

맨 아래로 스크롤하고 **Create**를 선택해 앱을 저장합니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/create-app.png' | relative_url }}" alt="Salesforce의 Cancel 및 Create 버튼" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>OAuth와 보안 설정을 완료한 후 Create를 선택합니다.</figcaption>
</figure>

### 클라이언트 자격 증명 가져오기

앱을 만든 후 **Settings** 탭을 열고 **OAuth Settings**를 펼친 다음 **App Settings** 아래의 **Consumer Key and Secret**을 선택합니다. Salesforce는 값을 표시하기 전에 신원 확인을 요청할 수 있습니다.

필드 이름은 Copilot Studio의 다음 항목에 대응합니다.

| Salesforce | Copilot Studio |
|---|---|
| Consumer Key | Client ID |
| Consumer Secret | Client secret |

이 값은 안전하게 보관하세요. 에이전트 지침이 아니라 Copilot Studio에 입력합니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/consumer-key-and-secret.png' | relative_url }}" alt="Consumer Key and Secret 버튼이 강조 표시된 OAuth Settings" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>Consumer Key and Secret 버튼을 누르면 자격 증명 값이 열립니다. 이 스크린샷에는 해당 값이 표시되지 않습니다.</figcaption>
</figure>

> Salesforce에 따르면 새 External Client App이 작동하기까지 **최대 30분**이 걸릴 수 있습니다. 테스트할 때 이 지연을 고려하되, 실패 원인을 설정 전파로 단정하기 전에 구성을 확인하세요.

## 2. 호스팅 MCP 서버 활성화

**Salesforce Setup**에서 **MCP**를 검색하고 **Integrations > API Catalog** 아래의 **MCP Servers**를 엽니다.

**Salesforce Servers** 탭에서 **SObject All**을 찾습니다. 서버 또는 해당 행의 작업 메뉴를 열어 활성화합니다. 계속하기 전에 **Server Status**가 **Active**인지 확인하세요. Salesforce의 [호스팅 MCP 문서](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/setup-overview.html)는 조직 설정의 출발점이며, [SObject All 참조 문서](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/sobject-all.html)는 이 서버의 작업을 설명합니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/active-sobject-all.png' | relative_url }}" alt="SObject All의 상태가 Active로 표시된 Salesforce MCP Servers 페이지" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>서버 목록 맨 아래에 SObject All이 Active 상태로 표시됩니다.</figcaption>
</figure>

## 3. Copilot Studio 에이전트에 서버 추가

이제 Copilot Studio로 전환합니다. Microsoft의 [MCP 온보딩 가이드](https://learn.microsoft.com/en-us/microsoft-copilot-studio/mcp-add-existing-server-to-agent)는 표준 하네스의 수동 OAuth 필드와 콜백 순서를 설명합니다. 아래 단계와 스크린샷은 이 구현에서 사용한 GitHub Copilot 하네스 구성을 보여 줍니다.

MCP 온보딩에 대한 소개는 [첫 번째 MCP 커넥터 실습](https://microsoft.github.io/mcscatblog/posts/hello-world-mcp-copilot-studio/)을 참조하세요.

1. 대상 에이전트를 엽니다.
2. 여기에 표시된 UI에서는 **Build**를 열고 **Tools** 옆의 **+**를 선택합니다. 전용 **Tools** 페이지가 있는 환경에서는 그곳에서 **Add a tool**을 선택합니다.
3. **Add a tool**에서 **+ Add**를 선택한 다음 **Model Context Protocol (MCP)**을 선택합니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/add-mcp-tool.png' | relative_url }}" alt="MCP 옵션이 강조 표시된 Copilot Studio Add a tool 대화 상자" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>Model Context Protocol 옵션을 사용해 호스팅 서버를 추가합니다.</figcaption>
</figure>

### 서버 및 인증 세부 정보 입력

**Add MCP server**의 첫 번째 부분을 작성합니다.

| 필드 | 값 |
|---|---|
| Server name | `Salesforce MCP Server` |
| Server URL | 앞의 표에서 조직 유형에 맞는 MCP 엔드포인트 |
| Authentication | **OAuth 2.0** |
| Configuration type | **Manual** |
| Client ID | External Client App의 **Consumer Key** |
| Client secret | External Client App의 **Consumer Secret** |

에이전트가 서버를 언제 사용해야 하는지 알려 주는 설명을 입력합니다. 예를 들면 다음과 같습니다.

> 이 Salesforce MCP 서버를 사용하여 실시간 Salesforce CRM 데이터와 레코드를 처리하세요. 사용자가 계정, 연락처, 리드, 영업 기회, 사례 및 관련 CRM 데이터를 포함한 Salesforce 레코드를 찾거나, 조회하거나, 생성하거나, 업데이트하도록 요청할 때 사용하세요.

설명은 활성화하려는 도구에 맞게 작성하세요. 설명은 권한 부여 통제가 아닙니다. 도구 권한은 별도로 구성합니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/mcp-server-details.png' | relative_url }}" alt="Salesforce 엔드포인트와 수동 OAuth 구성이 입력된 Add MCP server 양식" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>서버 세부 정보를 입력하고 OAuth 2.0과 Manual 구성을 선택합니다. 클라이언트 자격 증명은 마스킹되어 있습니다.</figcaption>
</figure>

아래로 스크롤하여 엔드포인트 표의 **Authorization URL**, **Token URL**, **Refresh token URL** 및 공백으로 구분된 **Scopes**를 입력합니다.

여기에 표시된 Production / Developer Edition 구성에서 범위는 `mcp_api refresh_token`이며 두 토큰 필드 모두 `https://login.salesforce.com/services/oauth2/token`을 사용합니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/mcp-oauth-endpoints.png' | relative_url }}" alt="Salesforce 엔드포인트와 범위가 입력된 수동 OAuth 필드" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>OAuth 구성은 MCP 및 새로 고침 토큰 범위와 함께 Salesforce의 권한 부여 및 토큰 엔드포인트를 사용합니다.</figcaption>
</figure>

**Add**를 선택하여 서버 정의를 만듭니다. 최신 문서에서는 이 작업이 **Create**로 표시될 수 있습니다.

### 생성된 리디렉션 URL 복사

Copilot Studio에 **Save your redirect URL**이 표시됩니다. 화면에서 필드가 URL을 잘라 표시할 수 있으므로 **Copy**를 사용해 전체 URL을 복사하세요.

**아직 Next를 선택하지 마세요.** 연결을 만들기 전에 이 정확한 URL을 Salesforce에 등록해야 합니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/copy-redirect-url.png' | relative_url }}" alt="Copy가 강조 표시된 Save your redirect URL 화면" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>생성된 리디렉션 URL을 복사합니다. 이 스크린샷에서는 인스턴스별 부분이 가려져 있으므로 스크린샷의 예시를 복사하지 마세요.</figcaption>
</figure>

## 4. 콜백 설정 완료 및 로그인

**Salesforce Setup > External Client App Manager**로 돌아가 앱을 열고 **Settings** 탭에서 **Edit**을 선택합니다.

**OAuth Settings**를 펼치고 임시 **Callback URL**을 Copilot Studio에서 복사한 전체 리디렉션 URL로 바꿉니다. **Save**를 선택합니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/update-callback-url.png' | relative_url }}" alt="Copilot Studio 리디렉션 URL로 업데이트된 Salesforce 콜백 필드" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>자리 표시자를 자신의 Copilot Studio 리디렉션 URL로 교체하고 정확히 그대로 유지합니다.</figcaption>
</figure>

그런 다음 Copilot Studio로 돌아갑니다.

1. **Save your redirect URL**에서 **Next**를 선택합니다.
2. 새 연결을 만듭니다.
3. 사용할 Salesforce 계정으로 로그인하고 요청된 액세스를 승인합니다.
4. UI에 **Add to agent** 단계가 나타나면 완료합니다.

### 리디렉션 오류가 발생하는 경우

콜백이 일치하지 않으면 Salesforce에서 다음 오류를 반환할 수 있습니다.

```text
error=redirect_uri_mismatch&error_description=redirect_uri must match configuration
```

스키마, 경로 및 끝의 슬래시를 포함해 Salesforce 콜백과 Copilot Studio 리디렉션 URL을 **문자 하나하나 비교**하세요. Copilot Studio에 입력한 Consumer Key에 해당하는 External Client App을 편집했는지도 확인합니다.

> **Callback URL 업데이트가 항상 즉시 적용되는 것은 아닙니다.** URL이 정확히 일치하고 방금 변경 사항을 저장했다면, 구성이 잘못되었다고 판단하기 전에 업데이트된 리디렉션 URL이 적용되도록 **최대 30분**을 기다리세요. 이 테스트에서는 약 **10분** 후에 작동하기 시작했습니다. 실패한 로그인 창을 닫고 전파될 시간을 둔 후 다시 시도하세요. 참고로 Salesforce의 [External Client App 설정 가이드](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/create-external-client-app.html)는 새로 만든 앱의 사용 가능 시점까지 최대 30분이 걸릴 수 있다고 설명합니다.

오류 자체가 전파 지연이 원인이라는 증거는 아니므로 먼저 콜백과 클라이언트 자격 증명을 확인하세요.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/redirect-uri-mismatch.png' | relative_url }}" alt="redirect_uri_mismatch가 표시된 Salesforce 로그인 창" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>리디렉션 불일치로 연결을 만들 수 없습니다. 다시 시도하기 전에 저장된 콜백을 확인하세요.</figcaption>
</figure>

## 5. 검색된 도구 검토

인증에 성공하면 에이전트의 **Tools** 목록에서 MCP 서버를 엽니다.

**Edit tool** 패널에서 **Connection**이 연결되어 있는지 확인하고 **Tool permissions**를 검토합니다. 이 구성에서는 다음과 같은 도구가 노출되었습니다.

- **Get object schema**, **Get user info**, **Find**, **Soql query**
- **Get related records**, **List recent sobject records**
- **Create sobject record**, **Update sobject record** 및 관련 레코드 작업
- **Delete sobject record**, **Delete related record**

이 도구들은 [SObject All 도구 참조 문서](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/sobject-all.html)에 설명된 작업과 일치합니다.

이 실습에서는 먼저 읽기 및 스키마 도구를 활성화합니다. 제어된 쓰기 테스트에 필요한 생성/업데이트 도구만 활성화하고 삭제 도구는 비활성화된 상태로 둡니다. **Allow all**이 선택되어 있다면 개별 도구를 선택하기 전에 끄세요. **Done**을 선택하여 저장합니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/discovered-tools.png' | relative_url }}" alt="연결된 Salesforce MCP 서버와 검색된 도구가 표시된 Edit tool 패널" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>연결에 성공하면 SObject All 도구가 노출됩니다. 캡처된 구성에서는 Allow all이 활성화되어 있지만, 직접 테스트할 때는 권한을 좁히세요.</figcaption>
</figure>

호스팅 서비스 온보딩의 다른 예시는 [Jira 원격 MCP 실습](https://microsoft.github.io/mcscatblog/posts/atlassian-jira-remote-mcp-copilot-studio/)을 참조하세요. 이 실습은 다른 OAuth 등록 방식을 사용하므로 해당 인증 설정을 Salesforce에 재사용하지 마세요.

## 6. 읽기를 테스트한 다음 제어된 쓰기 수행

연결 상태를 확인하는 것도 유용하지만, 실제 테스트는 예상한 Salesforce 조직을 대상으로 작업이 성공하는지 확인하는 것입니다.

### 최근 영업 기회 읽기

에이전트의 **Preview** 창에서 다음을 시도해 보세요.

```text
List the latest 10 opportunities we have, ordered by created date.
Include the account, amount, stage, close date, and created date.
```

결과가 의도한 조직에 속하고 로그인한 사용자가 액세스할 수 있어야 하는 레코드인지 확인합니다.

### 테스트 영업 기회 업데이트

테스트 전용 레코드를 선택하고, 가급적 레코드 ID를 사용해 모호함 없이 식별합니다. 에이전트에게 단계와 마감일을 업데이트한 다음 메모를 추가하도록 요청합니다. 예를 들어 테스트 영업 기회로 바꿔 넣은 후 다음과 같이 요청합니다.

```text
Update the test opportunity "Contoso - MCP Validation" to Closed Won
and set its Close Date to today. Add a note saying:
"Controlled MCP validation: stage and close date updated."
```

위 이름은 예시일 뿐 실제로 존재한다고 기대해서는 안 됩니다. 쓰기를 허용하기 전에 의도한 레코드가 선택되었는지 확인하세요.

캡처된 실습에서는 영업 기회를 조회한 다음 **Microsoft - New Pilot**이라는 영업 기회의 단계와 마감일을 변경하고 메모를 추가했습니다. 이 스크린샷은 재현해야 할 비즈니스 결과가 아니라 해당 테스트 상호 작용을 보여 줍니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/opportunity-conversation.png' | relative_url }}" alt="영업 기회를 조회하고 업데이트를 확인하는 Copilot Studio 에이전트" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>원래 테스트 대화에서는 읽기 후 단계, 마감일 및 메모를 업데이트합니다.</figcaption>
</figure>

### Salesforce에서 결과 확인

에이전트의 확인 메시지만 보고 끝내지 마세요. Salesforce에서 영업 기회를 열고 다음을 확인합니다.

- **Stage**가 **Closed Won**입니다.
- **Close Date**가 의도한 날짜와 일치합니다.
- 새 메모가 올바른 영업 기회에 첨부되어 있습니다.
- **Last Modified By**에 예상한 Salesforce 사용자가 표시됩니다.

아래 스크린샷은 10월 13일 테스트를 캡처한 것입니다. 표시된 날짜는 테스트 날짜이며 직접 사용하는 레코드에 입력할 날짜가 아닙니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/verified-opportunity.png' | relative_url }}" alt="Closed Won, 업데이트된 마감일 및 첨부된 메모가 표시된 Salesforce 영업 기회" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>에이전트의 업데이트 후 영업 기회 레코드에서 단계, 마감일 및 첨부된 메모를 확인합니다.</figcaption>
</figure>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/salesforce-mcp-copilot-studio/verified-note.png' | relative_url }}" alt="테스트 대화에서 추가한 메모가 포함된 Salesforce 메모 레코드" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>메모 레코드에서 저장된 텍스트와 영업 기회와의 연결을 확인할 수 있습니다.</figcaption>
</figure>

> Salesforce 권한이 계속해서 접근 제어의 경계가 됩니다. 에이전트의 성공 메시지와 레코드의 Last Modified By 필드는 유용한 확인 수단이지만, 어느 쪽도 실제로 지원할 사용자 권한으로 테스트하는 것을 대신하지는 못합니다.

## 최종 확인 및 문제 해결

에이전트를 다른 테스터에게 넘기기 전에 다음을 확인하세요.

- SObject All이 **Active** 상태입니다.
- External Client App이 `mcp_api`와 `refresh_token`을 부여합니다.
- 콜백에 정확한 Copilot Studio 리디렉션 URL이 들어 있습니다.
- MCP 및 OAuth 엔드포인트가 조직 유형과 일치합니다.
- 인증에 성공하고 예상한 도구가 표시됩니다.
- 쓰기를 활성화하기 전에 읽기에 성공합니다.
- 제어된 쓰기를 Salesforce에서 검증합니다.
- 필요하지 않은 도구, 특히 삭제 도구가 비활성화되어 있습니다.

| 증상 | 확인할 사항 |
|---|---|
| `redirect_uri_mismatch` | 전체 콜백 및 리디렉션 URL을 비교하고 올바른 External Client App인지 확인한 뒤 저장하고 최근 변경 사항이 적용될 때까지 기다립니다. |
| 로그인 시 사용자를 인식하지 못함 | 조직 유형과 OAuth 호스트가 `login.salesforce.com` 또는 `test.salesforce.com` 중 올바른 것인지 확인합니다. |
| OAuth는 성공하지만 도구 호출 실패 | MCP 엔드포인트, 서버 활성화, 앱 정책 및 사용자의 Salesforce 권한을 확인합니다. |
| 도구가 표시되지 않음 | SObject All 엔드포인트와 Active 상태를 확인하고 연결 오류의 세부 정보를 검토합니다. |
| 토큰 만료 후 연결 실패 | 새로 고침 범위와 엔드포인트를 확인하고 Salesforce 토큰 정책을 검토합니다. 액세스가 취소되었거나 토큰이 만료되었다면 다시 인증합니다. |

핵심 순서는 간단합니다. **External Client App을 등록하고, SObject All을 활성화하고, 수동 OAuth를 구성하고, 정확한 콜백을 저장한 다음, 쓰기를 테스트하기 전에 읽기로 도구를 검증합니다.**

이 과정이 작동하면 에이전트가 채팅 요청에서 Salesforce의 검증된 변경까지 이어지는 경로를 확보합니다. 어떤 Salesforce 워크플로를 먼저 연결하시겠습니까? 또 어떤 도구는 의도적으로 비활성화해 두시겠습니까?
