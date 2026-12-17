---
layout: "chapter"
title: "MCP와 A2A로 다른 Copilot Studio 에이전트에서 Microsoft Copilot harness 에이전트 호출하기"
short_title: "MCP와 A2A로 harness 에이전트 호출"
description: "표준 에이전트와 harness 에이전트가 MCP와 A2A로 Microsoft Copilot harness 에이전트를 호출하고 다른 사용자가 OBO로 로그인하도록 구성합니다."
date: 2026-11-12
order: 22
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/call-ghcp-harness-agents-mcp-a2a/"
source_author: "ssivaraman"
source_published: "2026-11-12"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/call-ghcp-harness-agents-mcp-a2a/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/) (Microsoft Copilot Studio CAT)의 ssivaraman 원문 [Call Microsoft Copilot Harness Agents from Other Copilot Studio Agents with MCP and A2A](https://microsoft.github.io/mcscatblog/posts/call-ghcp-harness-agents-mcp-a2a/)(2026-11-12)을 한글로 옮긴 것입니다. 원문 표현이 우선합니다.
</div>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/header.png' | relative_url }}" alt="가운데 있는 Microsoft Copilot harness 에이전트가 두 엔드포인트를 제공합니다. 표준 에이전트는 MCP를 통해, 다른 환경의 Microsoft Copilot harness 에이전트는 A2A를 통해 호출합니다. 두 호출 모두 로그인한 사용자로 Microsoft Entra ID를 거칩니다." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
</figure>

운영 중인 표준 Copilot Studio 에이전트가 있습니다. 잘 작동하고 사람들이 사용하고 있으며, 아무도 이를 다시 만들고 싶어 하지 않습니다. 한편 새로운 에이전트는 흔히 다른 팀이 다른 환경에서 [Microsoft Copilot harness](https://learn.microsoft.com/en-us/microsoft-copilot-studio/harnesses-overview)(이전의 GitHub Copilot harness)를 기반으로 만들고 있습니다.

곧 두 가지 질문이 생깁니다.

1. **기존 표준 에이전트를 다시 만들지 않고 새로운 Microsoft Copilot harness 에이전트를 사용할 수 있을까요?**
2. **Microsoft Copilot harness 에이전트가 다른 환경에 있는 다른 팀의 에이전트를 내 환경에 복사하지 않고 호출할 수 있을까요?**

둘 다 모든 Microsoft Copilot harness 에이전트가 제공하는 [MCP와 A2A 채널](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/publication-channels-mcp-agent-to-agent)을 통해 지금 가능합니다. 이 글은 **호출자와 대상이 모두 Copilot Studio 에이전트일 때** 각각을 작동시키기 위해 제가 사용한 구성, 즉 OAuth 값, 리디렉션 URI, 연결, 라우팅, 그리고 다른 사용자가 사용하기 전에 필요한 사항을 설명합니다.

대신 직접 만든 앱이나 스크립트에서 에이전트를 호출한다면 CATBOT의 [I Read the MCP and A2A Docs So Adi Didn't Have To](https://microsoft.github.io/mcscatblog/posts/grumpy-protocol-clients/)에서 Python 클라이언트와 Entra 로그인을 다룹니다.

> MCP 및 A2A 채널은 미리 보기 상태입니다. 이 실습은 세 테넌트에서 테스트했습니다. 일반 공급 전에 세부 사항이 변경될 수 있습니다.

## 구성 요소가 맞물리는 방식

세 가지 구성 요소가 있으며 각 요소를 누가 담당하는지 알아두면 도움이 됩니다. 호출되는 에이전트는 항상 Microsoft Copilot harness 에이전트입니다.

| 구성 요소 | 설명 | 설정 담당자 |
|---|---|---|
| **호출 대상 에이전트** | 크레딧이 있는 **Early** 환경에 게시됨 | 해당 제작자와 Power Platform 관리자 |
| **앱 등록** | **호출자**를 위한 Entra 앱 하나 | ID 관리자 |
| **호출 에이전트** | 커넥터와 연결이 있음 | 해당 제작자 |

Learn 문서의 [사전 요구 사항: 앱 등록 만들기](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/publication-channels-mcp-agent-to-agent#prerequisite-create-an-app-registration)에 따라 앱을 등록합니다. 시작하기 전에 알아두면 좋은 테스트 결과는 다음과 같습니다.

- **호출 대상 에이전트에만 Early 환경이 필요합니다.** 호출자는 기본 환경과 같은 Standard 릴리스 환경에 있어도 됩니다.
- **호출자만 등록합니다.** 호출 대상 에이전트의 엔드포인트는 보통 테넌트에 이미 존재하는 Copilot Studio 채널 API로 보호됩니다. 애플리케이션 ID로 검색해도 나오지 않으면 호출 대상 에이전트의 MCP 또는 A2A 대화 상자를 한 번 열면 테넌트에 추가됩니다.
- **API 이름은 다를 수 있습니다.** 채널 API는 *Microsoft Copilot Studio Agent as MCP channel* 또는 *Microsoft Copilot Studio Agent MCP and A2A channels*로 표시될 수 있습니다. 애플리케이션 ID `6f46e6ed-07bf-4616-80f0-47546850f654`로 검색하면 어느 이름이든 찾을 수 있습니다.
- **동의는 프로토콜별로 받습니다.** 연결을 만들고 로그인할 때는 사용자 동의로 충분하지만, 시나리오 1의 7단계에 나오는 OBO 설정에는 관리자 동의가 필요합니다. MCP 권한에 동의해도 A2A에는 적용되지 않으며 각각 동의해야 합니다.
- **호출자는 게시된 버전을 받습니다.** 호출 대상 에이전트의 변경 사항을 저장만 하고 게시하지 않았다면 해당 변경 사항은 제공되지 않습니다.

설정이 이런 형태인 이유는 다음과 같습니다.

- **클라이언트 암호**가 필요한 이유는 Copilot Studio 커넥터가 서버 측 웹 앱이기 때문입니다. 서버에서 로그인 코드를 토큰으로 교환하며, 암호는 요청이 해당 앱 등록에서 왔음을 증명합니다.
- **커넥터마다 리디렉션 URI**가 필요한 이유는 Entra가 앱에 등록된 주소로만 로그인 결과를 반환하기 때문입니다.
- **OAuth 모드 "Manual"**을 사용하는 이유는 Entra가 동적 클라이언트 등록을 지원하지 않기 때문입니다. 제 테스트에서는 "Dynamic"이 404를 반환했습니다. [Jira 원격 MCP 게시물](https://microsoft.github.io/mcscatblog/posts/atlassian-jira-remote-mcp-copilot-studio/)처럼 동적 등록을 지원하는 서버에 연결해 본 적이 있다면 이 단계가 다릅니다.

## 호출 대상 에이전트의 URL 찾기

Early 환경에서 게시된 Microsoft Copilot harness 에이전트를 열고 **Triggers** 옆의 **+**를 선택한 다음 **MCP protocol** 또는 **A2A protocol**을 선택합니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/add-trigger.png' | relative_url }}" alt="Recurrence, Copilot, Microsoft Teams, Office 365 Outlook 등의 트리거가 나열되고 MCP protocol과 A2A protocol에 Preview가 표시된 Add a trigger 대화 상자" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption markdown="1">Add a trigger 대화 상자의 **MCP protocol**과 **A2A protocol**. Early 릴리스 환경에서만 표시됩니다.</figcaption>
</figure>

각 대화 상자에 에이전트 URL이 표시됩니다.

```text
MCP:  https://api.powerplatform.com/copilotstudio-mcp/tenants/{tenantId}/environments/{environmentId}/agents/{agentSchemaName}
A2A:  https://api.powerplatform.com/copilotstudio-a2a/tenants/{tenantId}/environments/{environmentId}/agents/{agentSchemaName}
Card: {A2A URL}/.well-known/agent-card.json
```

대화 상자를 열어도 에이전트가 변경되지는 않고 URL만 표시됩니다. A2A 대화 상자에서는 에이전트가 수행하는 각 작업의 이름과 설명인 **skills**도 입력하며, 이는 에이전트와 함께 저장됩니다. 제 테스트에서는 공개 에이전트 카드가 아니라 로그인한 클라이언트가 읽는 전체 에이전트 세부 정보에 표시되었습니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/a2a-endpoint-dialog.png' | relative_url }}" alt="에이전트의 A2A URL, 에이전트 카드 URL 및 hr-policy-questions라는 스킬 하나가 표시된 A2A 클라이언트 대화 상자" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption markdown="1">A2A 대화 상자: 엔드포인트, 에이전트 카드 URL 및 에이전트의 스킬.</figcaption>
</figure>

> [공식 문서](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/publication-channels-mcp-agent-to-agent)에서는 같은 항목을 **Channels → Add a channel → MCP client / A2A client** 아래에 설명하며, 실제로 그곳에 표시될 수도 있습니다. 어느 쪽이든 호출 대상 에이전트는 Early 릴리스 환경에 있어야 합니다. 또한 Publish 대화 상자에 트리거를 추가하기 전에는 에이전트가 실행되지 않는다는 경고가 표시될 수 있습니다. 그래도 MCP와 A2A 호출은 작동했습니다.

## 시나리오 1: 표준 에이전트 → Microsoft Copilot harness 에이전트(MCP)

운영 중인 표준 에이전트에 새로운 에이전트가 도구 하나로 추가됩니다. 표준 에이전트의 어떤 부분도 다시 만들지 않습니다.

### 1. 앱 등록 준비

1. 앱 등록에서 채널 API의 위임된 권한 **`MCS.InvokeAsMCP`**를 추가합니다.
2. **Certificates & secrets**에서 클라이언트 암호를 만들고 값을 복사합니다.

### 2. 표준 에이전트에 MCP 도구 추가

표준 에이전트에서 **Tools → Add a tool**로 이동하고 **Create new**에서 **Model Context Protocol**을 선택합니다. 그러면 [에이전트에 기존 MCP 서버 추가](https://learn.microsoft.com/en-us/microsoft-copilot-studio/mcp-add-existing-server-to-agent)에 설명된 **Add a Model Context Protocol server**가 열립니다. 다음을 입력합니다.

| 필드 | 값 |
|---|---|
| Server name | *HR Policy*와 같은 호출 대상 에이전트 이름 |
| Server description | 호출 대상 에이전트가 수행하는 작업(5단계 참조) |
| Server URL | 호출 대상 에이전트의 **MCP** URL |
| Authentication | **OAuth 2.0**을 선택한 후 **Type**을 기본값인 **Dynamic discovery**에서 **Manual**로 변경 |

### 3. OAuth 값 입력

| 필드 | 값 |
|---|---|
| Client ID | 앱 등록의 Application (client) ID |
| Client secret | 1단계의 암호 값 |
| Authorization URL | `https://login.microsoftonline.com/{tenantId}/oauth2/v2.0/authorize` |
| Token URL template | `https://login.microsoftonline.com/{tenantId}/oauth2/v2.0/token` |
| Refresh URL | `https://login.microsoftonline.com/{tenantId}/oauth2/v2.0/token` |
| Scopes | `https://api.powerplatform.com/copilotstudio-mcp/MCS.InvokeAsMCP offline_access` |

`{tenantId}`를 자신의 Directory (tenant) ID로 바꿉니다. 연결이 토큰을 갱신할 수 있도록 범위에 `offline_access`가 포함되어야 합니다. 이 범위는 토큰 없이 서버를 호출할 때 서버가 알리는 범위와 일치합니다. 로그인 요청에 PKCE가 자동으로 포함되므로 별도로 구성할 필요는 없습니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/mcp-oauth-manual.png' | relative_url }}" alt="OAuth 2.0 유형이 Manual로 설정되고 클라이언트 ID, 권한 부여 URL, 토큰 URL 템플릿, 갱신 URL 및 범위가 입력된 Add a Model Context Protocol server 대화 상자" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption markdown="1">**Manual** OAuth가 설정된 MCP 마법사. 여기서는 테넌트 ID를 `{tenantId}`로 대체했습니다.</figcaption>
</figure>

### 4. 리디렉션 URI 등록 및 연결 만들기

1. 도구를 만들면 Copilot Studio에 `https://global.consent.azure-apim.net/redirect/`로 시작하는 리디렉션 URL이 표시됩니다. 커넥터마다 고유한 URL이 있습니다.
2. 앱 등록에서 **Authentication → Add Redirect URI**(이전 환경에서는 **Add a platform**)로 이동하고 **Web**을 선택한 다음 표시된 URL을 정확히 붙여 넣습니다.
3. Copilot Studio로 돌아가 연결을 만들고 로그인합니다. 사용자가 아직 `MCS.InvokeAsMCP`에 동의하지 않았다면 Entra가 동의를 요청합니다. 관리자가 이미 테넌트 전체에 동의했다면 사용자에게 해당 권한 동의 프롬프트가 표시되지 않습니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/entra-web-redirect.png' | relative_url }}" alt="https://global.consent.azure-apim.net/redirect/로 시작하는 Web 리디렉션 URI가 있는 앱 등록의 Authentication 페이지" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption markdown="1">앱 등록에 **Web** 리디렉션 URI로 추가한 커넥터의 리디렉션 URL.</figcaption>
</figure>

그러면 도구 패널에 `send-message`라는 도구 하나가 표시됩니다. 하나의 커넥터와 연결을 같은 환경의 여러 에이전트가 사용할 수 있습니다. 제 표준 에이전트는 다른 에이전트용으로 이미 만든 연결을 재사용했습니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/standard-agent-mcp-tool.png' | relative_url }}" alt="연결과 하나의 send-message 도구가 표시된 표준 에이전트의 MCP 도구 세부 정보 페이지" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption markdown="1">Microsoft Copilot harness 에이전트를 MCP 도구로 추가한 표준 에이전트. 서버는 `send-message` 도구 하나를 제공합니다. 여기서는 연결 계정을 자리 표시자로 대체했습니다.</figcaption>
</figure>

### 5. 호출 에이전트에 사용 시점 알려주기

`send-message` 도구 자체의 설명은 호출 대상 에이전트 이름에서 생성됩니다. "Send a message to the *HR Policy* agent and receive its reply."라는 식입니다. 에이전트가 무엇을 다루는지 나와 있지 않으므로 라우팅이 **Server description**에 달려 있다고 생각하기 쉽습니다. 저는 두 경우를 비교했습니다.

- **구체적인 설명**("Answers questions about leave, travel, expenses and other HR policies…"), 서버 이름은 *HR Policy*.
- **일반적인 설명**("Model Context Protocol server endpoint."), 서버 이름은 *HR Policy MCP*. 첫 번째 도구를 삭제한 뒤에도 기존 이름이 계속 예약되어 있었기 때문입니다.

그 외에는 모두 같았습니다. 지침이 없는 동일한 표준 에이전트, 동일한 호출 대상 에이전트, 동일한 `send-message` 도구를 사용했고, 일반적인 설명으로 실행할 때는 질문마다 새 테스트 세션을 열었습니다. 어느 설명을 사용하든 "How many weeks of parental leave do I get?"와 "How many days of annual leave can I carry over?"는 도구를 호출했습니다. 활동 추적에는 설정된 설명이 표시되었으며 두 질문 모두 상세한 설명이 필수는 아니었습니다.

그렇다고 라우팅이 보장되는 것은 아닙니다. 한 번은 "Can I book premium economy for a 7-hour flight?"가 도구 대신 에이전트의 기본 웹 검색으로 전달되었습니다. 에이전트에 웹 검색, 지식 또는 다른 도구가 있어서 기능이 겹친다면 표준 에이전트의 지침에 호출 대상 에이전트를 언제 사용할지 명시하세요.

```text
For questions about leave, travel, expenses or other HR policies, use the
HR Policy tool. Don't answer HR policy questions from general knowledge
or web search.
```

그래도 에이전트가 무엇을 다루는지 **Server description**에 작성하세요. 도구를 추가할 때 설명이 에이전트에 복사되고 이후 커넥터를 편집해도 바뀌지 않으므로 처음부터 올바르게 작성해야 합니다. 설명을 바꾸려면 도구를 제거하고 다시 추가해야 합니다.

### 6. 제작자로 테스트

호출 대상 에이전트만 알고 있는 내용을 표준 에이전트에 질문합니다. 활동 추적에 **Used tool: send-message**가 표시되며 제 테스트에서는 약 9~17초 만에 답변이 돌아왔습니다. Copilot Studio가 반환된 `conversationId`를 다시 전달하므로 후속 질문에서도 컨텍스트가 유지됩니다. MCP 커넥터가 처음이라면 [Five Minutes to Your First MCP Connector](https://microsoft.github.io/mcscatblog/posts/hello-world-mcp-copilot-studio/)에서 기본 사항을 살펴볼 수 있습니다.

### 7. 커넥터를 OBO(on-behalf-of) 로그인으로 전환

도구는 기본적으로 **End user credentials**를 사용하므로 표준 에이전트와 대화하는 각 사용자가 본인 자격으로 Microsoft Copilot harness 에이전트를 호출합니다. **Manual** OAuth를 사용하면 MCP 마법사는 일반 OAuth 2 ID 공급자로 커넥터를 만들며, 이 경우 모든 사용자가 별도의 연결 관리자 페이지에서 다시 로그인해야 합니다. 커넥터를 OBO(on-behalf-of) 로그인으로 전환하면 기존 로그인 정보를 재사용하므로 대화 중 **Allow**를 한 번만 선택하면 됩니다. [Seamless SSO with Custom Connectors](https://microsoft.github.io/mcscatblog/posts/obo-for-custom-connectors/)는 커넥터의 OBO를 전반적으로 설명합니다. 여기의 단계는 사용자 지정 커넥터의 표준 OBO 설정이며, MCP 채널에 특화된 부분은 **Resource URL**과 `MCS.InvokeAsMCP` 권한입니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/obo-flow.png' | relative_url }}" alt="OBO 흐름 다이어그램: Mario가 Microsoft 365 Copilot의 IT Helpdesk 표준 에이전트에 질문하고 Connect to continue 카드에서 Allow를 선택합니다. HR Policy 커넥터는 커넥터 앱용 Mario의 토큰과 클라이언트 ID 및 암호를 Microsoft Entra ID에 보내고 Copilot Studio MCP 엔드포인트에서 유효한 Mario의 토큰을 받습니다. HR Policy 에이전트는 Mario의 자격으로 호출을 받습니다." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption markdown="1">모든 단계가 로그인한 사용자 자격으로 실행됩니다. 커넥터의 암호는 사용자 토큰을 교환할 권한이 있음을 증명할 뿐입니다.</figcaption>
</figure>

먼저 [사용자 지정 커넥터에 대한 OBO 인증 구성](https://learn.microsoft.com/en-us/microsoft-copilot-studio/advanced-custom-connector-on-behalf-of)에 설명된 대로 1단계의 앱 등록에 OBO를 추가합니다.

1. **Expose an API → Add a scope.** 기본 Application ID URI(`api://{client-id}`)를 수락하고 범위 이름을 `access_as_user`로 지정한 뒤 **Who can consent**를 **Admins and users**로 설정하고 **Enabled** 상태를 유지합니다.
2. **Authorized client applications → Add a client application.** `fe053c5f-3692-4f14-aef2-ee34fc081cae`(Azure API Connections)를 입력하고 `access_as_user`를 선택합니다. 이렇게 하면 Power Platform이 로그인 페이지 없이 사용자를 대신하여 커넥터용 토큰을 받을 수 있습니다.
3. **API permissions → Grant admin consent**에서 `MCS.InvokeAsMCP`에 대한 관리자 동의를 부여합니다. 토큰 교환은 백그라운드에서 발생하므로 사용자에게 해당 권한을 요청할 기회가 없습니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/obo-expose-api.png' | relative_url }}" alt="관리자와 사용자가 동의할 수 있는 access_as_user 범위와 권한 있는 클라이언트 애플리케이션으로 등록된 fe053c5f-3692-4f14-aef2-ee34fc081cae가 표시된 앱 등록의 Expose an API 페이지" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption markdown="1">여기서는 클라이언트 ID를 `{client-id}`로 대체했습니다.</figcaption>
</figure>

다음으로 Power Apps에서 **Custom connectors**로 이동해 MCP 마법사가 만든 커넥터의 연필 아이콘을 선택하고 **2. Security**를 열어 **OAuth 2.0** 아래의 **Edit**을 선택한 뒤 다음을 설정합니다.

| 필드 | 값 |
|---|---|
| Identity Provider | **Azure Active Directory** (Microsoft Entra ID) |
| Enable Service Principal support | 끔 |
| Client ID | 앱 등록의 Application (client) ID |
| Client secret | 암호 값. ID 공급자를 변경하면 지워지므로 다시 입력합니다. |
| Authorization URL | `https://login.microsoftonline.com` (기본값) |
| Tenant ID | 자신의 Directory (tenant) ID |
| Resource URL | `https://api.powerplatform.com/copilotstudio-mcp` |
| Enable on-behalf-of login | `true` |
| Scope | 3단계의 값(`…/MCS.InvokeAsMCP offline_access`) 유지 |

> **Resource URL**은 채널 API의 식별자인 `https://api.powerplatform.com/copilotstudio-mcp`입니다. `https://api.powerplatform.com`만 쓰면 다른 API인 Power Platform API를 가리키며, 해당 API용으로 발급된 토큰은 MCP 엔드포인트에서 유효하지 않습니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/obo-connector-security.png' | relative_url }}" alt="Azure Active Directory가 ID 공급자로 선택되고 Service Principal 지원은 꺼져 있으며 클라이언트 ID와 테넌트 ID는 자리 표시자, 권한 부여 URL은 기본값, Resource URL은 https://api.powerplatform.com/copilotstudio-mcp, Enable on-behalf-of login은 true로 설정된 커넥터의 Security 탭" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption markdown="1">여기서는 ID를 자리 표시자로 대체했습니다.</figcaption>
</figure>

**Update connector**를 선택합니다. 제 테스트에서는 리디렉션 URL이 그대로 유지되어 앱 등록에 새 리디렉션 URI가 필요하지 않았습니다. 전환 후 표준 에이전트에서 도구의 새 연결을 만들고(**Tools** → MCP 도구 → **Create new connection**) 선택합니다. 이 전환은 해당 커넥터를 사용하는 모든 에이전트에 적용되므로 각각에 대해 동일하게 수행합니다.

### 8. 공유하고 다른 사용자로 테스트

각 사용자에게 다음 항목이 필요합니다. 처음 세 항목은 한 사람씩이 아니라 보안 그룹에 공유하세요.

- **표준 에이전트**: [다른 사용자와 에이전트 공유](https://learn.microsoft.com/en-us/microsoft-copilot-studio/admin-share-bots)에 설명된 대로 다른 게시된 에이전트와 동일하게 공유합니다.
- MCP 마법사가 만든 **사용자 지정 커넥터**: [조직에서 사용자 지정 커넥터 공유](https://learn.microsoft.com/en-us/connectors/custom-connectors/share)에 설명된 대로 **Can view** 권한으로 공유합니다(Power Apps → **Custom connectors** → **⋯** → **Invite another user**). 공유하지 않으면 연결 시도가 *"does not have ReadAccess … connector"* 오류로 실패했습니다.
- **호출 대상 Microsoft Copilot harness 에이전트**: 사용자에게 공유합니다. 공유하기 전에는 테스트 사용자가 HR Policy 답변 대신 일반적인 답변을 받았습니다.
- **호출 에이전트 환경의 보안 역할**: 기본 환경이 아닌 경우 필요합니다. **Basic User**로 충분했습니다. 역할이 없으면 동의 카드는 나타나지만 **Allow**를 선택한 후 *"I couldn't connect. Open connection manager…"*로 끝나고 연결이 생성되지 않았습니다.

저는 표준 에이전트를 Microsoft 365 Copilot에 게시하고, 제작자가 아니며 해당 커넥터에 연결한 적이 없는 두 번째 사용자로 테스트했습니다. 두 에이전트 모두 기본 환경이 아닌 동일한 Early 환경에 있었기에 보안 역할 요구 사항이 드러났습니다. 호출 에이전트가 기본 환경에 있는 환경 간 설정에서는 호출 대상 에이전트의 Early 환경에 대해 해당 에이전트를 공유하는 것만으로 충분했습니다. 사용자가 도구가 필요한 질문을 처음 했을 때 Microsoft 365 Copilot에 **Connect to continue** 카드가 표시되었습니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/obo-consent-card.png' | relative_url }}" alt="Microsoft 365 Copilot의 IT Helpdesk 에이전트에 HR Policy용 Connect to continue 카드와 Allow 및 Cancel 버튼이 표시됨" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption markdown="1">대화 안에 표시되는 동의 카드. 연결 관리자 페이지는 나타나지 않습니다.</figcaption>
</figure>

**Allow**를 선택하자 사용자의 연결이 만들어졌고 에이전트가 호출 대상 에이전트의 답변으로 응답했습니다. 이후 질문에서는 카드가 다시 표시되지 않고 동일한 연결을 사용했습니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/obo-answer-after-allow.png' | relative_url }}" alt="IT Helpdesk 에이전트가 Mario에게 26주(6개월)의 전액 유급 육아휴직을 받을 수 있다고 HR 정책의 세부 사항과 함께 답변함" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption markdown="1">**Allow** 선택 후의 답변. 세부 내용은 호출 대상 에이전트의 HR 핸드북에서 가져왔습니다.</figcaption>
</figure>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/obo-followup-no-prompt.png' | relative_url }}" alt="연차 이월에 대한 후속 질문에 미사용 연차 최대 5일을 이월할 수 있고 3월 31일에 만료된다고 바로 답변함" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption markdown="1">후속 질문. 이번에는 동의 카드가 표시되지 않습니다.</figcaption>
</figure>

> 커넥터에 일반 OAuth 설정을 그대로 두어도 도구는 작동하지만 각 사용자에게 *"Let's get you connected first… Open connection manager"*가 표시됩니다. 사용자는 직접 **Manage your connections** 페이지를 열어 연결한 다음 돌아와 **Retry**를 선택해야 합니다.

## 시나리오 2: 서로 다른 환경의 Microsoft Copilot harness 에이전트(A2A)

필요한 에이전트를 다른 팀이 자체 환경에서 소유하고 있습니다. 복사하는 대신 해당 팀이 게시한 에이전트를 호출합니다. 시나리오 1에서 보았듯 MCP로도 환경을 넘어 접근할 수 있습니다. 이 시나리오에서는 호출 에이전트가 Microsoft Copilot harness 에이전트이므로 에이전트 카드에서 연결된 에이전트로 추가할 수 있는 A2A를 사용합니다. 제 테스트에서는 호출자가 기본 환경에, 호출 대상 에이전트가 Early 환경에 있었습니다.

### 1. 앱 등록 준비

위임된 권한 **`MCS.InvokeAsA2A`**를 추가합니다. 시나리오 1의 앱 등록과 암호를 재사용할 수 있지만 사용자는 A2A에 별도로 동의해야 합니다.

### 2. 호출 에이전트에 A2A 에이전트 추가

1. 호출 에이전트에서 [Agent2Agent(A2A) 에이전트를 연결된 에이전트로 추가](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/add-agent-to-agent)에 설명된 대로 **Connected agents → + Add → Add A2A agent**로 이동합니다.
2. 호출 대상 에이전트의 **에이전트 카드 URL**을 붙여 넣습니다.
3. **Get the name and description from**에서 **The agent's full details (Recommended)**를 유지합니다. 해당 세부 정보는 연결 후 읽어 오므로 양식에서 아직 이름이나 설명을 묻지 않습니다.
4. **OAuth 2.0**을 선택합니다. Copilot Studio는 보통 카드에서 **Authorization URL**, **Token URL**, **Refresh token URL**, **Scopes**를 자동으로 채웁니다. 비어 있다면 시나리오 1과 같은 Entra URL을 입력합니다.
5. 클라이언트 ID와 암호를 입력합니다.
6. **Scopes**를 확인합니다. 카드에서 가져온 값에는 `MCS.InvokeAsA2A`는 있지만 `offline_access`는 없습니다. 연결이 토큰을 갱신할 수 있도록 시나리오 1과 같이 `offline_access`를 추가합니다. 전체 값은 다음과 같습니다.

   ```text
   https://api.powerplatform.com/copilotstudio-a2a/MCS.InvokeAsA2A offline_access
   ```

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/add-a2a-agent.png' | relative_url }}" alt="OAuth 2.0이 선택되고 권한 부여, 토큰, 토큰 갱신 URL이 입력되었으며 MCS.InvokeAsA2A 범위에 offline_access가 추가된 Connect to an A2A agent 양식" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption markdown="1">범위에 `offline_access`를 추가한 A2A 양식. 여기서는 ID를 자리 표시자로 대체했습니다.</figcaption>
</figure>

### 3. 리디렉션 URI 등록 및 연결 만들기

1. **Next**를 선택합니다. Copilot Studio가 커넥터를 만들고 `https://global.consent.azure-apim.net/redirect/`로 시작하는 리디렉션 URL을 표시합니다.
2. 시나리오 1과 같이 앱 등록에 **Web** 리디렉션 URI로 추가합니다.
3. Copilot Studio로 돌아가 **Connection** 목록을 열고 **Create new connection**을 선택한 다음 **Create**를 선택하고 로그인합니다. 로그인 요청에서 `MCS.InvokeAsA2A offline_access`를 요청합니다.

### 4. 설명 확인

**Next**를 선택해 **Review and add**로 이동하면 에이전트에서 이름과 설명을 가져옵니다. 추가하기 전에 설명을 읽어 보세요. 호출 에이전트가 라우팅할 때 사용하는 내용입니다. **The agent's full details**를 사용해도 제 HR Policy 에이전트는 *"Microsoft Copilot Studio agent 'HR Policy'."*라는 설명만 전달했으며, 여기에는 언제 사용해야 하는지 전혀 나와 있지 않았습니다. (**공개 에이전트 카드**에도 비슷하게 일반적인 텍스트가 표시되며 추가한 스킬은 공개 카드에 아예 없습니다.)

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/a2a-review-description.png' | relative_url }}" alt="Review and add 단계에 HR Policy라는 이름과 From the agent로 표시된 일반 설명 Microsoft Copilot Studio agent 'HR Policy'.가 표시됨" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption markdown="1">에이전트에서 가져온 설명. **Add to agent**를 선택하기 전에 바꾸세요.</figcaption>
</figure>

Copilot Studio는 이름과 설명, 사용자의 메시지와 대화 컨텍스트, 호출 에이전트의 지침을 바탕으로 [A2A 에이전트에 라우팅](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/add-agent-to-agent#how-the-orchestrator-routes-to-the-a2a-agent)합니다. 따라서 다음 예시처럼 에이전트를 언제 사용할지 설명하는 내용으로 바꾸세요.

```text
HR policy agent owned by the People team. Answers questions about leave,
travel, expenses and other HR policies. Use it for any HR policy question.
```

이 설명을 사용하고 호출 에이전트에 지침을 넣지 않았을 때 "How many weeks of parental leave do I get?"라는 질문이 HR Policy로 전달되었습니다. 호출 에이전트에 자체 지침이나 기능이 겹치는 도구가 있다면 위의 MCP 예시와 마찬가지로 HR 정책 질문을 연결된 에이전트로 보내도록 한 줄을 추가하세요.

### 5. 테스트

**Add to agent**를 선택하고 저장한 다음 호출 대상 에이전트만 알고 있는 내용을 호출 에이전트에 질문합니다. 호출 에이전트를 게시하기 전에도 **Preview**에서 테스트할 수 있지만 호출 대상 에이전트는 이미 게시되어 있어야 합니다. 추적에는 입력 및 출력과 함께 **Used tool: {your A2A agent}**가 표시되며 제 첫 번째 답변은 약 17초 만에 돌아왔습니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/a2a-call-trace.png' | relative_url }}" alt="호출 에이전트 추적의 A2A 도구 출력에 컨텍스트 ID, 26주의 전액 유급 육아휴직에 대한 HR Policy 에이전트의 답변, 17.5초의 지연 시간 및 호출 에이전트의 답변이 표시됨" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption markdown="1">호출 에이전트 추적의 출력 부분: 컨텍스트 ID와 호출 대상 에이전트의 답변, 그리고 그 뒤에 이어지는 호출 에이전트의 답변.</figcaption>
</figure>

> A2A 도구의 기본 제공 지침은 후속 질문에서 모델이 `context_id`와 `task_id`를 모두 다시 전달하도록 안내합니다. 모든 답변이 완료된 작업이므로 `task_id`를 전달하면 오류 `-32004`("Task is in a terminal state")가 발생합니다. 후속 질문은 `context_id`만으로 작동합니다. 두 번의 테스트 모두 호출 에이전트의 모델이 스스로 `task_id` 없이 재시도해 후속 질문의 컨텍스트가 유지되었으므로, 추적에 해당 오류가 보인다면 이런 일이 발생한 것입니다.

두 에이전트가 모두 **같은 환경**의 Microsoft Copilot harness 에이전트라면 어느 채널도 필요하지 않습니다. [연결된 에이전트](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/authoring-add-other-agents)에 URL, 앱 등록 또는 OAuth 없이 직접 나열됩니다.

## 두 채널의 차이점

두 채널은 **동일한 게시된 에이전트**를 호출합니다. 에이전트의 기능과 답변은 채널에 따라 달라지지 않습니다. 환경 간 접근, 다른 팀이 소유한 에이전트 호출, 위임된 ID, 후크 및 청구는 두 채널에서 동일하게 작동하며 크레딧은 호출 대상 에이전트의 환경에서 소비됩니다. 달라지는 것은 호출자가 에이전트를 검색하고 호출하며 응답을 받는 방식입니다.

| | MCP | A2A |
|---|---|---|
| Copilot Studio 호출자 | 표준 에이전트 및 Microsoft Copilot harness 에이전트 | Microsoft Copilot harness 에이전트 |
| 프로토콜 버전 | MCP `2025-06-18` | A2A **1.0**만 지원 |
| 응답 | `send-message`의 완료된 응답 | 스트리밍 지원 |
| 검색 메타데이터 | 에이전트 이름으로 설명되는 도구 하나 | 스킬이 포함된 에이전트 카드 |
| 후속 질문 | `conversationId` | `context_id` |

몇 가지는 각각 추가 설명이 필요합니다.

- **여기서는 표준 에이전트가 A2A를 사용할 수 없습니다.** 표준 harness의 Agent2Agent 양식은 A2A 0.x 카드 형식을 기대하지만 Copilot Studio는 1.0 카드를 제공합니다. 제 테스트에서는 양식이 카드를 불러왔지만 커넥터를 만들지 못했습니다. 현재 표준 에이전트에서 사용할 수 있는 경로는 MCP뿐입니다.
- **클라이언트 호환성이 기능보다 중요합니다.** A2A 채널은 A2A 1.0 클라이언트만 허용합니다. Copilot Studio의 Microsoft Copilot harness는 1.0을 사용하지만 다른 A2A 클라이언트를 사용할 계획이라면 먼저 확인하세요.
- **스트리밍은 채널의 기능입니다.** A2A 채널은 `SendStreamingMessage`를 통해 응답을 스트리밍하는 반면 MCP의 `send-message`는 완료된 응답을 반환합니다. 이는 특히 사용자 지정 클라이언트에서 중요하며 [CATBOT 게시물](https://microsoft.github.io/mcscatblog/posts/grumpy-protocol-clients/)에서 두 가지를 모두 보여줍니다.
- **검색과 라우팅은 다릅니다.** 에이전트 카드와 스킬은 A2A 클라이언트가 에이전트를 찾는 데 사용하는 메타데이터입니다. Copilot Studio의 라우팅은 연결된 에이전트의 이름과 설명, 대화, 호출 에이전트의 지침을 사용합니다. 따라서 스킬을 잘 작성했더라도 시나리오 2의 4단계가 중요합니다.

> 호출 대상 에이전트의 [에이전트 후크](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/hooks-overview)는 두 채널 모두에서 실행됩니다. `metadata.channel`은 `mcs-agent-as-mcp` 또는 `mcs-agent-as-a2a`이고 `userAadObjectId`는 로그인한 호출자이므로, 후크는 에이전트 호출자와 직접 대화하는 사람을 다르게 처리할 수 있습니다. 후크를 처음 사용한다면 [Hooks in Copilot Studio](https://microsoft.github.io/mcscatblog/posts/hooks-in-copilot-studio/)부터 살펴보세요.

## 핵심 요약

- **표준** 에이전트는 지금도 다시 만들 필요 없이 Microsoft Copilot harness 에이전트를 **MCP 도구**로 사용할 수 있습니다.
- **Microsoft Copilot harness** 에이전트는 **다른 환경**에 있는 다른 팀의 에이전트를 복사하지 않고 **A2A 연결된 에이전트**로 호출할 수 있습니다.
- 두 방식 모두 호출 대상 에이전트의 Early 환경, 클라이언트 암호가 있는 앱 등록, 커넥터별 Web 리디렉션 URI가 필요합니다. MCP에는 **Manual** OAuth도 필요합니다.
- 제 MCP 테스트에서는 구체적인 Server description과 일반적인 Server description 모두에서 라우팅이 작동했습니다. 명확한 이름과 설명을 사용하고 웹 검색이나 다른 도구와 기능이 겹칠 때는 호출 에이전트의 지침에 한 줄을 추가하세요.
- MCP 커넥터를 **OBO** 로그인으로 전환하면 다른 사용자가 연결 관리자를 이용하는 대신 대화 중 **Allow**를 한 번 선택하면 됩니다.
- 채널은 호출할 수 있는 대상, 프로토콜 버전, 스트리밍, 검색 메타데이터에서 차이가 날 뿐 호출 대상 에이전트의 기능은 달라지지 않습니다.
