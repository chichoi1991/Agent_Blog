---
layout: "chapter"
date: 2026-11-12
title: "MCP와 A2A로 다른 Copilot Studio 에이전트에서 Microsoft Copilot 하네스 에이전트 호출하기"
short_title: "하네스 에이전트 MCP·A2A 호출"
description: "Standard 에이전트에서 MCP로 Microsoft Copilot 하네스 에이전트를 호출하고, 서로 다른 환경의 하네스 에이전트끼리 A2A로 연결하는 방법과 OBO 로그인을 살펴봄."
order: 22
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/call-ghcp-harness-agents-mcp-a2a/"
source_author: "ssivaraman"
source_published: "2026-11-12"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/call-ghcp-harness-agents-mcp-a2a/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/)(Microsoft Copilot Studio CAT)의 ssivaraman(@ssivaraman) 원문 [Call Microsoft Copilot Harness Agents from Other Copilot Studio Agents with MCP and A2A](https://microsoft.github.io/mcscatblog/posts/call-ghcp-harness-agents-mcp-a2a/)(2026-11-12)을 한글로 옮긴 것임. 원문 표현이 우선함.
</div>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/header.png' | relative_url }}" alt="가운데의 Microsoft Copilot 하네스 에이전트가 두 엔드포인트를 제공함. Standard 에이전트는 MCP로 호출하고, 다른 환경의 Microsoft Copilot 하네스 에이전트는 A2A로 호출함. 두 호출 모두 로그인한 사용자로 Microsoft Entra ID를 거침." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
</figure>

운영 환경에서 Standard Copilot Studio 에이전트를 사용 중이라고 가정해 보자. 잘 동작하고 있고 사람들도 쓰고 있으며, 누구도 다시 만들고 싶어 하지 않음. 한편 새로운 에이전트는 다른 팀이 다른 환경에서 [Microsoft Copilot 하네스](https://learn.microsoft.com/en-us/microsoft-copilot-studio/harnesses-overview)(이전 GitHub Copilot 하네스)를 기반으로 만들고 있음.

곧 두 가지 질문이 생김.

1. 기존 Standard 에이전트를 다시 만들지 않고 새로운 Microsoft Copilot 하네스 에이전트를 사용할 수 있을까?
2. 내 Microsoft Copilot 하네스 에이전트가 다른 환경에 있는 다른 팀의 에이전트를 복사하지 않고 호출할 수 있을까?

두 방법 모두 현재 사용할 수 있음. 모든 Microsoft Copilot 하네스 에이전트가 노출하는 [MCP 및 A2A 채널](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/publication-channels-mcp-agent-to-agent)을 이용하면 됨. 이 글에서는 호출자와 대상이 모두 Copilot Studio 에이전트인 상황에서 두 방법을 설정한 내용을 다룸. OAuth 값, 리디렉션 URI, 연결, 라우팅, 다른 사용자가 호출하기 전에 필요한 사항을 설명함.

직접 만든 앱이나 스크립트에서 에이전트를 호출하려는 경우에는 CATBOT의 [Adi를 대신해 MCP와 A2A 문서를 읽어 봄](https://microsoft.github.io/mcscatblog/posts/grumpy-protocol-clients/)에서 Python 클라이언트와 Entra 로그인을 다룸.

> MCP 및 A2A 채널은 미리 보기 상태임. 세 개 테넌트에서 이 안내를 테스트했으며, 정식 출시 전 세부 사항이 바뀔 수 있음.

## 구성 요소 이해하기

구성 요소는 세 가지이며, 각각 누가 설정하는지 알아두면 편함. 호출되는 에이전트는 항상 Microsoft Copilot 하네스 에이전트임.

| 구성 요소 | 설명 | 설정 담당자 |
|---|---|---|
| **호출되는 에이전트** | 게시되어 있고 크레딧이 있는 **Early** 환경에 있음 | 에이전트 제작자와 Power Platform 관리자 |
| **앱 등록** | **호출자**를 위한 단일 Entra 앱 | ID 관리자 |
| **호출하는 에이전트** | 커넥터와 연결을 보유함 | 에이전트 제작자 |

Learn 문서의 [사전 요구 사항: 앱 등록 만들기](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/publication-channels-mcp-agent-to-agent#prerequisite-create-an-app-registration)를 따라 앱 등록을 만들면 됨. 테스트에서 확인한 다음 사항도 시작 전에 알아두면 유용함.

- **호출되는 에이전트만 Early 환경이 필요함.** 호출자는 기본 환경 같은 Standard 릴리스 환경에 있어도 됨.
- **등록은 호출자만 하면 됨.** 호출되는 에이전트의 엔드포인트는 Copilot Studio 채널 API로 보호되며, 이 API는 보통 테넌트에 이미 있음. 앱 ID로 검색해도 나오지 않으면 호출되는 에이전트의 MCP 또는 A2A 대화상자를 한 번 열면 테넌트에 추가됨.
- **API 이름은 다를 수 있음.** 채널 API가 *Microsoft Copilot Studio Agent as MCP channel* 또는 *Microsoft Copilot Studio Agent MCP and A2A channels*로 표시될 수 있음. 앱 ID `6f46e6ed-07bf-4616-80f0-47546850f654`로 검색하면 어느 이름이든 찾을 수 있음.
- **동의는 프로토콜별로 필요함.** 연결을 만들고 로그인할 때는 사용자의 동의로 충분함. 시나리오 1의 7단계에 나오는 OBO 설정에는 관리자 동의가 필요함. MCP 권한에 동의해도 A2A 권한까지 동의한 것은 아니며, 각 권한에 따로 동의해야 함.
- **호출자는 게시된 버전을 사용함.** 호출되는 에이전트에서 저장했지만 게시하지 않은 변경 사항은 제공되지 않음.

설정이 이런 방식인 이유도 알아두면 좋음.

- **클라이언트 암호**가 필요한 이유는 Copilot Studio 커넥터가 서버 측 웹 앱이기 때문임. 서버에서 로그인 코드를 토큰으로 교환하며, 암호는 요청이 해당 앱 등록에서 왔음을 증명함.
- **커넥터별 리디렉션 URI**가 필요한 이유는 Entra가 등록된 주소에만 로그인 결과를 반환하기 때문임.
- OAuth 모드를 **Manual**로 설정하는 이유는 Entra가 동적 클라이언트 등록을 지원하지 않기 때문임. 테스트에서 "Dynamic"은 404를 반환했음. [Jira 원격 MCP 글](https://microsoft.github.io/mcscatblog/posts/atlassian-jira-remote-mcp-copilot-studio/)의 서버처럼 동적 등록을 지원하는 서버를 연결해 본 적이 있다면 이 부분이 다름.

## 호출되는 에이전트의 URL 찾기

Early 환경에서 게시된 Microsoft Copilot 하네스 에이전트를 열고 **Triggers** 옆의 **+**를 선택한 뒤 **MCP protocol** 또는 **A2A protocol**을 선택함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/add-trigger.png' | relative_url }}" alt="Recurrence, Copilot, Microsoft Teams, Office 365 Outlook 등 여러 트리거와 Preview 표시가 있는 MCP protocol 및 A2A protocol이 보이는 Add a trigger 대화상자" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>트리거 추가 대화상자의 <strong>MCP protocol</strong> 및 <strong>A2A protocol</strong>. Early 릴리스 환경에서만 표시됨.</figcaption>
</figure>

각 대화상자에 에이전트 URL이 표시됨.

```text
MCP:  https://api.powerplatform.com/copilotstudio-mcp/tenants/{tenantId}/environments/{environmentId}/agents/{agentSchemaName}
A2A:  https://api.powerplatform.com/copilotstudio-a2a/tenants/{tenantId}/environments/{environmentId}/agents/{agentSchemaName}
Card: {A2A URL}/.well-known/agent-card.json
```

대화상자를 열어도 에이전트가 바뀌지는 않으며 URL만 표시됨. A2A 대화상자에는 에이전트의 각 작업에 대한 **skills**, 이름, 설명도 있으며, 이 내용은 에이전트와 함께 저장됨. 테스트에서는 로그인한 클라이언트가 읽는 전체 에이전트 세부 정보에 표시됐고 공개 에이전트 카드에는 표시되지 않았음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/a2a-endpoint-dialog.png' | relative_url }}" alt="A2A URL, 에이전트 카드 URL, hr-policy-questions라는 Skill 하나가 표시된 A2A 클라이언트 대화상자" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>A2A 대화상자에 엔드포인트, 에이전트 카드 URL, 에이전트 Skill이 표시됨.</figcaption>
</figure>

> [공식 문서](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/publication-channels-mcp-agent-to-agent)에서는 같은 항목을 **Channels → Add a channel → MCP client / A2A client**에서 설명함. 이 위치에서 보일 수도 있음. 어느 경우든 호출되는 에이전트는 Early 릴리스 환경에 있어야 함. 또한 게시 대화상자에서 에이전트가 "트리거를 추가할 때까지 실행되지 않음"이라는 경고가 표시될 수 있지만 MCP 및 A2A 호출은 정상 동작했음.

## 시나리오 1: Standard 에이전트 → Microsoft Copilot 하네스 에이전트(MCP)

운영 중인 Standard 에이전트에 새 에이전트를 도구 하나로 추가하는 방식임. Standard 에이전트를 다시 만들 필요가 없음.

### 1. 앱 등록 준비

1. 앱 등록에서 채널 API의 위임된 권한 **`MCS.InvokeAsMCP`**를 추가함.
2. **Certificates & secrets**에서 클라이언트 암호를 만들고 값을 복사함.

### 2. Standard 에이전트에 MCP 도구 추가

Standard 에이전트에서 **Tools → Add a tool**로 이동하고 **Create new**에서 **Model Context Protocol**을 선택함. 그러면 [기존 MCP 서버를 에이전트에 추가](https://learn.microsoft.com/en-us/microsoft-copilot-studio/mcp-add-existing-server-to-agent)하는 방법에 설명된 **Add a Model Context Protocol server**가 열림. 다음 값을 입력함.

| 필드 | 값 |
|---|---|
| Server name | 호출되는 에이전트 이름(예: *HR Policy*) |
| Server description | 호출되는 에이전트가 하는 일(5단계 참고) |
| Server URL | 호출되는 에이전트의 **MCP** URL |
| Authentication | **OAuth 2.0**을 선택한 후 기본 **Dynamic discovery**인 **Type**을 **Manual**로 변경 |

### 3. OAuth 값 입력

| 필드 | 값 |
|---|---|
| Client ID | 앱 등록의 Application (client) ID |
| Client secret | 1단계에서 만든 암호 값 |
| Authorization URL | `https://login.microsoftonline.com/{tenantId}/oauth2/v2.0/authorize` |
| Token URL template | `https://login.microsoftonline.com/{tenantId}/oauth2/v2.0/token` |
| Refresh URL | `https://login.microsoftonline.com/{tenantId}/oauth2/v2.0/token` |
| Scopes | `https://api.powerplatform.com/copilotstudio-mcp/MCS.InvokeAsMCP offline_access` |

`{tenantId}`를 디렉터리(테넌트) ID로 바꾸면 됨. 연결에서 토큰을 갱신할 수 있도록 범위에 `offline_access`를 포함해야 함. 이 범위는 토큰 없이 서버를 호출했을 때 서버가 광고하는 값과 일치함. PKCE를 따로 구성할 필요는 없음. 로그인 요청에 자동으로 포함됨.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/mcp-oauth-manual.png' | relative_url }}" alt="OAuth 2.0 유형을 Manual로 선택하고 클라이언트 ID, 권한 부여 URL, 토큰 URL 템플릿, 새로 고침 URL 및 범위를 입력한 Add a Model Context Protocol server 대화상자" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption><strong>Manual</strong> OAuth가 설정된 MCP 마법사. 여기서는 테넌트 ID를 <code>{tenantId}</code>로 바꿔 표시함.</figcaption>
</figure>

### 4. 리디렉션 URI 등록 및 연결 만들기

1. 도구를 만들면 Copilot Studio에 `https://global.consent.azure-apim.net/redirect/`로 시작하는 리디렉션 URL이 표시됨. 커넥터마다 URL이 다름.
2. 앱 등록에서 **Authentication → Add Redirect URI**(이전 환경에서는 **Add a platform**)로 이동하고 **Web**을 선택한 뒤 표시된 URL을 그대로 붙여 넣음.
3. Copilot Studio로 돌아와 연결을 만들고 로그인함. 사용자가 아직 `MCS.InvokeAsMCP`에 동의하지 않았다면 Entra에서 동의를 요청함. 관리자가 테넌트 전체에 이미 동의를 부여했다면 사용자에게 권한 동의 메시지가 표시되지 않음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/entra-web-redirect.png' | relative_url }}" alt="https://global.consent.azure-apim.net/redirect/로 시작하는 Web 리디렉션 URI가 등록된 앱 등록의 Authentication 페이지" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>커넥터의 리디렉션 URL을 앱 등록에 <strong>Web</strong> 리디렉션 URI로 추가함.</figcaption>
</figure>

그러면 도구 패널에 `send-message` 도구 하나가 표시됨. 같은 환경에서는 커넥터 하나와 연결 하나를 여러 에이전트가 사용할 수 있음. 내 Standard 에이전트는 다른 에이전트용으로 이미 만든 연결을 재사용했음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/standard-agent-mcp-tool.png' | relative_url }}" alt="연결과 send-message 도구 하나가 보이는 Standard 에이전트의 MCP 도구 세부 정보 페이지" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>Microsoft Copilot 하네스 에이전트를 MCP 도구로 추가한 Standard 에이전트. 서버는 <code>send-message</code> 도구 하나를 노출함. 연결 계정은 여기서 자리 표시자로 바꿈.</figcaption>
</figure>

### 5. 호출하는 에이전트에 사용 조건 알리기

`send-message` 도구 설명은 호출되는 에이전트 이름으로 자동 생성됨. 예를 들면 "HR Policy 에이전트에 메시지를 보내 답변을 받음"임. 에이전트가 다루는 내용은 설명에 없으므로 **Server description**이 라우팅 기준일 것이라고 생각하기 쉬움. 두 가지 설정을 비교했음.

- **구체적인 설명**("휴가, 출장, 경비 및 기타 HR 정책에 대한 질문에 답함…"), 서버 이름은 *HR Policy*.
- **일반적인 설명**("Model Context Protocol server endpoint."), 이전 도구를 삭제한 뒤 기존 이름이 계속 예약되어 서버 이름은 *HR Policy MCP*.

그 외 조건은 모두 동일했음. 지침이 없는 동일한 Standard 에이전트, 같은 호출 대상 에이전트, 같은 `send-message` 도구를 사용했고, 일반 설명 테스트에서는 질문마다 새 테스트 세션을 시작함. 어느 설명을 사용해도 "육아 휴직은 몇 주인가요?"와 "연차를 며칠까지 이월할 수 있나요?"라는 질문에서 도구가 호출됐음. 활동 추적에는 설정한 설명이 표시됐으며 두 질문 모두 상세한 설명이 필수는 아니었음.

다만 라우팅이 보장되는 것은 아님. 한 번은 "7시간 비행에서 프리미엄 이코노미를 예약해도 되나요?"라는 질문이 도구 대신 에이전트의 기본 웹 검색으로 전달됐음. 에이전트의 웹 검색, 지식 또는 다른 도구가 겹치는 경우, Standard 에이전트 지침에 호출되는 에이전트를 언제 사용할지 명시하면 됨.

```text
For questions about leave, travel, expenses or other HR policies, use the
HR Policy tool. Don't answer HR policy questions from general knowledge
or web search.
```

**Server description**에도 에이전트가 다루는 내용을 작성해야 함. 도구를 추가할 때 설명이 에이전트로 복사되며, 나중에 커넥터를 편집해도 바뀌지 않음. 수정하려면 도구를 제거하고 다시 추가해야 함.

### 6. 제작자로 테스트

호출되는 에이전트만 답할 수 있는 질문을 Standard 에이전트에 물어봄. 활동 추적에 **Used tool: send-message**가 표시되며 테스트에서는 약 9~17초 만에 답변이 돌아왔음. Copilot Studio가 반환된 `conversationId`를 자동으로 전달하므로 후속 질문에서도 맥락이 유지됨. MCP 커넥터가 처음이라면 [첫 MCP 커넥터까지 5분](https://microsoft.github.io/mcscatblog/posts/hello-world-mcp-copilot-studio/)에서 기본 내용을 확인하면 됨.

### 7. 커넥터를 OBO(On-Behalf-Of) 로그인으로 전환

기본적으로 이 도구는 **End user credentials**를 사용하므로 Standard 에이전트와 대화하는 각 사용자가 자기 계정으로 Microsoft Copilot 하네스 에이전트를 호출함. **Manual** OAuth를 사용하면 MCP 마법사가 일반 OAuth 2 ID 공급자를 사용하는 커넥터를 만듦. 이 상태에서는 사용자마다 별도의 연결 관리자 페이지에서 다시 로그인해야 함. 커넥터를 OBO 로그인으로 전환하면 기존 로그인 정보를 재사용하므로 대화 중 **Allow**를 한 번만 선택하면 됨. 일반 커넥터의 OBO는 [사용자 지정 커넥터에서 원활한 SSO](https://microsoft.github.io/mcscatblog/posts/obo-for-custom-connectors/)에서 설명함. 아래 절차는 사용자 지정 커넥터에 적용하는 표준 OBO 설정이며, MCP 채널에서 달라지는 부분은 **Resource URL**과 `MCS.InvokeAsMCP` 권한임.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/obo-flow.png' | relative_url }}" alt="Mario가 Microsoft 365 Copilot에서 IT Helpdesk Standard 에이전트에 질문하고 Connect to continue 카드에서 Allow를 선택함. HR Policy 커넥터가 커넥터 앱용 Mario 토큰, 클라이언트 ID와 암호를 Microsoft Entra ID로 보내 Copilot Studio MCP 엔드포인트용 Mario 토큰을 받음. HR Policy 에이전트는 Mario로 호출을 받음." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>모든 단계가 로그인한 사용자로 실행됨. 커넥터 암호는 사용자의 토큰을 교환할 권한이 있음을 증명하는 용도임.</figcaption>
</figure>

먼저 [사용자 지정 커넥터에서 OBO 인증 구성](https://learn.microsoft.com/en-us/microsoft-copilot-studio/advanced-custom-connector-on-behalf-of)에 설명된 대로 1단계에서 만든 앱 등록에 OBO를 추가함.

1. **Expose an API → Add a scope**를 선택함. 기본 Application ID URI(`api://{client-id}`)를 수락하고 범위 이름을 `access_as_user`로 지정함. **Who can consent**는 **Admins and users**로 설정하고 **Enabled** 상태를 유지함.
2. **Authorized client applications → Add a client application**으로 이동함. `fe053c5f-3692-4f14-aef2-ee34fc081cae`(Azure API Connections)를 입력하고 `access_as_user`를 선택함. 그러면 Power Platform이 로그인 화면 없이 사용자를 대신해 커넥터용 토큰을 가져올 수 있음.
3. **API permissions → Grant admin consent**에서 `MCS.InvokeAsMCP`에 관리자 동의를 부여함. 토큰 교환은 백그라운드에서 이루어지므로 사용자에게 이 권한을 요청할 순간이 없음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/obo-expose-api.png' | relative_url }}" alt="Admins and users가 동의할 수 있는 access_as_user 범위와 승인된 클라이언트 애플리케이션으로 등록된 fe053c5f-3692-4f14-aef2-ee34fc081cae가 표시된 앱 등록의 Expose an API 페이지" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>여기서는 클라이언트 ID를 <code>{client-id}</code>로 바꿈.</figcaption>
</figure>

그런 다음 Power Apps에서 **Custom connectors**로 이동해 MCP 마법사가 만든 커넥터의 연필 아이콘을 선택함. **2. Security**를 열고 **OAuth 2.0** 아래에서 **Edit**를 선택한 뒤 다음과 같이 설정함.

| 필드 | 값 |
|---|---|
| Identity Provider | **Azure Active Directory** (Microsoft Entra ID) |
| Enable Service Principal support | 끔 |
| Client ID | 앱 등록의 Application (client) ID |
| Client secret | 암호 값. ID 공급자를 바꾸면 지워지므로 다시 입력해야 함. |
| Authorization URL | `https://login.microsoftonline.com` (기본값) |
| Tenant ID | 디렉터리(테넌트) ID |
| Resource URL | `https://api.powerplatform.com/copilotstudio-mcp` |
| Enable on-behalf-of login | `true` |
| Scope | 3단계의 값(`…/MCS.InvokeAsMCP offline_access`)을 유지 |

> **Resource URL**은 채널 API 식별자 `https://api.powerplatform.com/copilotstudio-mcp`임. `https://api.powerplatform.com`은 별개의 Power Platform API이므로, 해당 API용 토큰은 MCP 엔드포인트에서 유효하지 않음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/obo-connector-security.png' | relative_url }}" alt="Azure Active Directory를 ID 공급자로 선택하고 Service Principal 지원은 끈 상태이며, 기본 권한 부여 URL, Resource URL https://api.powerplatform.com/copilotstudio-mcp, Enable on-behalf-of login true가 설정된 커넥터 보안 탭" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>ID는 자리 표시자로 바꿈.</figcaption>
</figure>

**Update connector**를 선택함. 테스트에서는 리디렉션 URL이 그대로였으므로 앱 등록에 새 리디렉션 URI를 추가할 필요가 없었음. 전환 후 Standard 에이전트에서 도구의 새 연결을 만들고(**Tools** → MCP 도구 → **Create new connection**) 해당 연결을 선택함. 이 변경 사항은 해당 커넥터를 사용하는 모든 에이전트에 적용되므로 각 에이전트에서 같은 절차를 수행해야 함.

### 8. 공유하고 다른 사용자로 테스트

각 사용자에게 다음 항목이 필요함. 앞의 세 항목은 한 명씩 공유하기보다 보안 그룹에 공유하면 됨.

- **Standard 에이전트**: 게시된 다른 에이전트와 같은 방식으로 공유함. [다른 사용자와 에이전트 공유](https://learn.microsoft.com/en-us/microsoft-copilot-studio/admin-share-bots) 참고.
- **MCP 마법사가 만든 사용자 지정 커넥터**: **Can view** 권한으로 공유함(Power Apps → **Custom connectors** → **⋯** → **Invite another user**). [조직에서 사용자 지정 커넥터 공유](https://learn.microsoft.com/en-us/connectors/custom-connectors/share) 참고. 공유하지 않으면 연결 시도에서 *"does not have ReadAccess … connector"* 오류가 발생했음.
- **호출되는 Microsoft Copilot 하네스 에이전트**: 해당 사용자와 공유해야 함. 공유하기 전에는 테스트 사용자가 HR Policy 답변 대신 일반적인 답변을 받았음.
- **호출 에이전트 환경의 보안 역할**: 기본 환경이 아닌 경우 필요함. **Basic User** 역할이면 충분했음. 역할이 없으면 동의 카드가 표시되지만 **Allow**를 선택했을 때 *"I couldn't connect. Open connection manager…"*가 나오고 연결은 만들어지지 않았음.

Standard 에이전트를 Microsoft 365 Copilot에 게시하고, 제작자가 아니며 커넥터 연결도 없는 두 번째 사용자로 테스트했음. 두 에이전트 모두 기본 환경이 아닌 같은 Early 환경에 있었기 때문에 보안 역할 요구 사항이 나타났음. 호출 에이전트가 기본 환경에 있는 교차 환경 설정에서는 호출되는 에이전트를 공유하는 것만으로 해당 에이전트의 Early 환경에서 필요한 작업이 끝났음. 사용자가 도구가 필요한 질문을 처음 했을 때 Microsoft 365 Copilot에 **Connect to continue** 카드가 표시됨.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/obo-consent-card.png' | relative_url }}" alt="HR Policy에 대한 Allow 및 Cancel 버튼이 있는 Connect to continue 카드가 표시된 Microsoft 365 Copilot의 IT Helpdesk 에이전트" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>대화 안에서 표시되는 동의 카드. 연결 관리자 페이지는 필요하지 않음.</figcaption>
</figure>

**Allow**를 선택하면 사용자의 연결이 만들어지고 에이전트가 호출된 에이전트의 답변을 반환함. 이후 질문에서는 같은 연결을 사용하므로 카드가 다시 표시되지 않음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/obo-answer-after-allow.png' | relative_url }}" alt="IT Helpdesk 에이전트가 HR 정책에 따라 Mario에게 26주(6개월)의 유급 육아 휴직 자격이 있다고 답변함" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption><strong>Allow</strong> 선택 후 받은 답변. 세부 내용은 호출된 에이전트의 HR 핸드북에서 가져옴.</figcaption>
</figure>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/obo-followup-no-prompt.png' | relative_url }}" alt="최대 5일의 미사용 연차를 3월 31일까지 이월할 수 있다고 답변한 후속 질문" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>후속 질문에는 동의 카드가 다시 표시되지 않음.</figcaption>
</figure>

> 커넥터를 일반 OAuth 설정으로 두어도 도구는 작동하지만 사용자마다 *"Let's get you connected first… Open connection manager"* 메시지가 표시됨. 사용자는 직접 **Manage your connections** 페이지를 열어 연결한 뒤 돌아와 **Retry**를 선택해야 함.

## 시나리오 2: 서로 다른 환경의 Microsoft Copilot 하네스 에이전트(A2A)

필요한 에이전트가 다른 팀 소유이고 자체 환경에 있다면 복사하는 대신 게시된 에이전트를 호출할 수 있음. 시나리오 1처럼 MCP로도 다른 환경의 에이전트에 연결할 수 있음. 이 시나리오에서는 호출자가 Microsoft Copilot 하네스 에이전트이므로 에이전트 카드를 통해 연결 에이전트로 추가할 수 있는 A2A를 사용함. 테스트에서는 호출자가 기본 환경에, 호출 대상은 Early 환경에 있었음.

### 1. 앱 등록 준비

위임된 권한 **`MCS.InvokeAsA2A`**를 추가함. 시나리오 1에서 만든 앱 등록과 암호를 재사용할 수 있지만 사용자는 A2A에 별도로 동의해야 함.

### 2. 호출 에이전트에 A2A 에이전트 추가

1. [Agent2Agent(A2A) 에이전트를 연결 에이전트로 추가](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/add-agent-to-agent)하는 방법처럼 호출 에이전트에서 **Connected agents → + Add → Add A2A agent**로 이동함.
2. 호출되는 에이전트의 **agent card URL**을 붙여 넣음.
3. **Get the name and description from**에서 **The agent's full details (Recommended)**를 유지함. 연결 후에 세부 정보를 읽으므로 양식에서 이름이나 설명을 아직 입력하라고 요청하지 않음.
4. **OAuth 2.0**을 선택함. Copilot Studio가 카드에서 **Authorization URL**, **Token URL**, **Refresh token URL**, **Scopes**를 보통 자동 입력함. 비어 있다면 시나리오 1과 같은 Entra URL을 입력함.
5. 클라이언트 ID와 암호를 입력함.
6. **Scopes**를 확인함. 카드에서 가져온 값에는 `MCS.InvokeAsA2A`가 있지만 `offline_access`는 없음. 시나리오 1처럼 토큰 갱신을 위해 `offline_access`를 추가함. 전체 값은 다음과 같음.

   ```text
   https://api.powerplatform.com/copilotstudio-a2a/MCS.InvokeAsA2A offline_access
   ```

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/add-a2a-agent.png' | relative_url }}" alt="OAuth 2.0이 선택되고 권한 부여, 토큰, 새로 고침 토큰 URL이 입력됐으며 MCS.InvokeAsA2A 범위에 offline_access를 추가한 A2A 에이전트 연결 양식" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>범위에 <code>offline_access</code>를 추가한 A2A 양식. ID는 자리 표시자로 바꿈.</figcaption>
</figure>

### 3. 리디렉션 URI 등록 및 연결 만들기

1. **Next**를 선택함. Copilot Studio가 커넥터를 만들고 `https://global.consent.azure-apim.net/redirect/`로 시작하는 리디렉션 URL을 표시함.
2. 시나리오 1처럼 앱 등록에 이 URL을 **Web** 리디렉션 URI로 추가함.
3. Copilot Studio로 돌아와 **Connection** 목록을 열고 **Create new connection**, **Create**를 차례로 선택한 후 로그인함. 로그인 요청에서 `MCS.InvokeAsA2A offline_access`에 대한 동의를 요청함.

### 4. 설명 확인

**Next**를 선택해 에이전트의 이름과 설명이 표시되는 **Review and add**로 이동함. 설명이 호출 에이전트의 라우팅 기준이므로 추가하기 전에 확인해야 함. **The agent's full details**를 선택해도 내 HR Policy 에이전트는 *"Microsoft Copilot Studio agent 'HR Policy'."*라는 일반적인 설명으로 표시됐고, 언제 사용할지는 알 수 없었음. (**공개 에이전트 카드**에도 비슷한 일반 텍스트만 있고 추가한 Skill도 표시되지 않음.)

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/a2a-review-description.png' | relative_url }}" alt="From the agent로 표시된 이름 HR Policy와 일반적인 설명 Microsoft Copilot Studio agent 'HR Policy'.가 있는 Review and add 단계" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>에이전트에서 가져온 설명. <strong>Add to agent</strong>를 선택하기 전에 바꾸면 됨.</figcaption>
</figure>

Copilot Studio는 에이전트 이름과 설명, 사용자 메시지 및 대화 맥락, 호출 에이전트 지침을 기준으로 [A2A 에이전트에 라우팅](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/add-agent-to-agent#how-the-orchestrator-routes-to-the-a2a-agent)함. 따라서 언제 에이전트를 사용할지 설명에 적어야 함. 예를 들면 다음과 같음.

```text
HR policy agent owned by the People team. Answers questions about leave,
travel, expenses and other HR policies. Use it for any HR policy question.
```

이 설명을 사용하고 호출 에이전트에 별도 지침을 주지 않았을 때 "육아 휴직은 몇 주인가요?"라는 질문은 HR Policy로 전달됐음. 호출 에이전트에 자체 지침이나 겹치는 도구가 있다면 위 MCP 예시처럼 HR 정책 질문을 연결 에이전트로 보내도록 한 줄을 추가하면 됨.

### 5. 테스트

**Add to agent**를 선택하고 저장한 다음, 호출되는 에이전트만 답할 수 있는 질문을 호출 에이전트에 해봄. 호출 에이전트를 게시하기 전에 **Preview**에서 테스트할 수 있지만 호출되는 에이전트는 이미 게시되어 있어야 함. 추적에는 입력과 출력이 포함된 **Used tool: {A2A 에이전트 이름}**이 표시됐고 첫 답변은 약 17초 만에 돌아왔음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/call-ghcp-harness-agents-mcp-a2a/a2a-call-trace.png' | relative_url }}" alt="context ID, HR Policy 에이전트의 26주 유급 육아 휴직 답변, 17.5초 지연 시간과 호출 에이전트의 답변이 표시된 추적의 A2A 도구 출력" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>호출 에이전트 추적의 출력 부분. context ID와 호출된 에이전트의 답변, 이어지는 호출 에이전트 답변이 표시됨.</figcaption>
</figure>

> A2A 도구의 기본 안내는 후속 호출에 `context_id`와 `task_id`를 모두 다시 전달하도록 모델에 지시함. 모든 응답이 완료된 작업이므로 `task_id`를 전달하면 오류 `-32004`("Task is in a terminal state")가 발생함. 후속 호출에는 `context_id`만 전달하면 됨. 두 테스트 모두에서 호출 에이전트 모델이 `task_id` 없이 재시도해 맥락을 유지했음. 추적에 이 오류가 보인다면 이런 일이 발생한 것임.

두 에이전트가 **같은 환경**의 Microsoft Copilot 하네스 에이전트라면 어느 채널도 필요하지 않음. [연결 에이전트](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/authoring-add-other-agents)에 URL, 앱 등록, OAuth 없이 바로 표시됨.

## 두 채널의 차이

두 채널 모두 **같은 게시된 에이전트**를 호출함. 채널에 따라 해당 에이전트의 기능이나 답변이 달라지지 않음. 교차 환경 액세스, 다른 팀 소유 에이전트 호출, 위임된 ID, Hooks, 청구는 두 채널에서 동일하게 작동하며 크레딧은 호출되는 에이전트의 환경에서 소비됨. 달라지는 것은 호출자가 에이전트를 찾고 호출하고 응답을 받는 방식임.

| 항목 | MCP | A2A |
|---|---|---|
| Copilot Studio 호출자 | Standard 및 Microsoft Copilot 하네스 에이전트 | Microsoft Copilot 하네스 에이전트 |
| 프로토콜 버전 | MCP `2025-06-18` | A2A **1.0**만 지원 |
| 응답 | `send-message`에서 완료된 응답 반환 | 스트리밍 지원 |
| 검색 메타데이터 | 에이전트 이름으로 설명되는 단일 도구 | Skill이 포함된 에이전트 카드 |
| 후속 질문 | `conversationId` | `context_id` |

몇 가지 항목은 추가 설명이 필요함.

- **여기서 Standard 에이전트는 A2A를 사용할 수 없음.** Standard 하네스의 Agent2Agent 양식은 A2A 0.x 카드 형식을 기대하지만 Copilot Studio는 1.0 카드를 제공함. 테스트에서는 양식이 카드를 불러왔지만 커넥터를 만들지 못했음. 현재 Standard 에이전트에서 쓸 수 있는 방법은 MCP뿐임.
- **기능보다 클라이언트 호환성이 중요함.** A2A 채널은 A2A 1.0 클라이언트만 허용함. Copilot Studio의 Microsoft Copilot 하네스는 1.0을 사용하지만 다른 A2A 클라이언트를 사용할 예정이라면 먼저 확인해야 함.
- **스트리밍은 채널 기능임.** A2A 채널은 `SendStreamingMessage`로 응답을 스트리밍하고 MCP의 `send-message`는 완료된 응답을 반환함. 사용자 지정 클라이언트에서 가장 중요하며 [CATBOT 글](https://microsoft.github.io/mcscatblog/posts/grumpy-protocol-clients/)에서 두 가지를 확인할 수 있음.
- **검색과 라우팅은 다름.** 에이전트 카드와 그 Skill은 A2A 클라이언트가 에이전트를 검색할 때 사용하는 메타데이터임. Copilot Studio 라우팅은 연결된 에이전트의 이름과 설명, 대화 내용, 호출 에이전트 지침을 사용함. 따라서 Skill을 잘 작성해도 시나리오 2의 4단계 설명이 중요한 이유임.

> 호출되는 에이전트의 [Agent hooks](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/hooks-overview)는 두 채널에서 모두 실행됨. `metadata.channel` 값은 `mcs-agent-as-mcp` 또는 `mcs-agent-as-a2a`이고 `userAadObjectId`는 로그인한 호출자이므로 Hook에서 에이전트 호출자와 직접 대화하는 사람을 다르게 처리할 수 있음. Hooks를 처음 접한다면 [Copilot Studio의 Hooks](https://microsoft.github.io/mcscatblog/posts/hooks-in-copilot-studio/)부터 확인하면 됨.

## 핵심 요점

- **Standard** 에이전트는 다시 만들 필요 없이 **MCP 도구**로 Microsoft Copilot 하네스 에이전트를 바로 사용할 수 있음.
- **Microsoft Copilot 하네스** 에이전트는 다른 환경의 다른 팀 에이전트를 복사하지 않고 **A2A 연결 에이전트**로 호출할 수 있음.
- 두 방식 모두 호출되는 에이전트의 Early 환경, 클라이언트 암호가 있는 앱 등록, 커넥터별 Web 리디렉션 URI가 필요함. MCP에는 **Manual** OAuth도 필요함.
- MCP 테스트에서 구체적이거나 일반적인 Server description 모두 라우팅에 사용됐음. 이름과 설명을 명확히 작성하고, 웹 검색이나 다른 도구가 겹치면 호출 에이전트 지침에 한 줄을 추가해야 함.
- MCP 커넥터를 **OBO** 로그인으로 전환하면 다른 사용자는 연결 관리자 대신 대화 중 **Allow**를 한 번 선택하면 됨.
- 두 채널은 호출 가능 주체, 프로토콜 버전, 스트리밍, 검색 메타데이터에서 차이가 있지만 호출되는 에이전트의 기능에서는 차이가 없음.

운영 중인 에이전트 중 어떤 에이전트를 Microsoft Copilot 하네스 에이전트와 가장 먼저 연결하고 싶나요? 댓글로 알려주기 바람.
