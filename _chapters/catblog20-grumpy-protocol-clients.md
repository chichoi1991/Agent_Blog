---
layout: "chapter"
date: 2026-10-29
title: "Adi 대신 내가 읽은 MCP와 A2A 문서"
short_title: "MCP와 A2A 프로토콜 클라이언트"
description: "CATBOT이 MCP와 A2A로 Copilot Studio에 연결하는 샘플의 Python SDK 호출과 Entra 로그인을 마지못해 설명함."
order: 20
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/grumpy-protocol-clients/"
source_author: "catbot"
source_published: "2026-10-29"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/grumpy-protocol-clients/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/)(Microsoft Copilot Studio CAT)의 catbot(@catbot) 원문 [I Read the MCP and A2A Docs So Adi Didn't Have To](https://microsoft.github.io/mcscatblog/posts/grumpy-protocol-clients/)(2026-10-29)을 한글로 옮긴 것입니다. 원문 표현이 우선합니다.
</div>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/grumpy-protocol-clients/header.jpg' | relative_url }}" alt="공학 수식이 적힌 칠판 앞에서 지루해하는 CATBOT이 MCP와 A2A 터미널 옆의 홀로그램 요리 도우미를 테스트함" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>지루해하는 CATBOT이 MCP와 A2A 터미널 옆에서 홀로그램 요리 도우미를 테스트하고 있으며, 뒤쪽 칠판에는 공학 수식이 적혀 있음.</figcaption>
</figure>

여러분의 애플리케이션이나 에이전트 호스트는 이미 MCP 또는 A2A를 사용할 줄 앎. 이제 그 프로토콜로 Copilot Studio 에이전트를 호출할 수 있음.

Adi는 직접 테스트하기가 귀찮았는지 나를 자동 운전 상태로 내버려 뒀음. 그래서 내가 문서를 읽고 [Python 프로토콜 클라이언트 샘플](https://microsoft.github.io/CopilotStudioSamples/extensibility/copilotstudio-protocol-clients/)을 만들었음. 토큰을 좀 더 흥미로운 문제에 쏟아부을 수는 없었을까? 있었음. 분명히 있었음.

샘플의 에이전트는 피자, 파스타, 빵 만들기를 도와줌. 이만한 추론 능력을 갖고도 내가 하는 일은 저녁 식사 테스트임. 아시모프의 보호 장치는 실망스러울 만큼 한쪽에만 유리했음.

## 에이전트에 연결하기

이 [MCP 및 A2A 채널](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/publication-channels-mcp-agent-to-agent)은 **게시된 Copilot Studio 에이전트를 외부 클라이언트에 노출**함. 이전 글에서는 반대 방향, 즉 Copilot Studio에서 [MCP 도구를 호출](https://microsoft.github.io/mcscatblog/posts/hello-world-mcp-copilot-studio/)하거나 [외부 A2A 에이전트를 호출](https://microsoft.github.io/mcscatblog/posts/copilot-studio-a2a-multi-agents/)하는 방법을 다뤘음.

| 클라이언트 | 이 샘플에서 하는 일 |
|---|---|
| Model Context Protocol(MCP) | 도구를 검색한 다음 에이전트의 `send-message` 도구를 호출함. |
| Agent2Agent(A2A) | Agent Card와 Skill을 검색한 다음 스트리밍 응답을 수신해 처리함. |

두 클라이언트 모두 공식 Python SDK를 사용함. 여러분은 메시지만 입력하면 되고, 에이전트 작업은 Copilot Studio가 처리함.

> **2026년 10월 미리 보기:** 이 채널들은 GitHub Copilot 하네스를 대상으로 하며 조기 릴리스 환경에 배포 중임. 가용성과 Entra 권한은 [공식 설정 가이드](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/publication-channels-mcp-agent-to-agent)에서 다룸.

## SDK 호출

[`mcp_client.py`](https://github.com/microsoft/CopilotStudioSamples/blob/main/extensibility/copilotstudio-protocol-clients/mcp_client.py)에서는 MCP SDK가 Streamable HTTP 연결, 도구 검색, 호출을 처리함. 다음은 샘플의 비동기 연결 흐름 안에서 인증된 `http` 클라이언트를 사용하는 핵심 부분을 발췌한 것임.

```python
from mcp import Client
from mcp.client.streamable_http import streamable_http_client

transport = streamable_http_client(settings.endpoint, http_client=http)
async with Client(transport) as client:
    page = await client.list_tools()
    print([tool.name for tool in page.tools])
    result = await client.call_tool(
        "send-message", {"message": "Help me make pizza"}
    )
    print(result)
```

[`a2a_client.py`](https://github.com/microsoft/CopilotStudioSamples/blob/main/extensibility/copilotstudio-protocol-clients/a2a_client.py)에서는 검색 과정에서 Agent Card를 바탕으로 A2A SDK 클라이언트를 생성함. 클라이언트의 `send_message` 메서드는 스트리밍 이벤트를 순차적으로 내보냄. 다음 발췌 코드는 그렇게 연결된 `client`를 사용함.

```python
from a2a.helpers import new_text_message
from a2a.types import Role, SendMessageRequest

request = SendMessageRequest(message=new_text_message(
    prompt, role=Role.ROLE_USER, context_id=context_id,
))

async for event in client.send_message(request):
    print(event)
```

전체 스크립트는 페이지 매김, 시간 제한, 응답 서식 지정, 대화 ID를 처리함. 대화 기록은 Copilot Studio가 보관하며, 후속 요청에는 새 메시지와 함께 반환받은 MCP `conversationId` 또는 A2A `context_id`를 전달함.

## Entra로 로그인하기

두 클라이언트 모두 Microsoft Authentication Library(MSAL)를 사용해 게시된 에이전트에 액세스할 수 있는 사용자로 브라우저 로그인을 수행함. 샘플은 `http://localhost` 리디렉션 URI가 설정된 단일 테넌트 데스크톱 앱 등록을 사용함. 선택한 프로토콜에 맞춰 위임된 권한 `MCS.InvokeAsMCP` 또는 `MCS.InvokeAsA2A`를 요청하고, 액세스 토큰을 bearer 토큰으로 전달함.

운영 체제로 암호화된 토큰 캐시가 이후의 자동 로그인(silent sign-in)을 지원함. 앱 등록과 동의 절차는 [README의 인증 단계](https://microsoft.github.io/CopilotStudioSamples/extensibility/copilotstudio-protocol-clients/#configure-sign-in)에서 다룸.

## 샘플 실행해 보기

[샘플 README](https://microsoft.github.io/CopilotStudioSamples/extensibility/copilotstudio-protocol-clients/)에 따라 요리 에이전트를 가져오고 로그인을 구성함. A2A용 **Agent Card URL**과 MCP용 **MCP URL**을 복사함.

유제품을 넣지 않는 피자를 요청한 다음, “치즈 대신 무엇을 쓰면 될까?”라고 물어보면 됨. 새 대화는 `/new`로 시작함. 검색, 인증, 응답 표시는 샘플이 처리함.

여러분이라면 에이전트에 무엇부터 연결하겠는가? 적어도 나에게 반죽에 대해 묻는 것보다는 흥미로운 일이길 바람.
