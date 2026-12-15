---
layout: "chapter"
date: 2026-08-23
title: "Microsoft Copilot 하네스 트랜스크립트 읽기: 추론, 도구, 턴 생명주기"
short_title: "하네스 트랜스크립트 읽기"
description: "Microsoft Copilot 하네스 트랜스크립트에서 추론과 도구 호출을 따라가며 턴의 진행 과정을 파악하는 방법을 소개함."
order: 27
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/reading-github-copilot-harness-transcripts/"
source_author: "Ravikiran Patil"
source_published: "2026-08-23"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/reading-github-copilot-harness-transcripts/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/) (Microsoft Copilot Studio CAT)의 Ravikiran Patil(@patilravikiran)이 작성한 원문 [Inside Microsoft Copilot harness Transcripts: Reasoning, Tools, and Turn Lifecycles](https://microsoft.github.io/mcscatblog/posts/reading-github-copilot-harness-transcripts/)(2026-08-23)을 한글로 옮긴 것임. 원문 표현이 우선함.
</div>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/reading-github-copilot-harness-transcripts/header.svg' | relative_url }}" alt="CAT 조사자가 Microsoft Copilot 하네스 트랜스크립트에서 기록된 추론, 도구 호출, 결과, 턴 완료를 따라가는 모습" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
</figure>

사용자가 어제 에이전트가 잘못된 답을 줬다고 알려옴. 오늘 같은 질문을 해 보니 응답은 멀쩡함.

질문을 다시 재현하면 도움이 되지만, 이전 대화에서 실제로 무슨 일이 있었는지는 알 수 없음. 에이전트는 어떤 도구를 골랐는가? 어떤 결과를 받았는가? 작업이 실패해서 멈춘 건가, 아니면 사용자 승인이 필요해서 멈춘 건가?

[Microsoft Copilot 하네스](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/overview) 기반 에이전트는 별도의 트랜스크립트 이벤트 집합을 사용함. 이 이벤트를 통해 기록된 추론 텍스트를 읽고, 에이전트가 어떤 도구를 호출했는지 확인하고, 도구가 반환한 내용을 살펴볼 수 있음. 이 글에서는 해당 이벤트를 찾고 실제 진행 상황을 해석하는 방법을 설명함.

## JSON보다 도구부터 살펴보기

**Preview**에서 확인할 수 있는 대화라면 [**Preview > History**](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/preview-history)부터 시작함. 대화를 선택하거나 **Find by ID**를 사용해 메시지와 활동 추적을 검토함. 현재 실행 중인 대화뿐 아니라 이전 상호작용도 여기서 확인할 수 있음.

[Copilot Agent Kit 개요](https://microsoft.github.io/mcscatblog/posts/copilot-studio-kit/)도 유용한 출발점임. 다음 두 도구의 용도를 구분해야 함.

- **[Agent Debugger](https://learn.microsoft.com/en-us/microsoft-copilot-studio/guidance/kit-agent-debugger)**는 트랜스크립트에 세부 정보가 있는 경우 기록된 대화의 실행 경로, 추론, 도구 인수와 결과를 살펴보는 데 유용함.
- **[Conversation Analyzer](https://learn.microsoft.com/microsoft-copilot-studio/guidance/kit-conversation-analyzer)**는 추론과 도구 추적보다는 감정, 개인 데이터 또는 사용자 지정 분석 프롬프트처럼 메시지 수준의 질문에 사용함. 연결된 에이전트 대화에서는 특히 화자 레이블과 배치가 빠짐없이 모였는지 확인해야 함.

특정 페이로드를 조사하거나, 부모·자식 대화를 서로 연결하거나, 자체 분석을 작성해야 할 때는 원시 JSON을 살펴보면 됨. 처음부터 JSON으로 시작할 필요는 없음.

> **Dataverse를 살펴보기 전에 저장 여부부터 확인해야 함.** [트랜스크립트 액세스 지침](https://learn.microsoft.com/microsoft-copilot-studio/admin-transcript-controls)에 따르면 Microsoft Copilot 에이전트는 Dataverse 트랜스크립트 기록 대상에서 제외됨. 최신 지침과 환경의 기록 설정을 확인하고, 가능한 경우 Preview 기록을 사용해야 함. 저장되지 않은 레코드는 Kit이나 수동 내보내기로도 가져올 수 없음.

## 사용 가능한 트랜스크립트에서 확인할 내용

[Open the Hood](https://microsoft.github.io/mcscatblog/posts/open-the-hood-copilot-studio-transcripts/)에서는 `IntentRecognition`, `DialogRedirect`, `nodeTraceData` 같은 토픽 및 라우팅 이벤트를 다룸. 여기서는 에이전트가 무엇을 추론했는지, 어떤 기능을 선택했는지, 어떤 인수를 전달했는지, 무엇을 돌려받았는지, 턴이 끝났는지가 핵심 질문임.

Copilot 하네스 기반 에이전트는 [지식](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/knowledge-copilot-studio)과 [도구](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/tools-overview)를 선택하고, [스킬](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/skills-overview)을 활성화하며, 결과에 따라 대응함. 작성된 토픽 경로를 기대하기보다 이 순서를 따라가며 살펴봐야 함.

`name`과 `valueType` 양쪽에서 `ToolCallTrace`와 `ThinkingTrace`를 찾아야 함. 이 이벤트들이 여기서 다루는 이벤트 계열임. `DynamicPlan` 이벤트는 이전 글에서 설명한 토픽 및 계획 분석 대상임. 메시지만 있거나 이벤트가 섞인 트랜스크립트라면 더 자세히 살펴봐야 함. 특정 표시 하나가 없다고 해서 어떤 하네스가 생성했는지 단정할 수 없음.

## 레코드 찾기

사용자에게 채팅에서 `/debug conversationid`를 입력해 달라고 요청함. 그러면 GUID가 반환되며, 특정 대화를 찾는 가장 빠른 방법임([대화 ID 가져오기](https://microsoft.github.io/mcscatblog/posts/conversationid-users/) 참고). 선언형 에이전트는 `/debug`만 입력함.

Power Apps의 **Export data** 기능으로 사용할 수 있는 트랜스크립트를 내보낼 수 있음. [트랜스크립트 내보내기 안내](https://learn.microsoft.com/en-us/microsoft-copilot-studio/analytics-transcripts-powerapps#view-and-export-conversation-transcripts-from-the-power-apps-portal)를 따르고, 내보낸 콘텐츠를 민감한 대화 데이터로 취급해야 함.

Power Apps에서 트랜스크립트를 보려면 **Bot Transcript Viewer** 역할이 필요함. **Environment maker**만으로는 액세스 권한이 부여되지 않음. 누락된 행을 단순한 지연 문제로 보기 전에 환경의 [기록 및 다운로드 설정](https://learn.microsoft.com/microsoft-copilot-studio/admin-transcript-controls#configure-transcript-recording-and-download), 보존 기간, 위의 하네스 지원 제한을 확인해야 함.

중요한 [`conversationtranscript`](https://learn.microsoft.com/power-apps/developer/data-platform/reference/entities/conversationtranscript) 열은 대화 ID와 에이전트 ID를 결합해 담는 `Name`, 활동 JSON을 담는 `Content`, 에이전트 세부 정보와 `BatchId`를 담는 `Metadata`, 그리고 `ConversationStartTime`임. 대화 ID를 사용해 내보내기에서 일치하는 `Name`을 찾음. 아래 예시는 에이전트 식별자에 `AgentId`라는 이름을 사용하지만, `Metadata`에서 실제 키는 `BotId`임.

Dataverse 기록 대상인 대화는 [문서에 설명된 저장 동작](https://learn.microsoft.com/microsoft-copilot-studio/analytics-transcripts-powerapps#understand-conversation-transcripts)에 따라 30분 동안 활동이 없으면 레코드가 저장됨. Telephony 채널에 게시된 에이전트는 *End Conversation* 이벤트 후 3분이 지나면 저장됨. 이 시간 기준이 기록 설정을 무효화하거나 지원되지 않는 대화를 나타나게 해 주지는 않음.

### 한 대화가 여러 행에 걸리는 경우

레코드를 해석하기 전에 대화 전체를 가져왔는지 확인해야 함. 같은 `Name`을 공유하는 행은 서로 독립적인 두 가지 이유로 생김.

- 30분 동안 활동이 없다가 대화가 재개되면 같은 `Name`과 새로운 `ConversationStartTime`을 가진 행에 기록됨.
- `Content` 크기는 1MB로 제한됨. 한 세션이 이 한도를 넘으면 플랫폼은 같은 `Name`과 `ConversationStartTime`을 사용하고 `BatchId`만 다르게 한 여러 행으로 나눔.

파일 작업과 스킬 실행은 상태 이벤트를 길게 생성할 수 있으므로 한 세션이 여러 배치에 걸칠 수 있음.

분석하기 전에 병합해야 함. `Name`으로 그룹화하고 세션은 `ConversationStartTime` 순으로 정렬한 다음, 각 세션의 배치는 `BatchId` 순으로 정렬함.

```text
Name = {ConversationId}_{AgentId}
  ├── ConversationStartTime T1
  │   ├── BatchId 0   ← 활동 1부
  │   ├── BatchId 1   ← 활동 2부
  │   └── BatchId 2   ← 활동 3부
  └── ConversationStartTime T2   ← 비활동 후 재개
      └── BatchId 0
```

배치 하나만 읽으면 누락된 부분을 작업 실패로 오해할 수 있음.

> **`_`로 나눠 `Name`을 파싱하지 말 것.** 대화 ID가 일반 GUID일 때만 이 방법이 통함. Teams와 Direct Line 대화 ID 자체에도 밑줄이 들어가므로 `19:…@thread.v2_{AgentId}` 같은 값은 정상임. 단순 분할을 하면 에이전트를 잘못 식별하게 됨. 전체 값을 기준으로 일치시키거나, 알고 있는 `AgentId`를 사용해 오른쪽부터 분리해야 함.

### 연결된 에이전트는 별도 행에 기록됨

연결된 에이전트는 부모 대화 ID 뒤에 자식 구간이 붙은 `Name`을 가진 별도의 트랜스크립트 행을 가질 수 있음. 부모 행에는 핸드오프와 결과가 기록되며 자식의 전체 활동 이력은 기록되지 않음.

자식 행의 `Name`은 다음과 같이 읽음.

```text
Name = {ChildConversationIdAsStored}_{AgentId}
```

여기서 설명하는 연결 에이전트 패턴에서는 `ChildConversationIdAsStored`가 `{ParentConversationId}_{ChildConversationId}`로 시작함. 자식 ID는 연관된 에이전트 도구 호출 결과에서 `conversation_id`로 반환됨. 고정된 개수의 밑줄 구간을 가정하지 말고 해당 접두사와 일치시키면서 나머지 대화 구간도 보존해야 함.

부모 트랜스크립트에서 `ConnectedAgentInitializeTraceData`와 `ConnectedAgentCompletedTraceData`를 확인하면 위임이 있었는지 파악할 수 있음. 이 표시는 연결된 에이전트가 호출됐다는 사실을 확인해 주지만, 자식의 추론과 도구 호출은 여전히 자식 트랜스크립트 행에 있음.

이는 문제를 추적할 때 실질적인 차이를 만듦. 부모 행만 가져오면 위임된 작업이 공백처럼 보임. 부모가 작업을 넘긴 뒤 시간이 흐르고, 중간에 설명이 전혀 없다가 답이 돌아오기 때문임. 답변을 만든 추론과 도구 호출은 아직 가져오지 않은 다른 행에 있음. 연결된 에이전트가 관여한 대화라면 `Name`이 부모 대화 ID로 시작하는 행을 찾은 다음, 위임 이벤트나 에이전트 도구 호출 결과를 기준으로 자식 식별자를 확인해야 함.

자식 레코드의 화자 속성도 확인해야 함. 아래 예시처럼 숫자 역할만으로는 오해할 수 있음.

### 테스트 창 대화 식별

[`ConversationInfo.isDesignMode`](https://learn.microsoft.com/microsoft-copilot-studio/analytics-transcripts-powerapps#common-activity-value-types)를 사용해 테스트 창 대화(`true`)와 테스트 창 외 트래픽(`false`)을 구분함. 플래그를 확인하기 전에 배치를 병합하고, 값이 없으면 프로덕션이 아니라 **알 수 없음**으로 둬야 함. 채널만으로 테스트 여부를 판단할 수 없음. `pva-autonomous`에도 프로덕션 활동이 있을 수 있음.

## 중점적으로 볼 필드

활동 외부 구조부터 살펴봄. 이 필드를 이용하면 진단 이벤트를 찾고, 순서를 정하고, 주변 메시지와 연결할 수 있음.

| 필드 | 알아둘 점 |
| --- | --- |
| `type` | 사용자와 에이전트 턴은 `message`, 그 밖의 진단 정보는 `trace` 또는 `event` |
| `name` / `valueType` | 이벤트 표시자임. 둘 중 하나에만 값이 들어갈 수 있으므로 항상 둘 다 확인해야 함 |
| `value` | 페이로드이며 진단 세부 정보 대부분이 여기에 들어 있음 |
| `timestamp` | epoch 초 또는 ISO 문자열일 수 있음. 더 정확한 시간 정보가 필요하면 `timestampMs`가 있을 때 우선 사용하고, 없으면 제공된 형식을 파싱함 |
| `channelId` | 실제 값에는 `pva-studio`, `pva-autonomous`, `pva-published-engine-direct`, `directline`, `msteams` 등 채널별 이름이 포함됨 |
| `replyToId` | 추적 이벤트를 이를 유발한 메시지에 연결함 |
| `from.role` | 이 레코드에서 일반적으로 에이전트는 `0`, 사용자는 `1`임. 숫자 역할을 신뢰하기 전에 화자 패턴을 확인해야 함 |

`name`과 `valueType`의 구분을 놓치기 쉬움. `name`에서는 `ToolCallTrace` 계열과 `ThinkingTrace`를 찾고, `valueType`에서는 `SessionInfo`와 `ConversationInfo`를 찾아야 함. 한 필드만 확인하면 다른 필드에 기록된 이벤트를 놓치게 됨.

### 화자 확인

연결된 에이전트 트랜스크립트에서는 양쪽 모두 `role: 1`을 사용할 수 있음. 한 가지 구분 방법은 `from.aadObjectId`임. 사용자 메시지에는 이 값이 있고 에이전트 메시지에는 없음. 다음은 식별자와 메시지가 예시용 자리표시자인 설명 및 비식별화된 쌍임.

```json
[
  {
    "type": "message",
    "from": {
      "role": 1,
      "id": "speaker-a",
      "aadObjectId": "11111111-1111-1111-1111-111111111111"
    },
    "text": "Check the order status."
  },
  {
    "type": "message",
    "from": {
      "role": 1,
      "id": "speaker-b"
    },
    "text": "The order has shipped."
  }
]
```

이 예시에서는 숫자 역할이 같아도 ID 필드로 사용자와 에이전트를 구분할 수 있음. 그렇다고 `aadObjectId`가 없는 모든 메시지가 에이전트 메시지라는 뜻은 아님. 익명 사용자이거나 ID를 제공하지 않는 채널일 수도 있음.

ID 필드 구분은 역할을 확정하는 규칙이 아니라 휴리스틱으로 취급해야 함. 먼저 모든 배치를 병합하고, `user`, `bot` 같은 명시적 문자열 역할이 있으면 이를 우선하며, 발신자 ID를 알려진 대화 맥락과 비교함. 양쪽 모두 ID가 없거나, 양쪽 모두 있거나, 서로 일치하지 않으면 발신자 필드는 그대로 보존하고 추측하지 말고 화자를 **알 수 없음**으로 표시해야 함. 메시지를 화자별로 묶기 위해 사람의 신원을 확인하거나 공개할 필요는 없음.

## 턴의 구조

일반적인 턴은 다음과 같은 형태임.

```text
사용자               Copilot 하네스             지식 / 스킬 / 도구
 |                           |                           |
 |--- 메시지 --------------->|                           |
 |                           |--- ThinkingTrace -------->|
 |                           |--- ToolCallTrace:Started >|
 |                           |<-- 상태 스트림 ------------|
 |                           |<-- 완료 또는 실패 ---------|
 |                           |--- 추가 추론(선택 사항) -->|
 |<-- 응답 ------------------|                           |
 |                           |--- turn.complete(선택) -->|
```

이 다이어그램은 읽기 위한 안내이지 고정된 순서가 아님. 추론은 여러 조각으로 올 수 있고, 호출은 연속으로 발생하거나 실패 직후 또는 턴 시작과 동시에 발생할 수 있음. 일부 호출에는 중간 상태 스트림이 포함됨. 스킬은 샌드박스 이벤트를 매우 많이 생성할 수 있고, 완료 이벤트가 나중에 분리된 행에 기록될 수도 있음.

## 중요한 이벤트

### `ThinkingTrace`

`ThinkingTrace`에는 [활동 추적](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/authoring-activity-trace)에 표시되는 추론 텍스트가 `thinkingText` 필드로 들어 있음.

텍스트는 델타 조각으로 전달된 뒤, 이 조각을 합친 누적 스냅샷으로 이어질 수 있음. 같은 턴에서 나중에 또 다른 구간이 올 수도 있음. 이를 제대로 읽으려면 델타를 버퍼링하고 스냅샷을 중복으로 덧붙이지 않도록 인식해야 함. 추론 순서가 어긋나지 않도록 다음 도구 호출 전에 미완성 버퍼도 비워야 함.

추론은 시간 측정 작업이 아니라 서술이므로 앞서 수행된 단계 옆에 인라인 텍스트로 놓고 읽는 것이 가장 적절함. 또한 모든 내부 모델 작업을 완전히 기록한 내용도 아님. 이는 제품이 디버깅을 위해 노출하는 추적 정보이며 세부 수준은 달라질 수 있음.

### `ToolCallTrace` 계열

이 접두사를 공유하는 이벤트는 네 가지이며, 서로 어떻게 다른지 알아야 함.

일반 `ToolCallTrace`에는 `Running Bash...`, `Reading a file...`, `Loading skill...`, `Calling KnowledgeSearch` 같은 증분 `status` 문자열이 들어 있음. 파일 작업이 많은 턴에서는 이 이벤트가 레코드 대부분을 차지할 수 있음. 진행 상황은 상태 문자열로 확인하고 호출 흐름은 생명주기 표시자로 재구성해야 함.

`ToolCallTrace:Started`는 트랜스크립트에서 가장 중요한 이벤트임. 하네스가 무엇을 선택했고 어떤 준비를 했는지 기록함.

| 필드 | 의미 |
| --- | --- |
| `toolCallId` | 시작, 완료, 실패 이벤트가 공유하는 상관관계 ID |
| `toolName` | 내부 도구 식별자 |
| `toolDisplayName` | 활동 추적에 표시되는 사람이 읽을 수 있는 이름 |
| `toolKind` | 기능 범주: `search`, `tool`, `agent` |
| `filledParameters` | 에이전트가 제공한 입력 |
| `unfilledParameters` | 아직 누락된 입력 |
| `hiddenFilledParameters` | 사용자 입력으로 표시되지 않는 런타임 제공 값 |

스킬은 별도로 처리해야 함. `toolName: "skill"`이면 로드된 스킬로 인식하고 `toolDisplayName`을 스킬 이름으로 사용함. `toolKind`가 반드시 있다고 가정하거나 모든 스킬을 일반 이름 `skill` 하나로 묶으면 안 됨.

`ToolCallTrace:Completed`는 호출의 성공적인 종료를 나타냄. 같은 `toolCallId`, `durationMs`, 텍스트 또는 JSON일 수 있는 `result`가 들어 있음. 각 단계에서 얻은 관찰 결과는 `result`에 있음.

`ToolCallTrace:Failed`는 커넥터 인증 문제, 잘못된 매개 변수, 시간 초과, MCP 또는 샌드박스 오류를 확인할 첫 번째 위치임. `status`와 `errorMessage`를 모두 확인해야 함. 아래 예시처럼 `status` 문자열에 진단 정보가 직접 들어갈 수 있음.

```text
list_records_with_organization failed: Connector returned 403:
```

```json
{
  "error": {
    "code": "0x80072560",
    "message": "The user is not a member of the organization."
  }
}
```

이 경우 별도의 오류 필드를 열지 않아도 HTTP 상태와 커넥터 메시지를 확인할 수 있음. 다른 실패는 유용한 세부 정보가 `errorMessage`에 들어 있을 수 있음.

### `turn.complete` 및 `turn.awaitConsent`

`turn.complete`는 해당 턴의 하네스 작업이 끝났음을 나타냄. 페이로드가 비어 있으므로 표시자 자체가 전체 신호임. 에이전트의 응답 뒤에 올 수 있지만 모든 턴에 나타나지는 않음. 턴이 끝났다는 긍정적인 확인으로는 사용하되 필수 경계로 간주하지 말고, 없다고 실패로 해석하지 않아야 함.

`turn.awaitConsent`는 동의 카드를 표시하는 커넥터 작업처럼 도구 실행에 사용자 승인이 필요할 때 나타남. 페이로드에는 `requestId`, `toolName`, 승인 대기 중인 `connectors`가 들어 있음. 이 이벤트에서 멈춘 턴은 에이전트가 아니라 사용자를 기다리는 중임. 존재하지 않는 성능 문제를 찾기 전에 이를 알아야 함.

### `SessionInfo`

여러 세션을 분류할 때는 `SessionInfo`부터 살펴보면 유용함. `startTimeUtc`, `endTimeUtc`, `turnCount`, `type`, `outcome`, `outcomeReason`으로 시작함. 추가 필드로 `impliedSuccess`, `csatScore`, `lastUserIntentId`가 있을 수 있지만 모든 레코드에 존재한다고 가정하면 안 됨.

[`SessionInfo` 참조](https://learn.microsoft.com/microsoft-copilot-studio/analytics-transcripts-powerapps#common-activity-value-types) 설명대로 **세션 유형**과 **세션 결과**는 별도 열에 보관해야 함. 유형에는 `Engaged`, `Unengaged`가 있음. 트랜스크립트 계열마다 결과 표기가 다르므로 모든 계열이 같은 집합을 사용한다고 가정하지 말고 `Resolved`, `Abandoned`, `HandOff`, 문자 그대로의 `None`을 서로 구분해야 함.

원래 값을 보존해야 함. 대소문자 차이는 대소문자를 구분하지 않는 일치로 처리할 수 있지만 이름이 다른 결과를 합치면 안 됨. `HandOff`와 `Escalated`, 문자 그대로의 `None`과 누락된 값을 각각 구분해야 함. 알 수 없는 값은 의미를 추측하지 말고 그대로 유지하며, `None`을 대화가 성공했다는 증거로 취급하지 않아야 함.

함께 제공되는 `outcomeReason`은 세션이 끝난 이유를 설명하며, 대개 outcome만 있는 것보다 유용함. 예시 값으로 `NoError`, `UserExit`, `Resolved`, `UserError`, `SystemError`, `AgentTransferConfiguredByAuthor`, `AgentTransferRequestedByUser`, `AgentTransferFromQuestionMaxAttempts`가 있음.

## 간략한 턴 예시

아래 예시는 상태 스트림을 생략하고 가상의 메시지와 식별자를 사용함.

```json
[
  {
    "type": "message",
    "from": {
      "role": 1
    },
    "text": "Any open orders for Contoso?"
  },

  {
    "type": "trace",
    "name": "ThinkingTrace",
    "value": {
      "thinkingText": "I need to look up open orders for this account."
    }
  },

  {
    "type": "trace",
    "name": "ToolCallTrace:Started",
    "value": {
      "toolCallId": "call_01",
      "toolName": "list_records",
      "toolKind": "tool",
      "filledParameters": {
        "table": "orders"
      }
    }
  },

  {
    "type": "trace",
    "name": "ToolCallTrace:Completed",
    "value": {
      "toolCallId": "call_01",
      "durationMs": 812,
      "result": "{\"count\":3}"
    }
  },

  {
    "type": "message",
    "from": {
      "role": 0
    },
    "text": "Contoso has 3 open orders."
  },

  {
    "type": "trace",
    "name": "turn.complete",
    "value": {}
  }
]
```

스크립트가 아니라 반복 흐름으로 읽어야 함. 추론이 호출을 준비하고, 호출은 관찰 결과를 반환하며, 그 결과가 답변을 만들거나 다음 추론으로 이어짐.

## 신뢰할 수 있는 정보

몇 가지 원칙을 지키면 잘못 해석할 가능성을 줄일 수 있음.

누락된 완료 이벤트가 다음 행에 기록됐을 수 있으므로 개수를 세기 전에 분리된 행을 병합해야 함. 모든 스캔에서 `name`과 `valueType`을 확인해야 함. 도구 호출은 인접 여부가 아니라 `toolCallId`로 연결해야 함. 여러 세션을 분류할 때 `SessionInfo`부터 읽고 `outcomeReason`으로 실패와 일반적인 핸드오프를 구분하는 데 도움을 받아야 함.

다이어그램만 보고 순서를 추론하지 않도록 주의해야 함. 앞에 추론이 없는 호출이 있다고 해서 에이전트가 단계를 건너뛰었다는 증거는 아님. 가져온 레코드에 시작 이벤트 없이 완료 이벤트만 있을 수도 있으므로 버리지 말고 유지해야 함.

생명주기 표시자가 없다는 사실도 약한 근거로만 취급해야 함. 완료는 트리거 뒤에 오고 `turn.complete`는 선택 사항이며, 추론은 제품이 노출하기로 한 경우에만 나타남. 기록된 완료는 플랫폼이 보고한 내용에 대한 유용한 증거이지 사용자의 목표가 달성됐다는 증명은 아님. 누락되거나 가려진 콘텐츠에도 맥락이 필요함.

## 마무리

대화를 확인할 수 있다면 Preview 기록이나 Agent Debugger부터 시작함. Copilot 하네스 트랜스크립트를 더 깊게 살펴봐야 한다면 먼저 모든 레코드를 가져오고, 화자를 확인한 다음, 도구 호출 ID를 따라 인수와 결과를 살펴봄. 수천 줄의 상태 로그를 처음부터 끝까지 읽는 것보다 대개 이 방법이 유용함.

공백을 실패로 판단하기 전에 다른 배치, 자식 대화 또는 승인 대기 요청이 있는지 확인해야 함. 채팅 화면은 똑같아 보여도 각각 해결 방법은 다름.
