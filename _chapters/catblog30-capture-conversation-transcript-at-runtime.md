---
layout: "chapter"
title: "모든 말이 중요하다: 런타임에 에이전트 대화 캡처하기"
short_title: "런타임 대화 캡처"
description: "대화가 진행되는 동안 Microsoft Copilot harness 에이전트의 대화를 티켓, 사례, CRM 레코드 등 후속 시스템에 전달하는 두 가지 패턴과 사용자 지정 클라이언트 대안을 살펴봅니다."
date: 2026-12-16
order: 30
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/capture-conversation-transcript-at-runtime/"
source_author: "PetrosFeleskouras"
source_published: "2026-12-16"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/capture-conversation-transcript-at-runtime/"
image:
  path: /assets/catblog/capture-conversation-transcript-at-runtime/transcript-capture-header.png
  alt: "대화를 대화 기록으로 캡처하여 티켓, CRM 레코드 및 승인에 전달하는 모습"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/) (Microsoft Copilot Studio CAT)의 PetrosFeleskouras 원문 [Every Word Counts: Capturing Agent Conversations at Runtime](https://microsoft.github.io/mcscatblog/posts/capture-conversation-transcript-at-runtime/)(2026-12-16)을 한글로 옮긴 것입니다. 원문 표현이 우선합니다.
</div>

런타임에 대화 기록에 접근할 수 있게 해 달라는 요청은 Copilot Studio 고객에게서 가장 자주 듣는 요청입니다.

상황은 늘 비슷합니다. 사용자가 에이전트에게 10분 동안 무엇이 고장 났는지, 오류 메시지는 무엇인지, 이미 무엇을 시도했는지 문제를 설명합니다. 그러면 에이전트가 티켓을 등록하거나 사례를 생성하거나 사람에게 넘깁니다. 현재 이 레코드를 채우는 일반적인 방법은 에이전트에게 대화 요약을 요청하는 것입니다. 요약은 유용하지만 모델의 해석입니다. 정확한 표현, 오류 코드, 문제 해결 단계의 순서, 다음 담당자에게 필요한 사소한 세부사항이 사라질 수 있습니다.

고객이 원하는 것은 대화가 진행되는 동안 대화 자체를 데이터로 활용하여 프로세스의 다음 단계에 전달하는 것입니다.

이 글에서는 Microsoft Copilot harness 기반 에이전트에서 이를 구현하는 두 가지 패턴과 채팅 프런트 엔드를 직접 소유한 조직을 위한 세 번째 방법을 간략히 살펴봅니다.

1. **에이전트가 대화를 재구성**하여 다음 단계를 수행하는 도구에 전달합니다.
2. **Pre tool use hook이 Application Insights의 대화 스냅샷을** 도구 호출에 추가합니다.
3. **사용자 지정 클라이언트가 전체 대화 기록을 캡처**하며 메시지가 클라이언트를 통과합니다.

## 고객이 대화 기록으로 하려는 일

저희가 접하는 요청은 몇 가지로 나뉩니다.

- **반복 설명 없는 인계.** 대화를 IT 티켓, 고객 서비스 사례, CRM 리드 또는 에스컬레이션에 첨부하여 다음 담당자가 전체 맥락을 파악하도록 합니다.
- **모델 및 AI 서비스에 맥락 제공.** 마지막 메시지나 요약만이 아니라 전체 대화를 프롬프트, 모델 또는 외부 AI 서비스에 제공합니다.
- **근거가 포함된 업무 요청.** 승인, 인사 또는 구매 요청, 버그 보고서 또는 서비스 예약과 함께 대화 내용을 보냅니다.

이 모든 경우에는 대화가 끝난 후가 아니라 에이전트가 다음 단계를 호출하는 **런타임에** 대화가 필요합니다.

## 저장된 대화 기록만으로 충분하지 않은 이유

Microsoft Copilot harness 에이전트의 대화 기록은 Dataverse 대화 기록 테이블에 기록되지만 대화가 끝나고 몇 시간이 지난 후에야 저장됩니다. 분석과 검토에는 적합하지만 대화 도중 생성되는 티켓, 사례 또는 승인에는 너무 늦습니다.

따라서 대화가 진행되는 동안 맥락을 캡처해야 합니다. 아래 두 패턴은 모두 에이전트가 도구를 호출하는 시점에 이를 수행합니다.

## 해결 방법 1: 에이전트가 대화를 재구성

<figure class="screenshot">
  <img src="{{ '/assets/catblog/capture-conversation-transcript-at-runtime/solution-1-architecture.png' | relative_url }}" alt="해결 방법 1: 에이전트가 재구성한 대화를 티켓을 생성하는 워크플로에 전달" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>에이전트가 대화를 턴별로 워크플로의 필수 입력에 작성합니다.</figcaption>
</figure>

### 작동 방식

에이전트는 이미 컨텍스트에 대화를 가지고 있습니다. 요약을 요청하는 대신 **전체 대화를 재구성**하여 다음 단계를 수행하는 워크플로에 전달하도록 요청합니다.

1. **대상 워크플로에 필수 입력을 추가합니다.** 다음 단계를 에이전트 워크플로로 만들고 `conversationTranscript`와 같은 입력을 추가한 다음 포함해야 할 내용을 설명에 적습니다.
2. **에이전트에게 입력을 채우는 방법을 알려줍니다.** 도구를 호출하는 스킬에 원하는 정확한 형식을 설명합니다.
3. **후속 단계에서 대화 기록을 사용합니다.** 워크플로가 이를 티켓, 사례 또는 레코드에 기록하거나 다음 시스템에 전달합니다.

### 스킬 지침 예시

```markdown
Before calling Log ticket, fill the conversationTranscript input with the
full conversation so far, not a summary.

- List every turn in order, oldest first.
- Start each turn with its role: "User:" or "Agent:".
- Copy the user's words exactly. Do not shorten, correct or paraphrase them.
- Copy error messages, IDs, reference numbers and URLs character for character.
- Include the agent's answers, including troubleshooting steps it suggested.
- Do not add anything that was not said in the conversation.
- If you cannot recall a turn exactly, write "[turn not available]" instead of guessing.
```

결과가 워크플로에 도달하면 다음과 같습니다.

```text
User: My laptop won't connect to the VPN since this morning.
Agent: Sorry to hear that. What error do you see when you try to connect?
User: "Error 809: The network connection between your computer and the VPN server could not be established."
Agent: Please restart the VPN client and try again on a different network, such as a phone hotspot.
User: Tried both. Same error.
User: Please log a ticket.
```

<figure class="screenshot">
  <img src="{{ '/assets/catblog/capture-conversation-transcript-at-runtime/solution-1-workflow-run.png' | relative_url }}" alt="재구성한 대화가 워크플로 입력에 담기고 티켓 ID가 반환된 Log ticket 호출을 보여주는 Copilot Studio 테스트 채팅" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>테스트 채팅의 Log ticket 호출에서 에이전트가 턴별로 재구성한 대화가 워크플로 입력으로 표시되고(<code>text_1</code>은 대화 기록 입력), 워크플로가 티켓 ID를 반환합니다.</figcaption>
</figure>

### 장점

- **즉시 사용 가능.** 원격 분석이나 저장을 기다리지 않고 도구 호출 시점에 대화 기록을 사용할 수 있습니다.
- **모든 채널에서 작동.** Microsoft 365 Copilot과 Teams를 포함하여 에이전트가 게시된 모든 채널에서 작동합니다.
- **추가 인프라 불필요.** Azure 리소스, 원격 분석 내보내기 또는 추가 연결이 필요하지 않습니다.
- **구축이 간단.** 워크플로 입력과 몇 줄의 스킬 지침이면 됩니다.

### 한계

- **최선의 결과만 보장.** 모델은 저장된 로그를 읽지 않고 자신의 컨텍스트에서 대화를 재현합니다. 지침에도 불구하고 표현을 바꾸거나 세부사항을 빠뜨릴 수 있습니다.
- **긴 대화는 압축될 수 있음.** 대화가 길어지면 이전 턴이 에이전트의 컨텍스트에서 이미 압축되었을 수 있으므로 해당 턴을 한 글자도 빠짐없이 재구성할 수 없습니다.
- **비용.** 에이전트는 도구를 호출할 때마다 전체 대화를 작성합니다. 대화가 길수록 더 많은 출력 토큰을 생성하고 호출 시 더 많은 Copilot Credits를 소비합니다.
- **감사 기록이 아님.** 검증 가능한 완전한 기록이 필요한 곳에서는 사용하지 마세요.

## 해결 방법 2: Pre tool use hook이 Application Insights 스냅샷을 추가

<figure class="screenshot">
  <img src="{{ '/assets/catblog/capture-conversation-transcript-at-runtime/solution-2-architecture.png' | relative_url }}" alt="해결 방법 2: Pre tool use hook이 티켓 생성 전에 Application Insights에서 대화 기록을 가져옴" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>hook이 원격 분석에서 대화를 가져와 도구 실행 전에 도구 호출에 주입합니다.</figcaption>
</figure>

### 작동 방식

모델이 재구성한 내용이 아니라 실제 메시지가 필요하다면 원격 분석에서 읽을 수 있습니다. 환경 수준의 Application Insights 내보내기를 구성하면 대화가 진행되는 동안 사용자와 어시스턴트 메시지가 Application Insights에 도착합니다.

이 패턴은 **hook**을 사용합니다. hook은 에이전트 수명 주기의 특정 시점에 Microsoft Copilot harness가 자동으로 실행하는 워크플로입니다. hook을 처음 접한다면 [Hooks in Copilot Studio: Give Your Agent More Than Instructions](https://microsoft.github.io/mcscatblog/posts/hooks-in-copilot-studio/)부터 살펴보세요.

여기서는 **Pre tool use** hook의 범위를 대상 도구로 지정하므로 해당 도구가 실행되기 직전에만 실행됩니다.

1. 사용자가 에이전트에게 티켓 등록을 요청하면 에이전트가 제목과 설명을 넣어 **Log ticket** 도구를 호출합니다.
2. 도구가 실행되기 전에 **Pre tool use hook**이 발생하여 캡처 워크플로를 호출합니다. 이때 제안된 도구 입력과 플랫폼이 제공하는 대화 메타데이터를 전달합니다.
3. **캡처 워크플로**는 Azure Monitor Logs 커넥터를 통해 Application Insights에서 현재 대화의 사용자 및 어시스턴트 메시지를 쿼리합니다. 원격 분석 데이터는 지연되어 도착하므로 메시지가 나타나거나 짧은 시간 제한에 도달할 때까지 폴링합니다.
4. 워크플로가 원래 티켓 세부정보에 대화 기록과 대화 ID를 더한 **업데이트된 도구 입력**을 반환합니다.
5. 도구가 대화 기록이 첨부된 상태로 실행되어 레코드를 생성합니다.

에이전트는 아무것도 할 필요가 없습니다. 스킬은 티켓 세부정보만 준비하고 hook이 대화 기록을 추가합니다. 모델은 대화를 다시 작성하지 않습니다.

### 스냅샷의 모습

캡처 워크플로는 메시지마다 `Timestamp`, `Role`, `Content`, `ConversationId`, `TraceId`가 포함된 행 하나를 반환합니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/capture-conversation-transcript-at-runtime/capture-workflow-output.png' | relative_url }}" alt="Application Insights에서 반환한 사용자 및 어시스턴트 메시지를 보여주는 캡처 워크플로 출력 예시" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>Copilot Studio에서 실행된 캡처 워크플로와 Application Insights가 반환한 대화 행입니다.</figcaption>
</figure>

### 직접 사용해 보기

이 패턴을 데모 IT 지원 에이전트, 스킬, hook, 캡처 워크플로 및 모의 티켓 도구가 포함된 즉시 가져올 수 있는 솔루션으로 패키징했습니다. 갤러리에서 다운로드하고 설정 단계를 따라 해 보세요: [Capture conversation transcript at runtime](https://microsoft.github.io/copilot-studio-gallery/solutions/transcript-capture-hook/).

환경 수준의 Application Insights 내보내기와 Application Insights 리소스를 쿼리할 수 있는 Azure Monitor Logs 연결이 필요합니다.

> Azure Monitor Logs 연결은 최종 사용자의 계정을 사용하지 않습니다. 캡처 워크플로는 제작자 또는 높은 권한을 가진 서비스 계정에 속한 실행 전용 연결을 사용합니다. 이 계정에는 환경의 모든 대화에 대한 원격 분석 데이터를 보관하는 Application Insights 리소스의 읽기 권한이 있습니다. 전용 서비스 계정을 사용하고 필요한 권한만 부여하며 워크플로를 편집할 수 있는 사람을 통제하세요.

### 장점

- **원문 그대로.** 사용자 및 어시스턴트 메시지는 모델이 아니라 원격 분석에서 가져옵니다.
- **추가 모델 작업 불필요.** 에이전트가 대화를 다시 작성하는 데 토큰을 사용하지 않습니다.
- **안정적.** 에이전트의 판단과 관계없이 도구가 호출될 때마다 hook이 실행됩니다.
- **재사용 가능.** Create lead, Submit request, Escalate case처럼 대화가 필요한 모든 도구에 동일한 hook의 범위를 지정할 수 있습니다.

### 한계

- **최선의 결과만 보장.** 소스는 실시간 대화 기록 API가 아니라 비동기 원격 분석입니다. 메시지가 지연되거나 누락되거나 잘리거나 순서가 뒤바뀔 수 있습니다.
- **원격 분석 지연.** 도구 호출이 오래 지연되지 않도록 캡처 워크플로는 제한된 시간 동안만 Application Insights를 폴링합니다. 그때까지 도착하지 않은 메시지는 스냅샷에 포함되지 않습니다.
- **크기 제한.** 샘플은 스냅샷을 최대 500행과 직렬화된 문자 100,000자로 제한합니다.
- **채널.** 샘플은 Microsoft 365 Copilot 채널을 지원합니다. Teams는 지원하지 않습니다.
- **설정.** Application Insights 내보내기와 최종 사용자가 아닌 제작자 또는 높은 권한을 가진 서비스 계정으로 실행되는 Azure Monitor Logs 연결이 필요합니다.
- **감사 기록이 아님.** 스냅샷은 맥락으로 사용하고 그 텍스트는 신뢰할 수 없는 데이터로 취급하세요.

## 다른 방법: 사용자 지정 클라이언트

<figure class="screenshot">
  <img src="{{ '/assets/catblog/capture-conversation-transcript-at-runtime/custom-client-full-transcript.png' | relative_url }}" alt="Microsoft 365 Agents SDK로 구축한 사용자 지정 클라이언트가 모든 메시지와 활동을 대화 기록 저장소에 기록" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>조직이 채팅 프런트 엔드를 소유하면 모든 메시지가 조직 자체 코드를 통과합니다.</figcaption>
</figure>

채팅 프런트 엔드를 직접 소유한다면 **Microsoft 365 Agents SDK**의 Copilot Studio 클라이언트를 사용해 게시된 에이전트에 연결할 수 있습니다. 프런트 엔드는 자체 웹, 모바일 또는 데스크톱 앱일 수 있습니다. 또는 Agents SDK로 구축하고 Microsoft 365 Copilot 및 Teams에 게시하여 각 메시지를 Copilot Studio 에이전트에 전달하는 중계 에이전트일 수도 있습니다. 어느 쪽이든 모든 사용자 메시지와 에이전트 활동이 자체 코드를 통과하므로 대화가 진행되는 동안 원하는 저장소에 완전한 대화 기록을 한 글자도 빠짐없이 기록할 수 있습니다. Microsoft Copilot harness 에이전트의 경우 여기에는 클라이언트가 답변과 함께 받는 추론 및 도구 호출 활동도 포함됩니다.

대신 직접 책임져야 합니다. 클라이언트를 구축, 호스팅 및 유지 관리하고 Entra ID에 등록해야 하며 저장된 대화 기록의 데이터 보호 및 보존을 책임져야 합니다. 중계 에이전트를 사용하는 경우 Microsoft 365 Copilot 및 Teams 사용자는 Copilot Studio 에이전트와 직접 대화하는 대신 중계 에이전트와 대화하며, Azure Bot 등록도 필요합니다. [microsoft/Agents](https://github.com/microsoft/Agents) 리포지토리의 React WebChat 샘플이 좋은 출발점입니다.

## 어떤 접근 방식을 선택할까

| | 해결 방법 1: 에이전트 재구성 | 해결 방법 2: Hook + Application Insights | 사용자 지정 클라이언트 |
|---|---|---|---|
| **충실도** | 모델 재구성, 최선의 결과 | 원문 그대로, 최선의 결과 | 완전하고 원문 그대로 |
| **시점** | 즉시 | 원격 분석을 위해 짧게 폴링하며 대기; 늦은 메시지는 누락될 수 있음 | 즉시 |
| **채널** | Microsoft 365 Copilot과 Teams를 포함한 모든 채널 | Microsoft 365 Copilot | 자체 앱 또는 중계 에이전트를 통한 Microsoft 365 Copilot 및 Teams |
| **추론 및 도구 단계** | 아니요 | 아니요 | 예 |
| **Azure 설정** | 없음 | Application Insights 및 Azure Monitor Logs | Entra ID 앱 등록 및 호스팅 |
| **구축 노력** | 낮음 | 낮음~중간 | 중간~높음 |
| **토큰 및 크레딧 비용** | 호출당 더 높음 | 추가 모델 출력 없음 | 추가 모델 출력 없음 |
| **감사에 적합** | 아니요 | 아니요 | 적절한 거버넌스가 있다면 예 |

- **빠르고 채널에 독립적인 인계를 원한다면:** 해결 방법 1부터 시작하세요.
- **사용자가 Microsoft 365 Copilot을 사용하고 다음 담당자에게 정확한 표현이 필요하다면:** 해결 방법 2를 사용하세요.
- **완전한 기록이 필요하고 프런트 엔드 또는 중계 에이전트를 직접 운영할 수 있다면:** 사용자 지정 클라이언트를 구축하세요.

## 마무리

현재 Microsoft Copilot harness 에이전트의 대화가 진행되는 동안 전체 대화 기록을 읽는 네이티브 방법은 없습니다. 그런 방법이 생기기 전까지는 이 패턴들을 사용해 에이전트에게 또 다른 요약을 요청하지 않고도 필요한 순간에 대화를 티켓, 사례, CRM 레코드 및 AI 서비스로 전달할 수 있습니다.

[갤러리 솔루션](https://microsoft.github.io/copilot-studio-gallery/solutions/transcript-capture-hook/)을 사용해 보고 어떤 후속 시스템에 연결했는지 알려주세요.
