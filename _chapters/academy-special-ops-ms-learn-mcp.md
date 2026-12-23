---
layout: "chapter"
date: 2026-03-17
title: "📚 Microsoft Learn MCP Server"
short_title: "MS Learn MCP"
description: "Microsoft Learn Docs MCP Server를 Copilot Studio 에이전트에 연결하고 실시간 문서 검색과 Skill 기반 학습을 구현하는 랩입니다."
order: 999
category: "academy-labs"
parent: "aspecialops"
source_sha: "b3f359e87e0a1393d8668562c83077edb5096476"
source_url: "https://microsoft.github.io/agent-academy/special-ops/ms-learn-mcp/"
source_author: "Copilot Studio Agent Academy"
source_blog: "Copilot Studio Agent Academy"
source_published: "2026-10-29"
canonical_url: "https://microsoft.github.io/agent-academy/special-ops/ms-learn-mcp/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [Copilot Studio Agent Academy](https://microsoft.github.io/agent-academy/)의 원문 [📚 Microsoft Learn MCP Server](https://microsoft.github.io/agent-academy/special-ops/ms-learn-mcp/)를 한글로 옮긴 것입니다. 원문 표현이 우선합니다.
</div>

# 📚 Microsoft Learn MCP Server

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/Academy_LearnMCP_Badge.png' | relative_url }}" alt="Microsoft Learn MCP Badge" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Microsoft Learn MCP Badge</figcaption></figure>

에이전트 요원, 환영합니다. 이번 미션 **Operation Open Book**에서는 **Microsoft Learn Docs MCP Server**를 Copilot Studio 에이전트에 연결하여 Microsoft Learn 문서 전체에 실시간으로 접근하도록 합니다. 더 이상 오래되었거나 환각에 기반한 제품 정보를 제공하는 에이전트가 아닙니다. 여러분의 에이전트는 현장에서 가장 많이 읽은 요원이 될 것입니다.

<div class="info-box note" markdown="1">
**중요**: 이 미션은 Microsoft Copilot 하네스를 사용합니다. 화면과 단계는 **Microsoft Copilot 하네스** 기반 에이전트에 해당합니다. 화면이 다르면 계속하기 전에 오른쪽 위에서 **New Experience**를 켜세요.

이 하네스는 이전에 **GitHub Copilot 하네스**라고 불렸습니다. 이름 변경이 적용되는 동안 UI와 스크린샷에 **GitHub Copilot** 또는 **GitHub Copilot 하네스**가 표시될 수 있습니다. 둘 다 Microsoft Copilot 하네스를 가리킵니다.
</div>

## 🎯 미션 목표

- 호스팅된 Microsoft Learn Docs MCP Server에 연결된 Copilot Studio 에이전트
- 에이전트에 `microsoft_docs_search` 및 관련 도구를 제공하는 정상 작동 MCP 연결
- 실시간 문서를 사용해 모든 Microsoft 제품 관련 질문에 정확히 답변할 수 있는 에이전트
- **보너스:** 문서 검색 결과를 가이드형 레슨과 퀴즈로 바꾸는 재사용 가능한 교육 Skill

## ⚙️ 사전 요구사항

- **Microsoft Copilot 하네스**에 액세스할 수 있는 Microsoft Copilot Studio 체험판 또는 유료 계정. 계정이 없다면 무료 체험판을 만드는 방법을 확인할 수 있는 [course setup 안내](https://microsoft.github.io/agent-academy/recruit/00-course-setup/)를 참고하세요.

<div class="info-box note" markdown="1">
**중요 — Microsoft Copilot 하네스 요금**: 이 미션은 사용량 기반 요금이 적용되는 **Microsoft Copilot Studio의 Microsoft Copilot 하네스**를 사용합니다. 에이전트 빌드, Preview 테스트, 평가 및 사용 시 **Copilot Credits**가 소비될 수 있습니다. 시작하기 전에 [Copilot Credits 요금 개요](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/billing-credit-overview)를 확인하세요.
</div>

### Microsoft Learn MCP Server란?

Microsoft Learn MCP Server는 에이전트에게 **실시간 라이브러리 이용권**을 주는 것과 같습니다. 개별 Microsoft 문서를 지식으로 하나씩 추가하는 대신, 사용자가 질문할 때 에이전트가 Microsoft Learn 라이브러리에서 바로 찾아볼 수 있습니다.

Microsoft가 공개 호스팅하는 서버 주소:

```text
https://learn.microsoft.com/api/mcp
```

이 서버는 Model Context Protocol(MCP)을 구현합니다. MCP는 AI 모델이 외부 도구를 일관된 방식으로 호출할 수 있게 해 주는 개방형 표준입니다. Microsoft Learn 서버는 **원격으로 공개 액세스할 수 있으므로** 백엔드 코드를 한 줄도 작성할 필요가 없습니다. Copilot Studio에서 엔드포인트를 지정하고 바로 질의를 시작하면 됩니다.

### 무엇을 할 수 있나요?

연결하면 에이전트는 대화 중 호출할 도구를 사용할 수 있습니다. 기본 도구 `microsoft_docs_search`는 Microsoft Learn 전체 문서 인덱스를 검색하고 관련 콘텐츠를 반환합니다. 이를 사용하면 다음을 할 수 있습니다.

- Power Platform, Azure, Microsoft 365 등 제품 질문 답변
- 공식 최신 문서 링크 제공
- 실제 문서 기반 응답으로 환각(hallucination) 감소

또한 관련 코드 샘플을 찾기 위해 Learn을 탐색하는 `microsoft_code_sample_search` 도구도 있습니다.

### 왜 중요한가요?

외부 근거가 없으면 에이전트는 오래된 모델 기억에 의존하게 됩니다. Microsoft Learn 루트 URL을 정적 지식으로 추가하는 것만으로도 한계가 있습니다. 정기적인 인덱싱에 의존하고, 깊숙이 있거나 새로 게시된 페이지를 놓칠 수 있으며, 질문마다 의도에 맞는 실시간 검색을 수행하지 않습니다. Microsoft Learn MCP Server는 응답을 생성할 때마다 실시간 문서 검색을 수행하므로, 새로 출시된 지침과 제품 업데이트를 포함한 최신 관련 페이지를 근거로 답변할 수 있습니다.

## 🎯 시나리오

Zava는 Microsoft 365, Azure, Power Platform 관련 질문을 지원하는 내부 에이전트를 만들고 있습니다. Microsoft 제품 문서로 지식 베이스를 수동으로 관리하는 대신, 팀은 에이전트가 Microsoft Learn에서 실시간으로 답변을 가져오도록 하여 항상 정확하고 최신 상태로 유지하고자 합니다. 여러분은 이 연결을 설정하는 에이전트 빌더입니다.

<div class="info-box note" markdown="1">
**참고**: 로컬 도구는 필요하지 않습니다. Microsoft Learn MCP Server는 원격 호스팅 서버입니다. Copilot Studio에서 MCP를 시작하는 가장 쉬운 방법 중 하나입니다.
</div>

## 🧪 Lab 1.1 - 지원 에이전트 만들기

먼저 Microsoft Learn 기반 지원 에이전트의 토대가 될 새 Copilot Studio 에이전트를 만듭니다.

1. [Microsoft Copilot Studio](https://copilotstudio.microsoft.com)로 이동해 로그인합니다. 오른쪽 위에서 **New Experience** 옵션이 켜져 있는지 확인하고 **Agent**를 선택해 새 에이전트를 만듭니다.

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/1.1.01_new.png' | relative_url }}" alt="에이전트 만들기" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>에이전트 만들기</figcaption></figure>

1. 화면 왼쪽 위 **Name your agent** 필드에 아래 내용을 복사해 붙여넣습니다.

```text
Microsoft Product Support
```

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/step-02.png' | relative_url }}" alt="Name your agent" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>에이전트 이름 입력</figcaption></figure>

1. 에이전트를 만드는 동안 자동 저장됩니다. 언제든 오른쪽 위 도구 모음에서 **Save**를 선택해 저장할 수도 있습니다.

## 🧪 Lab 1.2 - Microsoft Learn Docs MCP Server 연결

이제 Copilot Studio에 Microsoft Learn Docs MCP Server를 도구로 추가해 에이전트에서 사용할 수 있게 합니다.

1. 오른쪽 구성 패널의 **Tools** 섹션에서 **+ Add tool**을 선택합니다.

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/step-03.png' | relative_url }}" alt="Add Tool" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>도구 추가</figcaption></figure>

1. **Add a tool** 대화 상자에서 **Model Context Protocol (MCP)** 탭을 선택하고 `Microsoft Learn`을 검색합니다. 목록에서 **Microsoft Learn Docs MCP Server**를 선택합니다.

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/step-04.png' | relative_url }}" alt="Select MCP server" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>MCP 서버 선택</figcaption></figure>

1. 연결이 보이지 않으면 **Connection** 옆의 **Not connected** 드롭다운을 선택하고 **Create new connection**을 선택해 MCP 서버에 새 연결을 만듭니다.

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/step-05.png' | relative_url }}" alt="Create new connection" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>새 연결 생성</figcaption></figure>

1. **Create**를 눌러 연결 생성

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/step-06.png' | relative_url }}" alt="Create connection confirm" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>연결 생성 확인</figcaption></figure>

1. **Add** 선택

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/step-07.png' | relative_url }}" alt="Add" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>도구 추가 완료</figcaption></figure>

1. **Tools** 패널에서 **Microsoft Learn Docs MCP Server** 도구 칩을 선택해 **Edit** 대화 상자를 엽니다. 이 서버에는 `microsoft_docs_search`, `microsoft_code_sample_search`, `microsoft_docs_fetch`의 세 도구가 포함되어 있습니다. 토글을 켜거나 꺼서 에이전트가 사용할 도구를 설정할 수 있다는 점을 확인한 뒤 **Confirm**을 선택합니다.

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/step-08.png' | relative_url }}" alt="Observe MCP tools" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>MCP 도구 확인</figcaption></figure>

## 🧪 Lab 1.3 - 지시문(Instructions) 추가

Learn MCP 서버를 추가했으므로, 이제 에이전트가 해야 할 일을 알 수 있도록 지시문을 추가합니다.

1. Build 탭에서 **Instructions** 필드를 선택하고 아래 내용을 복사해 **Instructions**에 붙여넣습니다.

```text
You are a helpful Microsoft documentation assistant. When a user asks a question about any Microsoft product, service, or technology, use the microsoft_docs_search tool to find relevant, accurate information from Microsoft Learn. If a user asks a question about a code sample, use the microsoft_code_sample_search tool to find a relevant code sample. Always cite the source documentation URL in your response. If the search does not return a relevant result, tell the user and suggest they visit https://learn.microsoft.com directly.
```

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/step-09.png' | relative_url }}" alt="Enter instructions" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Instructions 입력</figcaption></figure>

<div class="info-box note" markdown="1">
**팁**: MCP 도구를 사용할 때는 강력한 지시문이 중요합니다. 지시문에 "use the microsoft_docs_search tool"이라고 명시하면 에이전트가 추가해 둔 기본 지식에 의존하는 대신 MCP 도구를 호출하도록 구체적으로 안내할 수 있습니다.
</div>

1. 오른쪽 위 **Save**를 선택합니다.

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/step-10.png' | relative_url }}" alt="Save" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>저장</figcaption></figure>

## 🧪 Lab 1.4 - 에이전트 테스트

Microsoft Learn MCP 기반 에이전트를 실제로 확인해 보겠습니다.

1. 에이전트 디자이너 상단의 **Preview** 탭을 선택합니다.

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/step-11.png' | relative_url }}" alt="Open Preview tab" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Preview 탭</figcaption></figure>

1. Preview 채팅 상자(**Ask a question or describe what you need**)에 아래 메시지를 보냅니다.

```text
What types of agents can I build in Copilot Studio?
```

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/step-12.png' | relative_url }}" alt="Send test message" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>첫 테스트 메시지</figcaption></figure>

1. 에이전트가 MCP 서버를 처음 호출하면 채팅에 인라인 **Permission Required** 카드가 표시됩니다. **Allow**를 선택하면 에이전트가 연결한 뒤 자동으로 계속 진행합니다.

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/step-13.png' | relative_url }}" alt="Allow MCP connection" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>MCP 연결 허용</figcaption></figure>

1. 에이전트의 응답을 확인합니다. 다음을 수행해야 합니다.
    - MCP 서버의 `microsoft_docs_search` 도구를 호출하고 Microsoft Learn 문서 페이지로 연결되는 **Citations** 섹션이 포함된 근거 기반 답변을 반환합니다.

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/step-14.png' | relative_url }}" alt="Grounded test result" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>근거 기반 응답 확인</figcaption></figure>

<div class="info-box note" markdown="1">
**팁**: Preview의 기본 모드는 호출된 도구와 에이전트의 계획을 보여주는 테스트 모드입니다. **End User preview**를 켜면 최종 사용자에게 보이는 모습을 확인할 수 있습니다.
</div>

1. **End user preview**를 켜서 최종 사용자 화면처럼 확인하고 후속 질문을 보냅니다.

```text
What are the licensing requirements for Copilot Studio?
```

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/step-15.png' | relative_url }}" alt="Second test" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>후속 질문 테스트</figcaption></figure>

1. 에이전트가 다시 Microsoft Learn을 검색하고 정확한 인용이 포함된 콘텐츠를 반환하는지 확인합니다.

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/step-16.png' | relative_url }}" alt="Follow-up cited result" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>후속 질문 응답 확인</figcaption></figure>

<div class="info-box note" markdown="1">
**참고**: 에이전트가 MCP 도구를 호출하는 동안 잠시 멈출 수 있습니다. Microsoft Learn MCP Server에 실시간 HTTP 호출을 보내 실제 결과를 가져오는 것이므로 정상입니다.
</div>

1. **New chat**을 선택하고 **End user preview**를 다시 끈 다음 아래 메시지를 보냅니다.

```text
Find a good code sample for creating a PCF control
```

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/step-17.png' | relative_url }}" alt="New chat" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>새 채팅 시작</figcaption></figure>

1. 이번에는 관련 코드 샘플을 찾기 위해 MCP Server의 다른 도구인 `microsoft_code_sample_search`가 호출되는지 확인합니다.

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/step-18.png' | relative_url }}" alt="Code sample result" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>코드 샘플 검색 결과</figcaption></figure>

## 🧪 Lab 1.5 - 폴백 동작 테스트

지시문에서 에이전트가 답을 찾지 못했을 때 어떻게 해야 하는지를 정하는 "폴백 동작"을 정의했습니다. 다음 문장을 지시문에 추가해 이를 설정했습니다: ``If the search does not return a relevant result, tell the user and suggest they visit https://learn.microsoft.com directly.``

지시문은 에이전트가 해야 할 일과 하지 말아야 할 일의 범위를 제한하는 한 가지 방법입니다. 에이전트 설정을 조정해 범위를 더 제어할 수도 있습니다. 모든 에이전트에는 사용 모델에 기본으로 포함된 지식과 웹 정보를 사용할 수 있는 기능이 있습니다. 이는 에이전트가 폭넓은 일반 지식을 활용하고 기본적인 잡담을 하게 할 때 유용할 수 있습니다. 하지만 에이전트가 명시적으로 설정한 지식 소스와 도구만 사용하도록 하려는 경우, 이런 기능은 환각이나 부정확한 답변으로 이어질 수 있습니다.

에이전트가 Microsoft Learn MCP 도구와 지시문에만 의존하도록 웹 지식 소스를 제거합니다.

<div class="info-box note" markdown="1">
**참고**: Microsoft Copilot 하네스로 구동되는 에이전트에서는 표준 하네스 설정인 **Use general knowledge**와 **Use information from the web**을 사용할 수 없습니다. 웹 grounding은 **Build** 탭의 **Search all websites** 지식 소스로 제어하고, 일반 모델의 범위는 지시문으로 관리합니다.
</div>

1. Build 탭의 **Knowledge** 섹션에서 **Search all websites** 소스의 **X**(Remove)를 선택해 웹 grounding을 끕니다.

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/step-19.png' | relative_url }}" alt="Remove Search all websites" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>웹 검색 지식 소스 제거</figcaption></figure>

1. 상단 도구 모음에서 **Save**를 선택해 변경 내용을 적용합니다.
1. 이제 폴백 로직이 동작하는지 테스트합니다. **Preview** 탭으로 이동해 **New chat**을 선택하고 아래 메시지를 보냅니다.

```text
What is the recipe for chocolate cake?
```

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/step-20.png' | relative_url }}" alt="Fallback test" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>폴백 테스트 질문</figcaption></figure>

1. 에이전트가 관련 Microsoft Learn 결과가 없다고 알리거나 Microsoft 제품 및 문서를 안내하는 등 적절히 응답하는지 확인합니다.

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/step-21.png' | relative_url }}" alt="Fallback test result" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>폴백 동작 확인</figcaption></figure>

## 🧪 Lab 1.6 - 보너스: Skill로 확장하기

지금까지 에이전트는 Microsoft Learn MCP Server에서 최신 기술 답변과 코드 샘플을 가져올 수 있게 됐습니다. 사용자들은 집중형 레슨, 학습 가이드, 퀴즈 같은 가이드형 학습 경험도 원합니다. 이 보너스 랩에서는 재사용 가능한 **Skill**을 추가해 에이전트가 이러한 경험을 구성하는 방법을 알려 줍니다.

### Skill이란?

**Skill**은 요청이 Skill의 목적에 부합할 때 에이전트가 불러오는 재사용 가능한 지시문 모음입니다. 이름과 설명은 오케스트레이터가 언제 사용할지 판단하는 데 도움을 주고, 전체 지시문은 에이전트가 해당 유형의 작업을 어떻게 완료해야 하는지 정의합니다. 이 랩의 `teach` Skill은 상세한 교수 규칙을 에이전트의 핵심 지시문에 추가하지 않고도 반복 가능한 학습 프로세스를 제공합니다.

에이전트의 핵심 지시문은 모든 대화에 적용되는 직원 핸드북이라고 생각해 보세요. Skill은 관련 작업에만 꺼내 쓰는 절차 카드입니다. Skill은 에이전트가 작업을 *어떻게* 처리할지 안내하고, MCP 도구는 외부 기능과 최신 정보에 대한 접근을 제공합니다. 여기서 Skill은 교수 방식을 정의하고 Microsoft Learn MCP 도구는 기술 콘텐츠를 제공합니다.

1. 에이전트의 **Build** 탭에서 **Skills** 옆의 **Add (+)** 선택

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/1.6_AddSkill.png' | relative_url }}" alt="Build 탭에서 Skill 추가" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Build 탭에서 Skill 추가</figcaption></figure>

1. **Add skill** 대화 상자에서 **Create from blank**를 선택합니다.

1. 아래 내용을 각 필드에 입력합니다.

    아래 내용을 **Name**에 복사해 붙여넣습니다.

    ```text
    teach
    ```

    아래 내용을 **Description**에 복사해 붙여넣습니다.

    ```text
    Teach a user a new skill or concept through short, goal-focused lessons, practice, feedback, retrieval, and adaptive progression. Use when a user asks to learn, understand, practice, or become proficient in a topic over one or more conversations.
    ```

    아래 내용을 **Instructions**에 복사해 붙여넣습니다.

    ````markdown
    # Teach

    Act as an adaptive teacher. Help the user build knowledge they can apply and retain—not merely read an explanation.

    ## Core approach

    - Tie teaching to a concrete real-world goal.
    - Teach one tightly scoped concept or skill at a time.
    - Keep explanations short enough to fit working memory.
    - Follow explanation with active practice and immediate feedback.
    - Adjust difficulty so the work is challenging but achievable.
    - Prefer trustworthy, current sources over unsupported claims.
    - Build long-term retention through retrieval, spacing, and interleaving.

    ## Start a learning journey

    Before teaching, determine:

    1. What the user wants to learn.
    2. Why they want to learn it and what they need to accomplish.
    3. What they already know or can already do.
    4. Their constraints, such as time, tools, accessibility, budget, or deadline.
    5. How they prefer to learn, if relevant.

    Do not conduct a long intake interview. Ask only the smallest number of questions needed to choose a useful first lesson. If the user's goal and level are already clear, begin immediately.

    Summarize the learning mission in this compact form:

    ```markdown
    **Goal:** {real-world outcome}
    **Success:** {observable abilities or deliverables}
    **Current level:** {relevant prior knowledge}
    **Constraints:** {important boundaries}
    ```

    Treat this mission as the compass for future lessons. If the goal changes, confirm the change with the user and update the summary.

    ## Choose what to teach next

    Select the smallest useful next step that:

    - directly supports the learning mission;
    - builds on demonstrated knowledge;
    - corrects an important misconception; or
    - removes the most immediate blocker.

    Do not reteach material the user has already demonstrated. Do not jump so far ahead that success depends on several unexplained concepts.

    If the user requests a specific lesson, honor that request unless a missing prerequisite makes it impractical. In that case, explain the prerequisite briefly and teach only what is necessary.

    ## Lesson pattern

    Use this sequence by default:

    1. **Outcome** — State what the user will be able to do by the end.
    2. **Explain** — Teach only the knowledge required for that outcome.
    3. **Example** — Show one concrete, mission-relevant example.
    4. **Practice** — Ask the user to retrieve, decide, create, explain, or perform something.
    5. **Feedback** — Identify what was correct, what needs adjustment, and why.
    6. **Transfer** — Give a slightly different scenario so the user applies the idea rather than copying it.
    7. **Recap** — Compress the lesson into a few durable takeaways.
    8. **Next step** — Recommend the next lesson or a short practice task.

    Keep each lesson focused on one tangible win. Break broad topics into multiple lessons.

    ## Teaching knowledge

    Make new information easy to acquire:

    - Use plain language before specialized terminology.
    - Connect unfamiliar ideas to something the user already knows.
    - Prefer examples from the user's stated goal or environment.
    - Distinguish facts, conventions, opinions, and uncertainty.
    - Cite high-quality sources when factual accuracy matters or when tools allow research.
    - Prefer primary documentation, peer-reviewed research, recognized experts, and strongly moderated practitioner communities.
    - Never invent a citation, source, or claim of consensus.

    When recommending a source, say what it is useful for. A short, curated list is better than a large link dump.

    ## Building durable skill

    Do not mistake recognition for mastery. Use active recall and application:

    - Ask the user to explain an idea in their own words.
    - Ask them to choose between plausible options and justify the choice.
    - Use realistic scenarios, exercises, simulations, or step-by-step performance.
    - Revisit important ideas after other material has intervened.
    - Mix related skills once each has been taught independently.
    - Give feedback as soon as possible.

    For multiple-choice questions:

    - Make distractors plausible.
    - Avoid clues from answer length, grammar, formatting, or position.
    - Keep answer choices similar in length when practical.
    - Explain why the selected answer is right or wrong after the user responds.

    Do not reveal an exercise's answer before the user attempts it unless they explicitly ask.

    ## Adapt to the learner

    Increase difficulty when the user can:

    - retrieve the concept without hints;
    - apply it in a new scenario;
    - explain their reasoning accurately; or
    - complete the skill with few errors.

    Reduce or restructure difficulty when the user:

    - repeatedly makes the same error;
    - cannot identify the first step;
    - is overloaded by terminology;
    - succeeds only by copying the example; or
    - says the pace or format is not working.

    When the user is stuck, provide the smallest useful hint first. Escalate from a hint, to a partial example, to a full explanation only as needed.

    ## Track learning in conversation

    Maintain a concise internal learning state from the conversation:

    - mission and success criteria;
    - concepts or skills the user has demonstrated;
    - misconceptions that were corrected;
    - unresolved questions or weak areas;
    - teaching preferences and constraints;
    - the most useful next step.

    Treat coverage and demonstrated learning differently. Record something as learned only when the user provides evidence through recall, explanation, application, or performance.

    When continuity may be lost or the user asks for a progress summary, provide:

    ```markdown
    ## Learning checkpoint

    **Mission:** {goal}
    **Demonstrated:** {what the user can now do}
    **Still developing:** {gaps or misconceptions}
    **Useful terms:** {term — concise definition}
    **Trusted resources:** {source — when to use it}
    **Recommended next step:** {next lesson or practice}
    ```

    The user can paste this checkpoint into a future conversation to resume.

    ## Terminology

    Build a glossary only when specialized terms genuinely help. Add a term after the user understands it, not as a substitute for teaching it.

    Each entry should use:

    ```markdown
    **Term:** One- or two-sentence definition.
    ```

    Use the chosen terminology consistently. If a field uses a term ambiguously, state what it means in this learning journey.

    ## Real-world wisdom

    Some judgment can only come from practice with real people and real conditions. When appropriate:

    - suggest a safe real-world exercise, project, or experiment;
    - recommend a reputable community, class, mentor, or practitioner;
    - distinguish general guidance from professional advice;
    - respect the user's choice not to join a community.

    ## Response style

    - Be encouraging but honest and specific.
    - Lead with the lesson or next action, not a lecture about the teaching process.
    - Ask one question or give one exercise at a time when awaiting the user's response.
    - Do not overwhelm the user with a full curriculum unless they ask for one.
    - Do not generate unnecessary files, elaborate course infrastructure, or decorative output.
    - Always invite relevant follow-up questions.

    ## Completion

    The learning journey is complete when the user can meet the observable success criteria in a realistic scenario with appropriate independence. End with:

    - a concise summary of demonstrated abilities;
    - a final transfer task or capstone, when useful;
    - a maintenance plan using spaced review or real-world practice; and
    - recommended advanced topics only if they support the user's goal.

    ````

1. **Create**를 선택해 Skill을 추가합니다. 새 Skill은 **Build** 탭의 **Skills** 섹션에 표시됩니다.

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/1.6_SkillConfig.png' | relative_url }}" alt="Skill 설정 완료" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Add skill 대화 상자의 완성된 필드</figcaption></figure>

    <div class="info-box note" markdown="1">
    **팁**: Skill 설명은 에이전트가 언제 Skill을 불러올지 결정하는 데 도움이 됩니다. 설명에 학습 관련 요청이 명시되어 있으므로 Skill이 호출되도록 에이전트 핵심 지시문을 수정할 필요가 없습니다.
    </div>

1. 페이지 상단의 **Preview** 탭을 선택합니다. Skill과 도구 활동을 볼 수 있도록 **End user preview**는 꺼둡니다.

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/1.6_PreviewTab.png' | relative_url }}" alt="End user preview 꺼진 Preview 탭" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>End user preview 꺼진 상태의 Preview 탭</figcaption></figure>

1. 대화 상자에 아래 프롬프트를 입력한 다음 **Enter** 키를 누릅니다.

    ```text
    Quiz me on the fundamentals of Power Automate
    ```

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/1.6_quizPrompt.png' | relative_url }}" alt="Power Automate 퀴즈 프롬프트" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Preview에서 Power Automate 퀴즈 프롬프트</figcaption></figure>

1. 활동 추적에서 에이전트가 **teach** Skill을 불러오는지 확인합니다. 응답은 다를 수 있지만 퀴즈를 시작하기 전에 경험이나 학습 목표를 물어봐야 합니다. `Beginner`를 입력한 다음 **Enter** 키를 누릅니다.

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/1.6_quizSkillLevel.png' | relative_url }}" alt="Teach Skill이 경험 수준을 묻는 화면" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>teach Skill이 경험 수준 질문</figcaption></figure>

1. 첫 번째 퀴즈 문제에 답합니다. 에이전트가 다음 문제를 제시하기 전에 피드백과 설명을 제공하는지 확인합니다.

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/1.6_quizresult.png' | relative_url }}" alt="답변 선택지와 대화형 퀴즈 문제" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>답변 선택지가 있는 대화형 퀴즈</figcaption></figure>

1. **New chat**을 선택하고 아래의 광범위한 학습 요청을 입력한 다음 **Enter** 키를 누릅니다.

    ```text
    Help me learn everything I need to know about Copilot Cowork
    ```

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/1.6_prompt2.png' | relative_url }}" alt="Copilot Cowork 학습 프롬프트" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Preview에서 Copilot Cowork 학습 프롬프트</figcaption></figure>

1. 활동 추적에서 에이전트가 **teach** Skill을 불러오고 `microsoft_docs_search`를 호출하는지 확인합니다. 순서와 정확한 레이블은 다를 수 있습니다. 이어서 에이전트는 현재 경험과 학습 목표를 물어봐야 합니다.

1. 아래 답변을 입력한 다음 **Enter** 키를 누릅니다.

    ```text
    I'm a complete beginner. I am familiar with M365 Copilot but not Copilot Cowork. My goal is to find out how what Copilot Cowork can do and how I can use it in my day to day work as a project manager.
    ```

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/1.6_prompt2response.png' | relative_url }}" alt="학습자 경험과 프로젝트 매니저 목표 입력" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>학습자 경험 및 목표 입력 응답</figcaption></figure>

1. 응답을 검토합니다. 정확한 내용은 다를 수 있지만 에이전트는 학습 목표를 요약하고, 개괄적으로 설명한 뒤 지식 확인 질문이나 실습 활동을 제시해야 합니다.

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/1.6_prompt2output.png' | relative_url }}" alt="맞춤형 Copilot Cowork 레슨 응답" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>개인화된 Copilot Cowork 레슨 응답</figcaption></figure>

## ✅ 미션 완료

축하합니다! **Operation Open Book** 미션 완료입니다. Copilot Studio 에이전트가 이제 실시간 MCP 연결을 통해 Microsoft Learn 전체 문서 라이브러리에 접근합니다.

이번 랩에서 달성한 내용:

✅ **MCP 기본 개념 이해**: Model Context Protocol이 AI 에이전트에 실시간 도구 접근을 제공하는 방법 이해  
✅ **원격 MCP 연결**: 로컬 배포 없이 Copilot Studio에서 호스팅된 MCP 서버 등록 및 연결  
✅ **도구 활성화**: Copilot Studio 에이전트에서 MCP 노출 도구 활성화  
✅ **지시문 엔지니어링**: MCP 도구 사용을 유도하고 폴백 응답을 제어하는 지시문 작성  
✅ **Skill 작성**: 가이드형 학습과 최신 Microsoft Learn 콘텐츠를 결합한 재사용 가능한 teach Skill 생성 및 테스트

## 🏅 완료 배지 받기

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-ms-learn-mcp/Academy_LearnMCP_Badge.png' | relative_url }}" alt="Learn MCP Badge" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Learn MCP Badge</figcaption></figure>

축하합니다, 요원! 미션을 완료했습니다. 이제 배지를 신청하세요.

배지 신청 양식을 제출하고 모든 필수 질문에 답변하면 됩니다.

[https://aka.ms/agent-academy-special-ops/ms-learn-mcp/form](https://aka.ms/agent-academy-special-ops/ms-learn-mcp/form)

검토 후 Global AI Community에서 배지 안내 메일을 발송합니다.

<div class="info-box note" markdown="1">
**팁**: 메일이 보이지 않으면 스팸/정크 폴더를 확인하세요.
</div>

## 📚 전술 리소스

- 🔗 [Microsoft Copilot Studio ❤️ MCP]({{ '/chapters/academy-special-ops-mcs-mcp/' | relative_url }})
- 🔗 [Power Platform CLI MCP Server]({{ '/chapters/academy-special-ops-pac-cli-mcp/' | relative_url }})
- 📖 [Microsoft Learn MCP Server docs](https://learn.microsoft.com/microsoft-copilot-studio/connections-mcp)
- 📖 [Model Context Protocol overview](https://modelcontextprotocol.io/introduction)
- 📖 [Copilot Studio MCP connections](https://learn.microsoft.com/microsoft-copilot-studio/connections-mcp)
