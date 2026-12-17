---
layout: "chapter"
title: "Microsoft Copilot harness 대화 기록 들여다보기: 추론, 도구, 턴 생명주기"
short_title: "Copilot harness 대화 기록"
description: "Microsoft Copilot harness 대화 기록에서 기록된 추론과 도구 호출 및 결과를 읽고 턴의 진행 과정을 이해합니다."
order: 27
category: "catblog"
date: 2026-08-23
source_url: "https://microsoft.github.io/mcscatblog/posts/reading-github-copilot-harness-transcripts/"
source_author: "Ravikiran Patil"
source_published: "2026-08-23"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/reading-github-copilot-harness-transcripts/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/)(Microsoft Copilot Studio CAT)의 Ravikiran Patil(@patilravikiran) 원문 [Inside Microsoft Copilot harness Transcripts: Reasoning, Tools, and Turn Lifecycles](https://microsoft.github.io/mcscatblog/posts/reading-github-copilot-harness-transcripts/)(2026-08-23)을 한글로 옮긴 것입니다. 원문 표현이 우선합니다.
</div>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/reading-github-copilot-harness-transcripts/header.svg' | relative_url }}" alt="CAT 조사자가 Microsoft Copilot harness 대화 기록에서 기록된 추론, 도구 호출, 결과 및 턴 완료를 추적합니다." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
</figure>

사용자가 어제 에이전트가 잘못된 답변을 줬다고 말합니다. 오늘 같은 질문을 해 보니 완벽하게 올바른 응답이 돌아옵니다.

질문을 재현하는 것은 유용하지만 이전 대화에서 무슨 일이 일어났는지는 알려 주지 않습니다. 에이전트는 어떤 도구를 선택했을까요? 무엇이 반환됐을까요? 어떤 오류 때문에 멈췄을까요, 아니면 사용자의 권한이 필요했을까요?

[Microsoft Copilot harness](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/overview)를 사용하는 에이전트는 다른 종류의 대화 기록 이벤트를 사용합니다. 이 이벤트를 통해 기록된 추론 텍스트를 읽고, 에이전트가 호출한 도구와 그 도구가 반환한 내용을 확인할 수 있습니다. 이 글에서는 해당 이벤트를 찾고 무슨 일이 일어났는지 해석하는 방법을 설명합니다.

## JSON이 아니라 도구부터 시작하기

**Preview**에서 볼 수 있는 대화라면 [**Preview > History**](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/preview-history)부터 시작하세요. 대화를 선택하거나 **Find by ID**를 사용해 메시지와 활동 추적을 검토합니다. 현재 진행 중인 대화뿐 아니라 과거 상호작용도 검토할 수 있습니다.

[Copilot Agent Kit 개요](https://microsoft.github.io/mcscatblog/posts/copilot-studio-kit/)는 또 다른 유용한 출발점을 소개합니다. 다음 두 도구의 차이를 알아 두면 좋습니다.

- **[Agent Debugger](https://learn.microsoft.com/en-us/microsoft-copilot-studio/guidance/kit-agent-debugger)**는 대화 기록에 해당 세부 정보가 있는 경우 기록된 대화의 실행 경로, 추론, 도구 인수와 결과를 살펴보는 데 도움이 됩니다.
- **[Conversation Analyzer](https://learn.microsoft.com/microsoft-copilot-studio/guidance/kit-conversation-analyzer)**는 추론과 도구 추적보다는 감정, 개인 데이터 또는 사용자 지정 분석 프롬프트처럼 메시지 수준의 질문을 위한 도구입니다. 특히 연결된 에이전트 대화에서는 화자 레이블과 배치가 완전한지 확인하세요.

특정 페이로드를 조사하거나 부모와 자식 대화를 연결하거나 직접 분석을 작성해야 할 때는 원시 JSON이 다음 단계입니다. 처음부터 JSON으로 시작할 필요는 없습니다.

> **Dataverse에서 찾기 전에 사용 가능 여부를 확인하세요.** [대화 기록 액세스 지침](https://learn.microsoft.com/microsoft-copilot-studio/admin-transcript-controls)에는 Microsoft Copilot 에이전트가 Dataverse 대화 기록 저장의 제외 대상으로 나와 있습니다. 최신 지침과 환경의 기록 설정을 확인하고, 사용 가능하다면 Preview 기록을 이용하세요. 저장되지 않은 기록은 Kit이나 수동 내보내기로도 가져올 수 없습니다.

## 사용 가능한 대화 기록에서 살펴볼 사항

[Open the Hood](https://microsoft.github.io/mcscatblog/posts/open-the-hood-copilot-studio-transcripts/)에서는 `IntentRecognition`, `DialogRedirect`, `nodeTraceData` 같은 토픽 및 라우팅 이벤트를 다룹니다. 여기서는 에이전트가 무엇을 추론했는지, 어떤 기능을 선택했는지, 어떤 인수를 제공했는지, 무엇이 반환됐는지, 턴이 완료됐는지가 유용한 질문입니다.

Copilot harness의 에이전트는 [지식](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/knowledge-copilot-studio)과 [도구](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/tools-overview)를 선택하고 [스킬](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/skills-overview)을 활성화하며 결과에 맞춰 대응할 수 있습니다. 미리 작성된 토픽 경로를 기대하기보다 이 순서를 따라가세요.

`name`과 `valueType` 양쪽에서 `ToolCallTrace`와 `ThinkingTrace`를 찾으세요. 이들은 여기서 다루는 이벤트 계열을 나타냅니다. `DynamicPlan` 이벤트에는 앞선 글에서 설명한 토픽 및 계획 분석이 필요합니다. 메시지만 있거나 혼합된 대화 기록은 더 자세히 살펴봐야 합니다. 마커 하나가 없다는 것만으로 어떤 harness가 생성했는지 판단할 수는 없습니다.

## 기록 찾기

사용자에게 채팅에 `/debug conversationid`를 입력해 달라고 요청하세요. 그러면 GUID가 반환되며, 특정 대화를 찾는 가장 빠른 방법입니다([대화 ID를 가져오는 방법](https://microsoft.github.io/mcscatblog/posts/conversationid-users/) 참조). 선언형 에이전트에서는 대신 `/debug`만 사용합니다.

Power Apps의 **Export data** 기능을 사용하여 사용 가능한 대화 기록을 내보낼 수 있습니다. [대화 기록 내보내기 지침](https://learn.microsoft.com/en-us/microsoft-copilot-studio/analytics-transcripts-powerapps#view-and-export-conversation-transcripts-from-the-power-apps-portal)을 따르고, 내보낸 콘텐츠를 민감한 대화 데이터로 취급하세요.

Power Apps에서 대화 기록을 보려면 **Bot Transcript Viewer** 역할이 필요합니다. **Environment maker**만으로는 액세스 권한이 부여되지 않습니다. 행이 보이지 않을 때 단순히 저장 시간이 아직 지나지 않았다고 판단하기 전에 환경의 [기록 및 다운로드 설정](https://learn.microsoft.com/microsoft-copilot-studio/admin-transcript-controls#configure-transcript-recording-and-download), 보존 기간, 위에서 설명한 harness 사용 가능 여부 제한을 확인하세요.

중요한 [`conversationtranscript`](https://learn.microsoft.com/power-apps/developer/data-platform/reference/entities/conversationtranscript) 열은 대화 ID와 에이전트 ID를 결합한 `Name`, 활동 JSON을 담은 `Content`, 에이전트 세부 정보와 `BatchId`를 담은 `Metadata`, 그리고 `ConversationStartTime`입니다. 대화 ID를 사용해 내보낸 데이터에서 일치하는 `Name` 값을 찾으세요. 아래 예제에서는 에이전트 식별자에 `AgentId`를 사용하지만, `Metadata`의 실제 키는 `BotId`입니다.

Dataverse 기록 대상인 대화의 경우 [문서에 명시된 저장 동작](https://learn.microsoft.com/microsoft-copilot-studio/analytics-transcripts-powerapps#understand-conversation-transcripts)은 30분 동안 활동이 없으면 레코드를 저장하는 것입니다. Telephony 채널에 게시된 에이전트는 *End Conversation* 이벤트 후 3분이 제한 시간입니다. 이 시간 기준이 기록 설정보다 우선하거나 지원되지 않는 대화를 나타나게 해 주지는 않습니다.

### 하나의 대화, 여러 행

레코드를 해석하기 전에 대화 전체를 확보했는지 확인하세요. 같은 `Name`을 공유하는 행은 서로 독립적인 두 가지 이유로 발생합니다.

- 30분 동안 활동이 없다가 다시 시작하면 같은 `Name`과 새로운 `ConversationStartTime`을 가진 새 행에 활동이 기록됩니다.
- `Content`는 1MB로 제한됩니다. 한 세션이 이 한도를 초과하면 플랫폼이 같은 `Name`과 `ConversationStartTime`을 갖지만 `BatchId`는 서로 다른 여러 행으로 나눕니다.

파일 작업과 스킬 실행은 긴 상태 이벤트 스트림을 생성할 수 있으므로 한 세션이 여러 배치에 걸칠 수 있습니다.

무엇이든 분석하기 전에 병합하세요. `Name`으로 그룹화하고, 세션을 `ConversationStartTime`순으로 정렬한 다음 각 세션의 배치를 `BatchId`순으로 정렬합니다.

```text
Name = {ConversationId}_{AgentId}
  ├── ConversationStartTime T1
  │   ├── BatchId 0   ← activities part 1
  │   ├── BatchId 1   ← activities part 2
  │   └── BatchId 2   ← activities part 3
  └── ConversationStartTime T2   ← resumed after inactivity
      └── BatchId 0
```

한 배치만 읽으면 누락된 부분을 작업 실패로 오해할 수 있습니다.

> **`Name`을 `_`로 나누어 파싱하지 마세요.** 이 방법은 대화 ID가 단순 GUID일 때만 작동합니다. Teams와 Direct Line 대화 ID 자체에도 밑줄이 들어가므로 `19:…@thread.v2_{AgentId}` 같은 값은 정상이며 단순하게 나누면 에이전트를 잘못 식별합니다. 전체 값을 기준으로 일치시키거나 알려진 `AgentId`를 이용해 오른쪽부터 분리하세요.

### 연결된 에이전트는 자체 행에 기록합니다

연결된 에이전트는 부모 대화 ID와 자식 세그먼트가 포함된 `Name` 값을 가진 별도의 대화 기록 행을 가질 수 있습니다. 부모는 인계와 결과를 기록할 뿐 자식의 전체 활동 이력은 기록하지 않습니다.

자식 행의 `Name`은 다음과 같이 읽습니다.

```text
Name = {ChildConversationIdAsStored}_{AgentId}
```

여기서 설명하는 연결된 에이전트 패턴에서 `ChildConversationIdAsStored`는 `{ParentConversationId}_{ChildConversationId}`로 시작합니다. 자식 ID는 연관된 에이전트 도구 호출 결과의 `conversation_id`로 반환됩니다. 밑줄로 구분된 부분의 개수가 고정돼 있다고 가정하지 말고 해당 접두사를 일치시킨 뒤 나머지 대화 세그먼트도 보존하세요.

부모 대화 기록에서 `ConnectedAgentInitializeTraceData`와 `ConnectedAgentCompletedTraceData`를 통해 위임을 확인할 수 있습니다. 이 마커는 연결된 에이전트가 호출됐음을 확인해 주지만, 자식의 추론과 도구 호출은 여전히 자식 대화 기록 행에 있습니다.

이는 문제를 분류할 때 실질적인 영향을 줍니다. 부모 행만 가져오면 위임된 작업이 빈 구간처럼 보입니다. 부모가 작업을 넘기고 시간이 흐른 뒤 답변이 돌아오지만, 그 사이에 무슨 일이 일어났는지 설명하는 내용이 없습니다. 그 답변을 만든 추론과 도구 호출은 아직 가져오지 않은 행에 있습니다. 대화에 연결된 에이전트가 포함된 경우 `Name`이 부모 대화 ID로 시작하는 행을 찾고, 위임 이벤트나 에이전트 도구 호출 결과를 통해 자식 식별자를 확인하세요.

자식 기록에서도 화자 식별을 확인하세요. 아래 예제처럼 숫자 역할만 보면 오해할 수 있습니다.

### 테스트 창 대화 식별하기

[`ConversationInfo.isDesignMode`](https://learn.microsoft.com/microsoft-copilot-studio/analytics-transcripts-powerapps#common-activity-value-types)를 사용해 테스트 창 대화(`true`)와 테스트 창 외의 트래픽(`false`)을 구분하세요. 플래그를 확인하기 전에 배치를 병합하고, 값이 없으면 프로덕션이 아니라 **알 수 없음**으로 유지하세요. 채널만으로는 테스트 여부를 판단할 수 없습니다. `pva-autonomous`에도 프로덕션 활동이 있을 수 있습니다.

## 중점적으로 살펴볼 필드

활동의 기본 외피부터 시작하세요. 다음 필드를 이용하면 진단 이벤트를 찾고 순서를 정하며 주변 메시지와 연결할 수 있습니다.

| 필드 | 알아둘 점 |
| --- | --- |
| `type` | 사용자와 에이전트 턴은 `message`, 진단용 항목은 `trace` 또는 `event` |
| `name` / `valueType` | 이벤트 마커. 일부 이벤트는 둘 중 하나만 채우므로 항상 둘 다 확인 |
| `value` | 페이로드이며 거의 모든 진단 세부 정보가 들어 있는 곳 |
| `timestamp` | epoch 초 또는 ISO 문자열일 수 있음. 더 세밀한 시간 정보가 필요하면 `timestampMs`가 있을 때 우선 사용하고, 없으면 제공된 형식을 파싱 |
| `channelId` | 실제 값에는 `pva-studio`, `pva-autonomous`, `pva-published-engine-direct`, `directline`, `msteams` 및 기타 채널별 이름이 포함됨 |
| `replyToId` | 추적 이벤트를 이를 유발한 메시지에 연결 |
| `from.role` | 이 기록에서는 보통 에이전트가 `0`, 사용자가 `1`. 숫자 역할을 신뢰하기 전에 화자 패턴 확인 |

`name`과 `valueType`에 나뉘어 있다는 점은 놓치기 쉽습니다. `name`에서는 `ToolCallTrace` 계열과 `ThinkingTrace`를, `valueType`에서는 `SessionInfo`와 `ConversationInfo`를 찾으세요. 한 필드만 확인하면 다른 필드에 기록된 이벤트를 놓칩니다.

### 누가 말하고 있는지 확인하기

연결된 에이전트의 대화 기록은 양쪽 모두에 `role: 1`을 사용할 수 있습니다. 한 패턴에서는 `from.aadObjectId`로 구분합니다. 사용자 메시지에는 있지만 에이전트 메시지에는 없습니다. 다음은 설명을 위해 민감한 정보를 제거한 예제 쌍이며, 식별자와 메시지 텍스트는 자리 표시자입니다.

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

이 예에서는 숫자 역할이 같아도 ID 필드가 사용자와 에이전트를 구분하는 데 도움이 됩니다. 그렇다고 `aadObjectId`가 없는 모든 메시지가 에이전트 메시지라는 뜻은 아닙니다. 익명 사용자나 ID를 생략하는 채널에서도 이 필드가 빠질 수 있습니다.

ID 필드를 이용한 구분은 역할에 대한 보장이 아니라 경험적 단서로 취급하세요. 먼저 모든 배치를 병합하고, `user` 및 `bot`처럼 명시된 문자열 역할이 있으면 이를 존중하며, 발신자 ID를 알려진 대화 맥락과 비교하세요. 양쪽 모두 ID가 없거나, 양쪽 모두 ID가 있거나, 일관되지 않다면 발신자 필드를 보존하고 추측하는 대신 화자를 **알 수 없음**으로 표시하세요. 메시지를 화자별로 그룹화하기 위해 해당 인물의 신원을 확인하거나 공개할 필요는 없습니다.

## 턴의 구조

일반적인 턴의 형태는 다음과 같습니다.

```text
  User           Copilot harness                      Knowledge / Skill / Tool
    |                   |                                         |
    |-- message ------->|                                         |
    |                   |--+ ThinkingTrace                        |
    |                   |<-+                                      |
    |                   |-- ToolCallTrace:Started --------------->|
    |                   |<-- ToolCallTrace status stream ---------|
    |                   |<-- ToolCallTrace:Completed or Failed ---|
    |                   |--+ More reasoning if needed             |
    |                   |<-+                                      |
    |<-- message -------|                                         |
    |                   |--+ turn.complete                        |
    |                   |<-+                                      |
```

이 다이어그램은 읽기 위한 안내이지 고정된 순서가 아닙니다. 추론은 여러 조각으로 도착할 수 있으며, 호출은 연달아 실행되거나 실패 직후 또는 턴이 시작되자마자 실행될 수 있습니다. 일부 호출에는 중간 상태 스트림이 포함됩니다. 스킬은 매우 많은 샌드박스 이벤트를 생성할 수 있고, 완료 이벤트가 나중에 분할된 행에 들어갈 수도 있습니다.

## 중요한 이벤트

### `ThinkingTrace`

`ThinkingTrace`는 [활동 추적](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/authoring-activity-trace)에 표시되는 추론 텍스트를 `thinkingText` 필드에 담습니다.

텍스트가 델타 조각들로 도착한 다음 해당 조각을 합친 것과 동일한 누적 스냅샷이 뒤따를 수 있습니다. 같은 턴에서 이후 세그먼트가 이어질 수도 있습니다. 이 패턴을 올바르게 읽으려면 델타를 버퍼링하고 스냅샷을 두 번째로 덧붙이지 않도록 식별하며, 추론 순서가 어긋나지 않도록 다음 도구 호출 전에 미완성 버퍼를 비우세요.

추론은 시간이 측정되는 작업이 아니라 서술이므로 추론에 이어지는 단계 옆에 인라인 텍스트로 두면 읽기 좋습니다. 또한 모든 내부 모델 작업의 완전한 기록은 아닙니다. 제품이 디버깅을 위해 노출하는 추적이며 그 세부 수준은 달라집니다.

### `ToolCallTrace` 계열

서로 다른 네 이벤트가 이 접두사를 공유하며, 그 차이가 중요합니다.

일반 `ToolCallTrace`는 `Running Bash...`, `Reading a file...`, `Loading skill...`, `Calling KnowledgeSearch` 같은 점진적인 `status` 문자열을 담습니다. 파일 작업이 많은 턴에서는 이들이 기록의 대부분을 차지할 수 있습니다. 상태 문자열로 진행 상황을 이해하고 생명주기 마커로 호출을 재구성하세요.

`ToolCallTrace:Started`는 대화 기록에서 가장 유용한 이벤트입니다. harness가 무엇을 선택하고 준비했는지 기록합니다.

| 필드 | 의미 |
| --- | --- |
| `toolCallId` | 시작, 완료, 실패 이벤트가 공유하는 상관 관계 ID |
| `toolName` | 내부 도구 식별자 |
| `toolDisplayName` | 활동 추적에 표시되는 사람이 읽기 쉬운 이름 |
| `toolKind` | 기능 범주: `search`, `tool` 또는 `agent` |
| `filledParameters` | 에이전트가 제공한 입력 |
| `unfilledParameters` | 아직 누락된 입력 |
| `hiddenFilledParameters` | 사용자 입력으로 표시되지 않는 런타임 제공 값 |

스킬에는 특별한 처리가 필요합니다. `toolName: "skill"`로 로드된 스킬을 식별하고, 이름에는 `toolDisplayName`을 사용하세요. `toolKind`가 반드시 있다고 가정하거나 모든 스킬을 일반 이름 `skill` 아래에 묶지 마세요.

`ToolCallTrace:Completed`는 호출이 성공적으로 종료됐음을 나타내며, 동일한 `toolCallId`, `durationMs`, 텍스트 또는 JSON일 수 있는 `result`를 담습니다. 해당 단계에서 관찰한 내용은 `result`에 있습니다.

`ToolCallTrace:Failed`는 커넥터 인증 문제, 잘못된 매개 변수, 시간 초과, MCP 또는 샌드박스 오류를 찾을 때 가장 먼저 살펴볼 곳입니다. `status`와 `errorMessage`를 모두 확인하세요. 다음 예시처럼 `status` 문자열에 진단 정보가 직접 포함될 수 있습니다.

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

여기서는 별도 오류 필드를 열지 않고도 HTTP 상태와 커넥터 메시지를 볼 수 있습니다. 다른 실패에서는 유용한 세부 정보가 `errorMessage`에 들어 있을 수 있습니다.

### `turn.complete`와 `turn.awaitConsent`

`turn.complete`는 해당 턴의 harness 작업이 끝났음을 나타냅니다. 페이로드가 비어 있으므로 마커 자체가 신호의 전부입니다. 에이전트의 답변 뒤에 나타날 수 있지만 모든 턴에 있는 것은 아닙니다. 턴이 종료됐다는 명확한 확인으로 취급하되 반드시 필요한 경계로 여기지 말고, 없다는 이유로 실패했다고 해석하지 마세요.

`turn.awaitConsent`는 동의 카드를 표시하는 커넥터 작업처럼 도구에 사용자 권한 부여가 필요할 때 나타납니다. 페이로드에는 `requestId`, `toolName`, 권한 부여를 기다리는 `connectors`가 들어 있습니다. 이 이벤트에서 멈춘 턴은 에이전트가 아니라 사용자를 기다리는 것이므로, 실제로 존재하지 않는 성능 문제를 찾아 나서기 전에 알아 두면 좋습니다.

### `SessionInfo`

`SessionInfo`는 여러 세션의 문제를 분류할 때 유용한 첫 출발점입니다. `startTimeUtc`, `endTimeUtc`, `turnCount`, `type`, `outcome`, `outcomeReason`부터 살펴보세요. 추가 필드로 `impliedSuccess`, `csatScore`, `lastUserIntentId`가 있을 수 있지만 모든 레코드에 있다고 가정하지 마세요.

[`SessionInfo` 참조](https://learn.microsoft.com/microsoft-copilot-studio/analytics-transcripts-powerapps#common-activity-value-types)에 설명된 대로 **세션 유형**과 **세션 결과**는 별도 열에 보관하세요. 유형에는 `Engaged`와 `Unengaged`가 있습니다. 결과의 표기는 대화 기록 계열에 따라 다르므로 모든 계열이 같은 값 집합을 사용한다고 가정하지 말고 `Resolved`, `Abandoned`, `HandOff`, 리터럴 문자열 `None` 같은 값을 각각 구분하세요.

원래 값을 보존하세요. 대소문자를 구분하지 않는 일치 검색으로 대문자 표기 차이를 처리할 수 있지만 이름이 다른 결과를 합치지는 마세요. `HandOff`와 `Escalated`를 구분하고 리터럴 `None`과 값이 없는 경우도 구분하세요. 낯선 값은 의미를 추측하지 말고 유지하며, `None`을 대화가 성공했다는 증거로 취급하지 마세요.

함께 제공되는 `outcomeReason`은 세션이 종료된 이유를 설명하며 보통 결과 값만 보는 것보다 더 유용합니다. 예시 값으로 `NoError`, `UserExit`, `Resolved`, `UserError`, `SystemError`, `AgentTransferConfiguredByAuthor`, `AgentTransferRequestedByUser`, `AgentTransferFromQuestionMaxAttempts`가 있습니다.

## 간추린 턴

다음 예시 턴은 상태 스트림을 생략하고 가상의 메시지와 식별자를 사용합니다.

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

이를 고정된 스크립트가 아니라 반복 과정으로 읽으세요. 추론이 호출을 준비하고, 호출이 관찰 결과를 반환하며, 그 결과가 답변을 만들거나 다음 추론 단계의 입력이 됩니다.

## 무엇을 신뢰할 것인가

몇 가지 습관을 들이면 잘못 해석하는 일을 막을 수 있습니다.

무엇이든 세기 전에 분할된 행을 병합하세요. 누락된 완료 이벤트가 다음 행에 들어 있을 수 있기 때문입니다. 검색할 때마다 `name`과 `valueType`을 모두 확인하세요. 도구 호출은 인접 여부가 아니라 `toolCallId`로 연결하세요. 대량으로 문제를 분류할 때는 `SessionInfo`를 먼저 읽고 `outcomeReason`으로 실패와 일반적인 인계를 구분하세요.

다이어그램에서 순서를 추론할 때는 주의하세요. 앞에 추론이 없는 호출은 에이전트가 단계를 건너뛰었다는 증거가 아닙니다. 가져온 기록에는 시작 이벤트 없이 완료 이벤트만 있을 수도 있으므로 버리지 말고 유지하세요.

또한 생명주기 마커가 없다는 사실은 약한 증거로 취급하세요. 완료 이벤트는 이를 유발한 작업보다 뒤에 나오고, `turn.complete`는 선택 사항이며, 추론은 제품이 노출하기로 한 부분에만 나타납니다. 기록된 완료 이벤트는 플랫폼이 무엇을 보고했는지 보여 주는 유용한 증거이지 사용자의 목표가 달성됐다는 증거는 아닙니다. 누락되거나 가려진 콘텐츠도 맥락을 확인해야 합니다.

## 마무리

해당 대화를 볼 수 있다면 Preview 기록 또는 Agent Debugger부터 시작하세요. Copilot harness 대화 기록을 더 깊이 살펴봐야 한다면 먼저 모든 레코드를 가져오고 누가 말하는지 확인한 다음 도구 호출 ID를 따라 인수와 결과를 추적하세요. 대체로 수천 개의 상태 줄을 처음부터 끝까지 읽는 것보다 유용합니다.

빈 구간을 실패라고 판단하기 전에 다른 배치, 자식 대화 또는 대기 중인 동의 요청이 있는지 확인하세요. 채팅에서 똑같이 보이더라도 각각 해결해야 할 문제는 다릅니다.
