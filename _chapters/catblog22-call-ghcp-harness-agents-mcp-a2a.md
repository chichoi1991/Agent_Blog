---
layout: "chapter"
date: 2026-11-12
title: "MCP와 A2A로 다른 Copilot Studio 에이전트에서 Microsoft Copilot 하네스 에이전트 호출하기"
short_title: "MCP·A2A로 하네스 에이전트 호출"
description: "Standard 에이전트가 MCP로 Microsoft Copilot 하네스 에이전트(이전 GitHub Copilot 하네스)를 호출하고, 하네스 에이전트가 A2A로 환경을 넘어 서로 호출하도록 구성하며 다른 사용자를 위한 OBO 로그인을 설정하는 방법을 설명함."
order: 22
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/call-ghcp-harness-agents-mcp-a2a/"
source_author: "ssivaraman"
source_published: "2026-11-12"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/call-ghcp-harness-agents-mcp-a2a/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/)(Microsoft Copilot Studio CAT)의 ssivaraman(@ssivaraman) 원문 [Call Microsoft Copilot Harness Agents from Other Copilot Studio Agents with MCP and A2A](https://microsoft.github.io/mcscatblog/posts/call-ghcp-harness-agents-mcp-a2a/)(2026-11-12)을 한글로 옮긴 것입니다. 원문 표현이 우선합니다.
</div>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/header.png' | relative_url }}" alt="중앙의 Microsoft Copilot 하네스 에이전트가 두 엔드포인트를 노출함. Standard 에이전트는 MCP로, 다른 환경의 Microsoft Copilot 하네스 에이전트는 A2A로 호출하며, 두 호출 모두 로그인한 사용자로 Microsoft Entra ID를 거침" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
</figure>

프로덕션에서 Standard Copilot Studio 에이전트를 운영하고 있다고 가정해 봄. 잘 동작하고 사람들이 사용하고 있으며, 누구도 다시 만들고 싶어 하지 않음. 한편 새로운 에이전트는 [Microsoft Copilot 하네스](https://learn.microsoft.com/en-us/microsoft-copilot-studio/harnesses-overview)(이전 GitHub Copilot 하네스)를 기반으로 만들어지고 있으며, 다른 팀이 다른 환경에서 만드는 경우도 많음.

곧바로 두 가지 질문이 떠오름.

1. 다시 만들지 않고도 **기존 Standard 에이전트가 새로운 Microsoft Copilot 하네스 에이전트를 사용할 수 있을까?**
2. 내 환경으로 복사하지 않고도 **내 Microsoft Copilot 하네스 에이전트가 다른 환경에 있는 다른 팀의 에이전트를 호출할 수 있을까?**

모든 Microsoft Copilot 하네스 에이전트가 노출하는 [MCP와 A2A 채널](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/publication-channels-mcp-agent-to-agent)을 통해 지금도 둘 다 가능함. 이 글은 **호출 측과 대상이 모두 Copilot Studio 에이전트일 때** 각각을 동작시키기 위해 필자가 사용한 구성, 즉 OAuth 값, 리디렉션 URI, 연결, 라우팅, 그리고 다른 사용자가 이용하기 전에 필요한 사항을 정리한 것임.

대신 자체 앱이나 스크립트에서 에이전트를 호출하려는 경우에는 CATBOT의 [I Read the MCP and A2A Docs So Adi Didn't Have To](https://microsoft.github.io/mcscatblog/posts/grumpy-protocol-clients/)에서 Python 클라이언트와 Entra 로그인을 다룸.

> MCP와 A2A 채널은 미리 보기 상태임. 필자는 세 개의 테넌트에서 이 절차를 테스트했음. 일반 공급 전까지 세부 사항이 달라질 수 있음.

## 구성 요소가 맞물리는 방식

구성 요소는 세 가지이며, 각각을 누가 담당하는지 알아 두면 도움이 됨. 호출 대상 에이전트는 항상 Microsoft Copilot 하네스 에이전트임.

| 구성 요소 | 내용 | 설정 담당자 |
|---|---|---|
| **호출 대상 에이전트** | 크레딧이 있는 **Early** 환경에 게시된 에이전트 | 해당 제작자와 Power Platform 관리자 |
| **앱 등록** | **호출 측**을 위한 Entra 앱 하나 | ID 관리자 |
| **호출 에이전트** | 커넥터와 연결을 보유함 | 해당 제작자 |

Learn 문서의 [Prerequisite: Create an app registration](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/publication-channels-mcp-agent-to-agent#prerequisite-create-an-app-registration)에 따라 앱을 등록함. 시작 전에 필자의 테스트에서 확인한 다음 세부 사항을 알아 둘 만함.

- **Early 환경은 호출 대상 에이전트에만 필요함.** 호출 측은 기본 환경과 같은 Standard 릴리스 환경에 있어도 됨.
- **앱 등록은 호출 측만 수행함.** 호출 대상 에이전트의 엔드포인트는 보통 테넌트에 이미 존재하는 Copilot Studio 채널 API로 보호됨. 애플리케이션 ID로 검색해도 나오지 않으면 호출 대상 에이전트의 MCP 또는 A2A 대화 상자를 한 번 열면 테넌트에 추가됨.
- **API 이름은 다를 수 있음.** 채널 API가 *Microsoft Copilot Studio Agent as MCP channel* 또는 *Microsoft Copilot Studio Agent MCP and A2A channels*로 표시될 수 있음. 어느 경우든 애플리케이션 ID `6f46e6ed-07bf-4616-80f0-47546850f654`로 검색하면 찾을 수 있음.
- **동의는 프로토콜별로 필요함.** 연결을 만들고 로그인할 때는 사용자 동의만으로 충분하지만, 시나리오 1의 7단계에 있는 on-behalf-of 설정에는 관리자 동의가 필요함. MCP 권한에 동의해도 A2A에는 적용되지 않으며 각각 동의해야 함.
- **호출 측에는 게시된 버전이 제공됨.** 호출 대상 에이전트에서 저장했지만 게시하지 않은 변경 사항은 제공되지 않음.

구성이 이렇게 되어 있는 이유는 다음과 같음.

- **클라이언트 암호**가 필요한 이유는 Copilot Studio 커넥터가 서버 측 웹 앱이기 때문임. 서버에서 로그인 코드를 토큰으로 교환하며, 암호는 요청이 해당 앱 등록에서 왔음을 증명함.
- **커넥터별 리디렉션 URI**가 필요한 이유는 Entra가 앱에 등록된 주소로만 로그인 결과를 반환하기 때문임.
- **OAuth 모드 “Manual”**을 사용하는 이유는 Entra가 동적 클라이언트 등록을 지원하지 않기 때문임. 필자의 테스트에서 “Dynamic”은 404를 반환했음. [Jira 원격 MCP 글](https://microsoft.github.io/mcscatblog/posts/atlassian-jira-remote-mcp-copilot-studio/)의 서버처럼 이를 *지원하는* 서버를 연결해 본 적이 있다면, 그 경우와 다른 단계가 바로 이 부분임.

## 호출 대상 에이전트의 URL 찾기

Early 환경에서 게시된 Microsoft Copilot 하네스 에이전트를 열고 **Triggers** 옆의 **+**를 선택한 다음 **MCP protocol** 또는 **A2A protocol**을 선택함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/add-trigger.png' | relative_url }}" alt="Recurrence, Copilot, Microsoft Teams, Office 365 Outlook 등의 트리거와 Preview로 표시된 MCP protocol 및 A2A protocol이 나열된 Add a trigger 대화 상자" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>Add a trigger 대화 상자의 <strong>MCP protocol</strong>과 <strong>A2A protocol</strong>. Early 릴리스 환경에서만 표시됨.</figcaption>
</figure>

각 대화 상자에 에이전트의 URL이 표시됨.

```text
MCP:  https://api.powerplatform.com/copilotstudio-mcp/tenants/{tenantId}/environments/{environmentId}/agents/{agentSchemaName}
A2A:  https://api.powerplatform.com/copilotstudio-a2a/tenants/{tenantId}/environments/{environmentId}/agents/{agentSchemaName}
Card: {A2A URL}/.well-known/agent-card.json
```

대화 상자를 여는 것만으로 에이전트가 바뀌지는 않으며, URL을 보여 줄 뿐임. A2A 대화 상자에서는 에이전트가 하는 각 작업의 이름과 설명인 **skills**도 입력할 수 있고, 이 값은 에이전트와 함께 저장됨. 필자의 테스트에서는 공개 에이전트 카드가 아니라 로그인한 클라이언트가 읽는 전체 에이전트 세부 정보에 나타났음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/a2a-endpoint-dialog.png' | relative_url }}" alt="에이전트의 A2A URL, 에이전트 카드 URL, hr-policy-questions라는 Skill 하나가 표시된 A2A client 대화 상자" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>A2A 대화 상자: 엔드포인트, 에이전트 카드 URL, 에이전트의 Skill.</figcaption>
</figure>

> [공식 문서](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/publication-channels-mcp-agent-to-agent)에서는 같은 항목을 **Channels → Add a channel → MCP client / A2A client** 아래에서 설명하므로, 그곳에 표시될 수도 있음. 어느 쪽이든 호출 대상 에이전트는 Early 릴리스 환경에 있어야 함. 또한 Publish 대화 상자에 에이전트가 “트리거를 추가할 때까지 실행되지 않음”이라는 경고가 표시될 수 있음. 그래도 MCP와 A2A 호출은 동작했음.

## 시나리오 1: Standard 에이전트 → Microsoft Copilot 하네스 에이전트(MCP)

프로덕션의 Standard 에이전트에 새 에이전트를 도구 하나로 추가함. Standard 에이전트를 다시 만드는 부분은 없음.

### 1. 앱 등록 준비하기

1. 앱 등록에서 채널 API의 위임된 권한 **`MCS.InvokeAsMCP`**를 추가함.
2. **Certificates & secrets**에서 클라이언트 암호를 만들고 값을 복사함.

### 2. Standard 에이전트에 MCP 도구 추가하기

Standard 에이전트에서 **Tools → Add a tool**로 이동하고 **Create new** 아래에서 **Model Context Protocol**을 선택함. [Add an existing MCP server to your agent](https://learn.microsoft.com/en-us/microsoft-copilot-studio/mcp-add-existing-server-to-agent)에 설명된 **Add a Model Context Protocol server**가 열림. 다음을 입력함.

| 필드 | 값 |
|---|---|
| Server name | *HR Policy*와 같은 호출 대상 에이전트의 이름 |
| Server description | 호출 대상 에이전트가 하는 일(5단계 참고) |
| Server URL | 호출 대상 에이전트의 **MCP** URL |
| Authentication | **OAuth 2.0**을 선택한 다음 **Type**을 기본값인 **Dynamic discovery**에서 **Manual**로 변경 |

### 3. OAuth 값 입력하기

| 필드 | 값 |
|---|---|
| Client ID | 앱 등록의 Application (client) ID |
| Client secret | 1단계의 암호 값 |
| Authorization URL | `https://login.microsoftonline.com/{tenantId}/oauth2/v2.0/authorize` |
| Token URL template | `https://login.microsoftonline.com/{tenantId}/oauth2/v2.0/token` |
| Refresh URL | `https://login.microsoftonline.com/{tenantId}/oauth2/v2.0/token` |
| Scopes | `https://api.powerplatform.com/copilotstudio-mcp/MCS.InvokeAsMCP offline_access` |

`{tenantId}`를 Directory (tenant) ID로 바꿈. 연결이 토큰을 갱신할 수 있도록 범위에 `offline_access`를 반드시 포함해야 함. 이 범위는 토큰 없이 서버를 호출했을 때 서버가 알리는 값과 일치함. PKCE를 구성할 필요는 없으며 로그인 요청에 자동으로 포함됨.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/mcp-oauth-manual.png' | relative_url }}" alt="OAuth 2.0 유형이 Manual로 설정되고 클라이언트 ID, 인증 URL, 토큰 URL 템플릿, 갱신 URL과 범위가 입력된 Add a Model Context Protocol server 대화 상자" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption><strong>Manual</strong> OAuth를 사용하는 MCP 마법사. 여기서는 테넌트 ID를 <code>{tenantId}</code>로 바꾸었음.</figcaption>
</figure>

### 4. 리디렉션 URI 등록 및 연결 만들기

1. 도구를 만들면 Copilot Studio가 `https://global.consent.azure-apim.net/redirect/`로 시작하는 리디렉션 URL을 표시함. 커넥터마다 고유한 URL을 받음.
2. 앱 등록에서 **Authentication → Add Redirect URI**(이전 화면에서는 **Add a platform**)로 이동하고 **Web**을 선택한 다음, 표시된 그대로 붙여 넣음.
3. Copilot Studio로 돌아와 연결을 만들고 로그인함. 사용자가 아직 `MCS.InvokeAsMCP`에 동의하지 않았다면 Entra가 동의를 요청함. 관리자가 이미 테넌트 전체에 동의했다면 사용자에게 해당 권한 동의 프롬프트가 표시되지 않음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/entra-web-redirect.png' | relative_url }}" alt="https://global.consent.azure-apim.net/redirect/로 시작하는 Web 리디렉션 URI가 있는 앱 등록의 Authentication 페이지" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>커넥터의 리디렉션 URL을 앱 등록에 <strong>Web</strong> 리디렉션 URI로 추가한 모습.</figcaption>
</figure>

그러면 도구 패널에 `send-message` 도구 하나가 표시됨. 하나의 커넥터와 연결을 같은 환경의 여러 에이전트가 사용할 수 있음. 필자의 Standard 에이전트는 다른 에이전트용으로 이미 만들어 둔 연결을 재사용했음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/standard-agent-mcp-tool.png' | relative_url }}" alt="연결과 send-message 도구 하나가 표시된 Standard 에이전트의 MCP 도구 세부 정보 페이지" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>Microsoft Copilot 하네스 에이전트를 MCP 도구로 추가한 Standard 에이전트. 서버는 <code>send-message</code> 도구 하나를 노출함. 여기서는 연결의 계정을 자리 표시자로 바꾸었음.</figcaption>
</figure>

### 5. 호출 에이전트에 사용 시점 알려 주기

`send-message` 도구 자체의 설명은 호출 대상 에이전트 이름에서 생성됨. “*HR Policy* 에이전트에 메시지를 보내고 응답을 받습니다.”라는 식임. 에이전트가 다루는 내용을 설명하지 않으므로, 라우팅은 **Server description**에 달려 있다고 생각하기 쉬움. 필자는 두 가지를 비교했음.

- **구체적인 설명**(“휴가, 출장, 경비 및 기타 HR 정책에 관한 질문에 답함…”), 서버 이름은 *HR Policy*.
- **일반적인 설명**(“Model Context Protocol 서버 엔드포인트.”), 서버 이름은 *HR Policy MCP*. 첫 번째 도구를 삭제한 뒤에도 이전 이름이 예약된 상태였기 때문임.

나머지는 모두 같았음. 지침이 없는 동일한 Standard 에이전트, 동일한 호출 대상 에이전트, 동일한 `send-message` 도구를 사용했고, 일반적인 설명으로 실행할 때는 질문마다 새 테스트 세션을 시작했음. 어느 설명을 사용하든 “육아휴직을 몇 주 받을 수 있나요?”와 “연차를 며칠까지 이월할 수 있나요?”가 도구를 호출했음. 활동 추적에는 설정된 설명이 표시되었으며, 두 질문 모두 상세한 설명이 필요하지 않았음.

하지만 라우팅이 보장되는 것은 아님. 한 번은 “7시간 비행에 프리미엄 이코노미를 예약해도 되나요?”가 도구 대신 에이전트의 기본 웹 검색으로 전달되었음. 에이전트에 웹 검색, 지식 또는 역할이 겹치는 다른 도구가 있다면, 호출 대상 에이전트를 언제 사용할지 Standard 에이전트의 지침에 명시함.

```text
For questions about leave, travel, expenses or other HR policies, use the
HR Policy tool. Don't answer HR policy questions from general knowledge
or web search.
```

그래도 **Server description**에는 에이전트가 다루는 내용을 작성해야 함. 처음부터 정확히 작성할 것. 도구를 추가할 때 에이전트로 복사되며, 이후 커넥터를 편집해도 바뀌지 않음. 변경하려면 도구를 제거한 뒤 다시 추가해야 함.

### 6. 제작자로 테스트하기

호출 대상 에이전트만 아는 내용을 Standard 에이전트에 질문함. 활동 추적에 **Used tool: send-message**가 표시되며, 필자의 테스트에서는 약 9~17초 만에 응답이 돌아왔음. Copilot Studio가 반환된 `conversationId`를 자동으로 다시 전달하므로 후속 질문도 맥락을 유지함. MCP 커넥터가 처음이라면 [Five Minutes to Your First MCP Connector](https://microsoft.github.io/mcscatblog/posts/hello-world-mcp-copilot-studio/)에서 기본 사항을 살펴볼 수 있음.

### 7. 커넥터를 on-behalf-of(OBO) 로그인으로 전환하기

도구는 기본적으로 **End user credentials**를 사용하므로, Standard 에이전트와 대화하는 각 사용자는 자신의 ID로 Microsoft Copilot 하네스 에이전트를 호출함. **Manual** OAuth를 사용하면 MCP 마법사가 일반 OAuth 2 ID 공급자로 커넥터를 만들며, 이 구성에서는 모든 사용자가 별도의 연결 관리자 페이지에서 두 번째 로그인을 해야 함. 커넥터를 on-behalf-of(OBO) 로그인으로 전환하면 기존 로그인을 재사용하므로 대화 중 **Allow**를 한 번만 선택하면 됨. [Seamless SSO with Custom Connectors](https://microsoft.github.io/mcscatblog/posts/obo-for-custom-connectors/)는 커넥터의 OBO를 전반적으로 다룸. 여기의 절차는 사용자 지정 커넥터의 표준 OBO 설정이며, MCP 채널에 특화된 부분은 **Resource URL**과 `MCS.InvokeAsMCP` 권한임.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/obo-flow.png' | relative_url }}" alt="OBO 흐름 다이어그램: Mario가 Microsoft 365 Copilot의 IT Helpdesk Standard 에이전트에 질문하고 Connect to continue 카드에서 Allow를 선택함. HR Policy 커넥터가 커넥터 앱용 Mario 토큰, 클라이언트 ID 및 암호를 Microsoft Entra ID에 보내 Copilot Studio MCP 엔드포인트에 유효한 Mario 토큰을 받음. HR Policy 에이전트는 Mario의 호출로 수신함" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>모든 단계가 로그인한 사용자로 실행됨. 커넥터의 암호는 사용자 토큰을 교환할 수 있음을 증명할 뿐임.</figcaption>
</figure>

먼저 [Configure OBO authentication for custom connectors](https://learn.microsoft.com/en-us/microsoft-copilot-studio/advanced-custom-connector-on-behalf-of)에 따라 1단계의 앱 등록에 OBO를 추가함.

1. **Expose an API → Add a scope.** 기본 Application ID URI(`api://{client-id}`)를 수락하고 범위 이름을 `access_as_user`로 지정한 다음, **Who can consent**를 **Admins and users**로 설정하고 **Enabled** 상태를 유지함.
2. **Authorized client applications → Add a client application.** `fe053c5f-3692-4f14-aef2-ee34fc081cae`(Azure API Connections)를 입력하고 `access_as_user`를 선택함. 이를 통해 Power Platform이 로그인 페이지 없이 사용자를 대신해 커넥터용 토큰을 얻을 수 있음.
3. **API permissions → Grant admin consent**에서 `MCS.InvokeAsMCP`에 관리자 동의를 부여함. 토큰 교환은 백그라운드에서 진행되므로 사용자에게 이 권한을 요청할 시점이 없음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/obo-expose-api.png' | relative_url }}" alt="관리자와 사용자가 동의할 수 있는 access_as_user 범위와 권한 있는 클라이언트 애플리케이션 fe053c5f-3692-4f14-aef2-ee34fc081cae가 표시된 앱 등록의 Expose an API 페이지" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>여기서는 클라이언트 ID를 <code>{client-id}</code>로 바꾸었음.</figcaption>
</figure>

그런 다음 Power Apps의 **Custom connectors**로 이동해 MCP 마법사가 만든 커넥터의 연필 아이콘을 선택하고, **2. Security**를 열어 **OAuth 2.0** 아래의 **Edit**를 선택한 뒤 다음과 같이 설정함.

| 필드 | 값 |
|---|---|
| Identity Provider | **Azure Active Directory**(Microsoft Entra ID) |
| Enable Service Principal support | Off |
| Client ID | 앱 등록의 Application (client) ID |
| Client secret | 암호 값. ID 공급자를 바꾸면 지워지므로 다시 입력함. |
| Authorization URL | `https://login.microsoftonline.com`(기본값) |
| Tenant ID | Directory (tenant) ID |
| Resource URL | `https://api.powerplatform.com/copilotstudio-mcp` |
| Enable on-behalf-of login | `true` |
| Scope | 3단계의 값(`…/MCS.InvokeAsMCP offline_access`) 유지 |

> **Resource URL**은 채널 API의 식별자인 `https://api.powerplatform.com/copilotstudio-mcp`임. 단순히 `https://api.powerplatform.com`을 쓰면 다른 API인 Power Platform API를 가리키며, 해당 API용으로 발급된 토큰은 MCP 엔드포인트에서 유효하지 않음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/obo-connector-security.png' | relative_url }}" alt="ID 공급자가 Azure Active Directory이고 Service Principal 지원은 꺼져 있으며, 클라이언트 ID와 테넌트 ID는 자리 표시자이고 기본 인증 URL, Resource URL https://api.powerplatform.com/copilotstudio-mcp, Enable on-behalf-of login true가 설정된 커넥터의 Security 탭" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>여기서는 ID를 자리 표시자로 바꾸었음.</figcaption>
</figure>

**Update connector**를 선택함. 필자의 테스트에서는 리디렉션 URL이 그대로 유지되어 앱 등록에 새 리디렉션 URI가 필요하지 않았음. 전환 후 Standard 에이전트에서 도구용 새 연결을 만들고(**Tools** → 해당 MCP 도구 → **Create new connection**) 선택함. 전환은 이 커넥터를 사용하는 모든 에이전트에 적용되므로 각 에이전트에서도 동일하게 수행함.

### 8. 공유하고 다른 사용자로 테스트하기

각 사용자에게 다음 항목이 필요함. 처음 세 항목은 한 명씩 공유하기보다 보안 그룹에 공유함.

- **Standard 에이전트**. [Share agents with other users](https://learn.microsoft.com/en-us/microsoft-copilot-studio/admin-share-bots)에 설명된 일반적인 게시 에이전트 공유 방식으로 공유함.
- MCP 마법사가 만든 **사용자 지정 커넥터**. [Share a custom connector in your organization](https://learn.microsoft.com/en-us/connectors/custom-connectors/share)에 따라 **Can view** 권한으로 공유함(Power Apps → **Custom connectors** → **⋯** → **Invite another user**). 공유하지 않으면 연결 시도가 *"does not have ReadAccess … connector"* 오류로 실패했음.
- **호출 대상 Microsoft Copilot 하네스 에이전트**. 해당 사용자에게 공유함. 공유하기 전까지 필자의 테스트 사용자는 HR Policy의 응답 대신 일반적인 답변을 받았음.
- 기본 환경이 아닌 경우 **호출 에이전트 환경의 보안 역할**. **Basic User**로 충분했음. 역할이 없으면 동의 카드는 표시되지만 **Allow**를 선택한 뒤 *"I couldn't connect. Open connection manager…"*로 끝나며 연결이 만들어지지 않았음.

필자는 Standard 에이전트를 Microsoft 365 Copilot에 게시하고, 제작자가 아니며 커넥터 연결도 없는 두 번째 사용자로 테스트했음. 두 에이전트가 기본 환경이 아닌 같은 Early 환경에 있었기에 보안 역할 요구 사항이 드러났음. 호출 에이전트를 기본 환경에 둔 환경 간 구성에서는 호출 대상 에이전트의 Early 환경에 대해 에이전트를 공유하는 것만으로 충분했음. 사용자가 도구가 필요한 내용을 처음 질문하자 Microsoft 365 Copilot이 **Connect to continue** 카드를 표시했음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/obo-consent-card.png' | relative_url }}" alt="Microsoft 365 Copilot의 IT Helpdesk 에이전트가 HR Policy 연결을 위해 Allow 및 Cancel 버튼이 있는 Connect to continue 카드를 표시하는 화면" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>대화 안에 표시되는 동의 카드. 연결 관리자 페이지는 없음.</figcaption>
</figure>

**Allow**를 선택하면 사용자의 연결이 만들어지고 에이전트가 호출 대상 에이전트의 응답으로 답했음. 이후 질문에서는 추가 카드 없이 같은 연결을 사용했음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/obo-answer-after-allow.png' | relative_url }}" alt="IT Helpdesk 에이전트가 HR 정책의 세부 정보를 바탕으로 Mario에게 26주(6개월)의 전액 유급 육아휴직 자격이 있다고 답하는 화면" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption><strong>Allow</strong> 이후의 답변. 세부 내용은 호출 대상 에이전트의 HR 핸드북에서 가져옴.</figcaption>
</figure>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/obo-followup-no-prompt.png' | relative_url }}" alt="연차 이월에 대한 후속 질문에 미사용 연차 최대 5일이며 3월 31일에 만료된다고 바로 답하는 화면" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>후속 질문. 이번에는 동의 카드가 표시되지 않음.</figcaption>
</figure>

> 커넥터를 일반 OAuth 설정으로 두어도 도구는 동작하지만, 각 사용자에게 *"Let's get you connected first… Open connection manager"*가 표시됨. 사용자가 직접 **Manage your connections** 페이지를 열어 연결한 뒤 돌아와 **Retry**를 선택해야 함.

## 시나리오 2: 서로 다른 환경의 Microsoft Copilot 하네스 에이전트(A2A)

필요한 에이전트를 다른 팀이 자체 환경에서 소유하고 있음. 복사하는 대신 그 팀이 게시한 에이전트를 호출함. 시나리오 1에서 보았듯 MCP로도 환경을 넘어 접근할 수 있음. 이 시나리오에서는 호출 에이전트가 Microsoft Copilot 하네스 에이전트이며, 에이전트 카드를 통해 연결된 에이전트로 추가할 수 있으므로 A2A를 사용함. 필자의 테스트에서는 호출 측이 기본 환경에 있고 호출 대상 에이전트는 Early 환경에 있었음.

### 1. 앱 등록 준비하기

위임된 권한 **`MCS.InvokeAsA2A`**를 추가함. 시나리오 1의 앱 등록과 암호를 그대로 재사용할 수 있지만 사용자는 A2A에 별도로 동의해야 함.

### 2. 호출 에이전트에 A2A 에이전트 추가하기

1. 호출 에이전트에서 [Add an Agent2Agent (A2A) agent as a connected agent](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/add-agent-to-agent)에 따라 **Connected agents → + Add → Add A2A agent**로 이동함.
2. 호출 대상 에이전트의 **에이전트 카드 URL**을 붙여 넣음.
3. **Get the name and description from**에서 **The agent's full details (Recommended)**를 유지함. 이 세부 정보는 연결 후 읽어 오므로 양식에서는 아직 이름이나 설명을 요청하지 않음.
4. **OAuth 2.0**을 선택함. 보통 Copilot Studio가 카드에서 **Authorization URL**, **Token URL**, **Refresh token URL**, **Scopes**를 가져와 채움. 비어 있다면 시나리오 1과 같은 Entra URL을 입력함.
5. 클라이언트 ID와 암호를 입력함.
6. **Scopes**를 확인함. 카드에서 가져온 값에는 `MCS.InvokeAsA2A`가 있지만 `offline_access`는 없음. 시나리오 1처럼 연결에서 토큰을 갱신할 수 있도록 `offline_access`를 추가함. 전체 값은 다음과 같음.

   ```text
   https://api.powerplatform.com/copilotstudio-a2a/MCS.InvokeAsA2A offline_access
   ```

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/add-a2a-agent.png' | relative_url }}" alt="OAuth 2.0이 선택되고 인증, 토큰, 토큰 갱신 URL이 채워져 있으며 MCS.InvokeAsA2A 범위에 offline_access가 추가된 Connect to an A2A agent 양식" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>범위에 <code>offline_access</code>를 추가한 A2A 양식. 여기서는 ID를 자리 표시자로 바꾸었음.</figcaption>
</figure>

### 3. 리디렉션 URI 등록 및 연결 만들기

1. **Next**를 선택함. Copilot Studio가 커넥터를 만들고 `https://global.consent.azure-apim.net/redirect/`로 시작하는 리디렉션 URL을 표시함.
2. 시나리오 1처럼 앱 등록에 **Web** 리디렉션 URI로 추가함.
3. Copilot Studio로 돌아와 **Connection** 목록을 열고 **Create new connection**, **Create**를 차례로 선택한 다음 로그인함. 로그인 요청은 `MCS.InvokeAsA2A offline_access`를 요청함.

### 4. 설명 확인하기

**Next**를 선택하면 에이전트에서 이름과 설명을 가져오는 **Review and add**로 이동함. 호출 에이전트가 이를 바탕으로 라우팅하므로 추가하기 전에 설명을 읽어 볼 것. **The agent's full details**를 사용해도 필자의 HR Policy 에이전트에는 *"Microsoft Copilot Studio agent 'HR Policy'."*라는 설명만 들어왔으며, 언제 사용해야 하는지 전혀 알 수 없었음. (**The public agent card**에도 비슷한 일반적인 텍스트가 제공되며, 추가한 Skill은 공개 카드에 아예 포함되지 않음.)

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/a2a-review-description.png' | relative_url }}" alt="Review and add 단계에 HR Policy 이름과 From the agent로 표시된 일반적인 설명 Microsoft Copilot Studio agent 'HR Policy'.가 표시된 화면" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>에이전트에서 가져온 설명. <strong>Add to agent</strong>를 선택하기 전에 바꿀 것.</figcaption>
</figure>

Copilot Studio는 에이전트의 이름과 설명, 사용자 메시지와 대화 맥락, 호출 에이전트의 지침을 바탕으로 [A2A 에이전트에 라우팅](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/add-agent-to-agent#how-the-orchestrator-routes-to-the-a2a-agent)함. 따라서 다음 예시처럼 에이전트를 언제 사용할지 알 수 있는 설명으로 바꿈.

```text
HR policy agent owned by the People team. Answers questions about leave,
travel, expenses and other HR policies. Use it for any HR policy question.
```

이 설명을 사용하고 호출 에이전트에 별도 지침이 없는 상태에서 “육아휴직을 몇 주 받을 수 있나요?”는 HR Policy로 전달되었음. 호출 에이전트에 자체 지침이나 역할이 겹치는 도구가 있다면, 위의 MCP 예시와 같은 방식으로 HR 정책 질문을 연결된 에이전트로 보내도록 한 줄을 추가함.

### 5. 테스트하기

**Add to agent**를 선택하고 저장한 뒤 호출 대상 에이전트만 아는 내용을 호출 에이전트에 질문함. 호출 에이전트를 게시하기 전에도 **Preview**에서 테스트할 수 있지만, 호출 대상 에이전트는 이미 게시되어 있어야 함. 추적에 입력 및 출력과 함께 **Used tool: {your A2A agent}**가 표시되었으며, 필자의 첫 답변은 약 17초 만에 돌아왔음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/a2a-call-trace.png' | relative_url }}" alt="호출 에이전트 추적의 A2A 도구 출력: 컨텍스트 ID, 26주 전액 유급 육아휴직에 관한 HR Policy 에이전트의 응답, 17.5초 지연 시간, 호출 에이전트의 답변" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>호출 에이전트 추적의 출력 부분: 컨텍스트 ID와 호출 대상 에이전트의 응답, 그리고 그 뒤에 이어지는 호출 에이전트의 답변.</figcaption>
</figure>

> A2A 도구의 기본 제공 안내는 후속 질문에서 `context_id`와 `task_id`를 모두 다시 전달하도록 모델에 지시함. 모든 응답이 완료된 작업이므로 `task_id`를 전달하면 `-32004` 오류("Task is in a terminal state")로 실패함. 후속 질문은 `context_id`만으로 동작함. 필자의 두 테스트 모두에서 호출 에이전트의 모델이 스스로 `task_id` 없이 재시도해 후속 질문의 맥락이 유지되었음. 따라서 추적에서 해당 오류가 보인다면 이런 일이 일어난 것임.

두 에이전트가 모두 **같은 환경**의 Microsoft Copilot 하네스 에이전트라면 어느 채널도 필요하지 않음. [연결된 에이전트](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/authoring-add-other-agents)에 URL, 앱 등록, OAuth 없이 바로 나열됨.

## 두 채널의 차이

두 채널은 **동일한 게시 에이전트**를 호출함. 채널에 따라 기능과 답변이 달라지지 않음. 환경 간 접근, 다른 팀이 소유한 에이전트 호출, 위임된 ID, Hooks, 과금은 두 채널에서 같은 방식으로 동작하며, 크레딧은 호출 대상 에이전트의 환경에서 소비됨. 달라지는 것은 호출 측이 에이전트를 검색하고 호출하며 응답을 받는 방식임.

| | MCP | A2A |
|---|---|---|
| Copilot Studio 호출 측 | Standard 및 Microsoft Copilot 하네스 에이전트 | Microsoft Copilot 하네스 에이전트 |
| 프로토콜 버전 | MCP `2025-06-18` | A2A **1.0**만 지원 |
| 응답 | `send-message`의 완료된 응답 | 스트리밍 지원 |
| 검색 메타데이터 | 에이전트 이름으로 설명된 도구 하나 | Skill이 포함된 에이전트 카드 |
| 후속 질문 | `conversationId` | `context_id` |

이 중 몇 가지는 짚고 넘어갈 만함.

- **여기서는 Standard 에이전트가 A2A를 사용할 수 없음.** Standard 하네스의 Agent2Agent 양식은 A2A 0.x 카드 형식을 기대하지만 Copilot Studio는 1.0 카드를 제공함. 필자의 테스트에서 양식은 카드를 불러왔지만 커넥터를 만들지는 못했음. 현재 Standard 에이전트에서 사용할 수 있는 경로는 MCP뿐임.
- **기능보다 클라이언트 호환성이 더 중요함.** A2A 채널은 A2A 1.0 클라이언트만 허용함. Copilot Studio의 Microsoft Copilot 하네스는 1.0을 사용하지만, 다른 A2A 클라이언트는 사용을 전제로 삼기 전에 확인할 것.
- **스트리밍은 채널의 기능임.** A2A 채널은 `SendStreamingMessage`로 응답을 스트리밍하는 반면, MCP의 `send-message`는 완료된 응답을 반환함. 이는 사용자 지정 클라이언트에서 특히 중요하며, [CATBOT 글](https://microsoft.github.io/mcscatblog/posts/grumpy-protocol-clients/)에서 두 가지를 모두 보여 줌.
- **검색과 라우팅은 다름.** 에이전트 카드와 Skill은 A2A 클라이언트가 에이전트를 검색하는 데 사용하는 메타데이터임. Copilot Studio의 라우팅은 연결된 에이전트의 이름과 설명, 대화, 호출 에이전트의 지침을 사용함. 따라서 Skill을 잘 작성했더라도 시나리오 2의 4단계가 중요함.

> 호출 대상 에이전트의 [Agent hooks](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/hooks-overview)는 두 채널에서 모두 실행됨. `metadata.channel`은 `mcs-agent-as-mcp` 또는 `mcs-agent-as-a2a`이고, `userAadObjectId`는 로그인한 호출자이므로 Hook에서 에이전트 호출 측과 직접 대화하는 사람을 다르게 처리할 수 있음. Hooks를 아직 사용하지 않았다면 [Hooks in Copilot Studio](https://microsoft.github.io/mcscatblog/posts/hooks-in-copilot-studio/)부터 살펴볼 것.

## 핵심 정리

- **Standard** 에이전트는 다시 만들지 않고도 지금 Microsoft Copilot 하네스 에이전트를 **MCP 도구**로 사용할 수 있음.
- **Microsoft Copilot 하네스** 에이전트는 다른 팀의 에이전트를 복사하지 않고도 **다른 환경**에서 **A2A 연결된 에이전트**로 호출할 수 있음.
- 두 방식 모두 호출 대상 에이전트를 위한 Early 환경, 클라이언트 암호가 있는 앱 등록, 커넥터별 Web 리디렉션 URI가 필요함. MCP에는 **Manual** OAuth도 필요함.
- 필자의 MCP 테스트에서는 구체적인 Server description과 일반적인 설명 모두 라우팅이 동작했음. 이름과 설명을 명확히 작성하고, 웹 검색이나 다른 도구와 역할이 겹치면 호출 에이전트의 지침에 한 줄을 추가함.
- MCP 커넥터를 **on-behalf-of** 로그인으로 전환하면 다른 사용자가 연결 관리자 대신 대화 중 **Allow**를 한 번만 선택하면 됨.
- 두 채널의 차이는 호출할 수 있는 주체, 프로토콜 버전, 스트리밍, 검색 메타데이터에 있으며, 호출 대상 에이전트가 할 수 있는 일은 달라지지 않음.

프로덕션 에이전트 중 어떤 에이전트를 가장 먼저 Microsoft Copilot 하네스 에이전트에 연결하고 싶은지 댓글로 알려주기 바람.
