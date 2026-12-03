---
layout: "chapter"
date: 2026-08-23
title: "Microsoft Copilot 하네스 대화 기록 들여다보기: 추론, 도구, 턴 수명 주기"
short_title: "Copilot 하네스 대화 기록"
description: "Microsoft Copilot 하네스 대화 기록에서 기록된 추론, 도구 호출과 결과, 턴의 진행 과정을 읽는 방법을 알아봄."
order: 27
category: "catblog"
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
  <img src="{{ '/assets/catblog/reading-github-copilot-harness-transcripts/header.svg' | relative_url }}" alt="CAT 조사관이 Microsoft Copilot 하네스 대화 기록에서 기록된 추론, 도구 호출, 결과, 턴 완료를 따라가는 모습" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
</figure>

사용자가 어제 에이전트에게 잘못된 답변을 받았다고 이야기함. 오늘 똑같은 질문을 해 보니 아주 좋은 답변이 돌아옴.

질문을 재현하는 것은 유용하지만, 앞선 대화에서 실제로 무슨 일이 있었는지는 알려 주지 못함. 에이전트가 어떤 도구를 골랐는지, 어떤 결과가 돌아왔는지, 무언가 실패해서 멈춘 것인지 아니면 사용자의 권한 승인이 필요했던 것인지 확인해야 함.

[Microsoft Copilot 하네스](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/overview) 기반 에이전트는 다른 종류의 대화 기록 이벤트를 사용함. 이 이벤트를 통해 기록된 추론 텍스트를 읽고, 에이전트가 호출한 도구를 확인하며, 도구가 반환한 내용을 살펴볼 수 있음. 이 글에서는 그 이벤트를 찾고 실제로 일어난 일을 해석하는 방법을 설명함.

## JSON보다 도구부터 살펴보기

**Preview**에서 확인할 수 있는 대화라면 [**Preview > History**](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/preview-history)부터 시작하면 됨. 대화를 선택하거나 **Find by ID**를 사용해 메시지와 활동 추적을 검토할 수 있음. 과거 상호작용도 검토할 수 있으며, 추적이 현재 실행 중인 대화로 한정되지는 않음.

[Copilot Agent Kit 개요](https://microsoft.github.io/mcscatblog/posts/copilot-studio-kit/)에서도 유용한 출발점을 소개함. 다음 두 도구의 차이를 알아 둘 필요가 있음.

- **[Agent Debugger](https://learn.microsoft.com/en-us/microsoft-copilot-studio/guidance/kit-agent-debugger)**는 대화 기록에 해당 세부 정보가 있을 때 기록된 대화의 실행 경로, 추론, 도구 인수와 결과를 살펴보는 데 도움이 됨.
- **[Conversation Analyzer](https://learn.microsoft.com/microsoft-copilot-studio/guidance/kit-conversation-analyzer)**는 추론이나 도구 추적보다는 감정, 개인 데이터, 사용자 지정 분석 프롬프트처럼 메시지 수준의 질문을 다루는 도구임. 특히 연결된 에이전트의 대화에서는 화자 레이블과 배치의 완전성을 확인해야 함.

특정 페이로드를 조사하거나, 부모·자식 대화를 서로 연결하거나, 자체 분석을 작성해야 할 때 다음 단계로 원시 JSON을 살펴보면 됨. 처음부터 JSON으로 시작할 필요는 없음.

> **Dataverse를 살펴보기 전에 사용 가능 여부부터 확인해야 함.** [대화 기록 액세스 지침](https://learn.microsoft.com/microsoft-copilot-studio/admin-transcript-controls)에서는 Microsoft Copilot 에이전트를 Dataverse 대화 기록 저장 제외 대상으로 명시하고 있음. 최신 지침과 환경의 기록 설정을 확인하고, 사용 가능한 경우 Preview 기록을 이용해야 함. Kit도 수동 내보내기도 저장되지 않은 레코드를 가져올 수는 없음.

## 사용 가능한 대화 기록에서 확인할 사항

[Open the Hood](https://microsoft.github.io/mcscatblog/posts/open-the-hood-copilot-studio-transcripts/)에서는 `IntentRecognition`, `DialogRedirect`, `nodeTraceData` 같은 토픽 및 라우팅 이벤트를 다룸. 여기서 유용한 질문은 에이전트가 무엇을 추론했는지, 어떤 기능을 선택했는지, 어떤 인수를 제공했는지, 무엇이 반환되었는지, 턴이 끝났는지임.

Copilot 하네스의 에이전트는 [지식](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/knowledge-copilot-studio)과 [도구](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/tools-overview)를 선택하고, [Skill](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/skills-overview)을 활성화하며, 결과에 맞춰 대응할 수 있음. 미리 작성된 토픽 경로를 기대하기보다 이 흐름을 따라가야 함.

`name`과 `valueType` 양쪽에서 `ToolCallTrace`와 `ThinkingTrace`를 찾아야 함. 이 값들이 이 글에서 다루는 이벤트 계열을 식별함. `DynamicPlan` 이벤트에는 앞선 글에서 설명한 토픽·계획 분석이 필요함. 메시지만 있거나 여러 유형이 섞인 대화 기록은 더 자세히 살펴봐야 하며, 마커 하나가 없다는 이유만으로 어떤 하네스가 생성한 기록인지 단정할 수는 없음.

## 레코드 찾기

사용자에게 채팅에 `/debug conversationid`를 입력하도록 요청하면 됨. GUID가 반환되며, 특정 대화를 찾는 가장 빠른 방법임([대화 ID를 얻는 방법](https://microsoft.github.io/mcscatblog/posts/conversationid-users/) 참고). 선언적 에이전트에서는 대신 `/debug`만 사용함.

Power Apps의 **Export data** 기능으로 사용 가능한 대화 기록을 내보낼 수 있음. [대화 기록 내보내기 지침](https://learn.microsoft.com/en-us/microsoft-copilot-studio/analytics-transcripts-powerapps#view-and-export-conversation-transcripts-from-the-power-apps-portal)을 따르고, 내보낸 내용은 민감한 대화 데이터로 취급해야 함.

Power Apps에서 대화 기록을 보려면 **Bot Transcript Viewer** 역할이 필요하며, **Environment maker**만으로는 액세스 권한이 부여되지 않음. 행이 보이지 않는 것을 단순한 시간 지연 문제로 간주하기 전에 환경의 [기록 및 다운로드 설정](https://learn.microsoft.com/microsoft-copilot-studio/admin-transcript-controls#configure-transcript-recording-and-download), 보존 기간, 위에서 설명한 하네스 가용성 제한을 확인해야 함.

[`conversationtranscript`](https://learn.microsoft.com/power-apps/developer/data-platform/reference/entities/conversationtranscript)에서 중요한 열은 대화 ID와 에이전트 ID를 연결해 보관하는 `Name`, 활동 JSON을 담는 `Content`, 에이전트 세부 정보와 `BatchId`를 담는 `Metadata`, 그리고 `ConversationStartTime`임. 대화 ID를 사용해 내보낸 데이터에서 일치하는 `Name` 값을 찾으면 됨. 아래 예시는 에이전트 식별자를 `AgentId`로 표기하지만, `Metadata`에서 사용하는 실제 키는 `BotId`임.

Dataverse 기록 대상인 대화의 경우 [문서에 명시된 저장 동작](https://learn.microsoft.com/microsoft-copilot-studio/analytics-transcripts-powerapps#understand-conversation-transcripts)은 30분 동안 활동이 없으면 레코드를 저장하는 것임. Telephony 채널에 게시된 에이전트에서는 *End Conversation* 이벤트 후 3분이 시간 제한임. 이 시간 기준이 기록 설정보다 우선하거나 지원되지 않는 대화를 나타나게 해 주지는 않음.

### 하나의 대화, 여러 행

레코드를 해석하기 전에 전체 대화를 확보했는지 확인해야 함. 같은 `Name`을 공유하는 행이 생기는 이유는 서로 독립적인 다음 두 가지임.

- 30분 동안 활동이 없다가 활동이 재개되면, 동일한 `Name`과 새로운 `ConversationStartTime`을 가진 새 행에 기록됨.
- `Content`의 최대 크기는 1MB임. 한 세션이 이 제한을 넘으면 플랫폼은 `Name`과 `ConversationStartTime`은 같지만 `BatchId`가 다른 여러 행으로 나눔.

파일 작업과 Skill 실행에서는 긴 상태 이벤트 스트림이 생성될 수 있으므로 한 세션이 여러 배치에 걸칠 수 있음.

분석하기 전에 먼저 병합해야 함. `Name`으로 그룹화하고 세션을 `ConversationStartTime` 순으로 정렬한 다음, 각 세션의 배치를 `BatchId` 순으로 정렬하면 됨.

```text
Name = {ConversationId}_{AgentId}
  ├── ConversationStartTime T1
  │   ├── BatchId 0   ← activities part 1
  │   ├── BatchId 1   ← activities part 2
  │   └── BatchId 2   ← activities part 3
  └── ConversationStartTime T2   ← resumed after inactivity
      └── BatchId 0
```

배치 하나만 읽으면 누락된 부분을 작업 실패로 오인할 수 있음.

> **`Name`을 `_`로 분할해서 파싱하면 안 됨.** 대화 ID가 순수한 GUID일 때만 가능한 방법임. Teams와 Direct Line의 대화 ID에는 밑줄이 포함되므로 `19:…@thread.v2_{AgentId}` 같은 값도 정상이며, 단순 분할은 에이전트를 잘못 식별하게 됨. 전체 값으로 일치 여부를 확인하거나, 알려진 `AgentId`를 사용해 오른쪽부터 분리해야 함.

### 연결된 에이전트는 자체 행에 기록함

연결된 에이전트는 부모 대화 ID에 자식 세그먼트가 더해진 `Name` 값을 갖는 별도의 대화 기록 행을 가질 수 있음. 부모에는 인계와 결과가 기록되며, 자식의 전체 활동 이력이 기록되는 것은 아님.

자식 행의 `Name`은 다음과 같이 읽으면 됨.

```text
Name = {ChildConversationIdAsStored}_{AgentId}
```

여기서 설명하는 연결된 에이전트 패턴에서 `ChildConversationIdAsStored`는 `{ParentConversationId}_{ChildConversationId}`로 시작함. 자식 ID는 상관관계가 있는 에이전트 도구 호출 결과의 `conversation_id`로 반환됨. 밑줄로 구분된 부분의 개수가 고정되어 있다고 가정하지 말고, 해당 접두사를 대조한 뒤 나머지 대화 세그먼트도 보존해야 함.

부모 대화 기록에서는 `ConnectedAgentInitializeTraceData`와 `ConnectedAgentCompletedTraceData`를 통해 위임을 확인할 수 있음. 이 마커들은 연결된 에이전트가 호출되었음을 확인해 주지만, 자식의 추론과 도구 호출은 여전히 자식 대화 기록 행에 있음.

이는 초기 문제 분류에 실질적인 영향을 줌. 부모 행만 가져오면 위임된 작업이 공백처럼 보임. 부모가 작업을 넘기고 시간이 흐른 뒤 답변이 돌아오지만, 그 사이를 설명할 내용이 없는 것임. 답변을 만들어 낸 추론과 도구 호출은 아직 가져오지 않은 행에 있음. 연결된 에이전트가 포함된 대화라면 `Name`이 부모 대화 ID로 시작하는 행을 찾은 다음, 위임 이벤트나 에이전트 도구 호출 결과와 대조해 자식 식별자를 검증해야 함.

자식 레코드에서도 화자 귀속을 확인해야 함. 아래 예시처럼 숫자 역할 값만으로는 오해할 수 있음.

### 테스트 창 대화 식별하기

[`ConversationInfo.isDesignMode`](https://learn.microsoft.com/microsoft-copilot-studio/analytics-transcripts-powerapps#common-activity-value-types)를 사용해 테스트 창 대화(`true`)와 테스트 창 외부 트래픽(`false`)을 구분하면 됨. 플래그를 확인하기 전에 배치를 병합하고, 값이 없으면 프로덕션이 아니라 **알 수 없음**으로 유지해야 함. 채널만으로 테스트 여부가 확정되는 것은 아니며, `pva-autonomous`에도 프로덕션 활동이 담길 수 있음.

## 집중해서 볼 핵심 필드

먼저 활동의 외부 구조부터 살펴보면 됨. 다음 필드를 통해 진단 이벤트를 찾고, 순서를 정하고, 주변 메시지와 연결할 수 있음.

| 필드 | 알아둘 내용 |
| --- | --- |
| `type` | 사용자와 에이전트의 턴은 `message`, 그 밖의 진단 정보는 `trace` 또는 `event`임 |
| `name` / `valueType` | 이벤트 마커임. 일부 이벤트는 둘 중 하나만 채우므로 항상 양쪽을 확인해야 함 |
| `value` | 페이로드이며, 거의 모든 진단 세부 정보가 들어 있는 곳임 |
| `timestamp` | epoch 초 또는 ISO 문자열일 수 있음. 더 정밀한 시간을 위해 `timestampMs`가 있으면 우선 사용하고, 없으면 제공된 형식으로 파싱해야 함 |
| `channelId` | 실제 값에는 `pva-studio`, `pva-autonomous`, `pva-published-engine-direct`, `directline`, `msteams` 및 기타 채널별 이름이 포함됨 |
| `replyToId` | 추적 이벤트를 이를 유발한 메시지에 연결함 |
| `from.role` | 이 레코드들에서는 일반적으로 에이전트가 `0`, 사용자가 `1`이지만, 숫자 역할에 의존하기 전에 화자 패턴을 확인해야 함 |

`name`과 `valueType`이 나뉘어 있다는 점은 놓치기 쉬움. `name`에서는 `ToolCallTrace` 계열과 `ThinkingTrace`를, `valueType`에서는 `SessionInfo`와 `ConversationInfo`를 찾아야 함. 한 필드만 검사하면 다른 필드에 기록된 이벤트를 놓치게 됨.

### 누가 말하고 있는지 확인하기

연결된 에이전트의 대화 기록에서는 양쪽 모두 `role: 1`을 사용할 수 있음. 이를 `from.aadObjectId`로 구별하는 패턴도 있음. 사용자 메시지에는 해당 필드가 있지만 에이전트 메시지에는 없는 방식임. 다음은 민감한 정보를 제거한 설명용 예시이며, 식별자와 메시지 텍스트는 자리표시자임.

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

이 예시에서는 숫자 역할이 같아도 식별 정보 필드가 사용자와 에이전트를 구분하는 데 도움이 됨. 그렇다고 `aadObjectId`가 없는 모든 메시지가 에이전트 메시지라는 뜻은 아님. 익명 사용자이거나 식별 정보를 생략하는 채널에서도 해당 필드가 없을 수 있음.

식별 정보 필드에 따른 구분은 역할에 대한 보장된 규약이 아니라 경험적 판단 기준으로 취급해야 함. 먼저 모든 배치를 병합하고, `user`, `bot` 같은 명시적 문자열 역할이 있으면 이를 따르며, 발신자 ID를 이미 알고 있는 대화 맥락과 비교해야 함. 식별 정보가 양쪽 모두 없거나, 양쪽 모두 있거나, 일관되지 않다면 추측하는 대신 발신자 필드를 보존하고 화자를 **알 수 없음**으로 표시해야 함. 화자별로 메시지를 묶기 위해 그 사람의 신원을 확인하거나 공개할 필요는 없음.

## 턴의 구조

일반적인 턴의 형태는 다음과 같음.

```text
User                 Copilot harness                Knowledge / Skill / Tool
 | -- message ------> |
 |                    | ThinkingTrace
 |                    | -- ToolCallTrace:Started ----------> |
 |                    | <--- ToolCallTrace status stream --- |
 |                    | <--- ToolCallTrace:Completed/Failed -|
 |                    | More reasoning if needed
 | <--- message ----- |
 |                    | turn.complete
```

이 도표는 읽기 위한 안내이지 고정된 실행 순서가 아님. 추론은 여러 조각으로 도착할 수 있으며, 호출은 연속해서 발생하거나, 실패 직후 또는 턴의 맨 처음에 실행될 수도 있음. 일부 호출에는 중간 상태 스트림이 포함됨. Skill은 매우 많은 샌드박스 이벤트를 생성할 수 있고, 완료 이벤트는 나중에 분할된 행에 도착할 수도 있음.

## 중요한 이벤트

### `ThinkingTrace`

`ThinkingTrace`는 [활동 추적](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/authoring-activity-trace)에 표시되는 추론 텍스트를 `thinkingText` 필드에 담음.

텍스트가 델타 조각으로 도착한 뒤 그 조각들을 합친 것과 같은 누적 스냅샷이 이어질 수 있음. 같은 턴에서 이후 세그먼트가 추가될 수도 있음. 이 패턴을 올바르게 읽으려면 델타를 버퍼에 모으고, 스냅샷을 알아보아 두 번 덧붙이지 않으며, 다음 도구 호출 전에 미완성 버퍼를 내보내 추론의 순서가 어긋나지 않도록 해야 함.

추론은 시간을 측정하는 작업이 아니라 서술이므로, 해당 추론이 앞서 이끈 단계 옆에 인라인 텍스트로 놓는 것이 읽기 좋음. 또한 모든 내부 모델 연산을 빠짐없이 기록한 것도 아님. 제품이 디버깅을 위해 노출하는 추적이며, 세부 수준은 달라질 수 있음.

### `ToolCallTrace` 계열

서로 다른 네 가지 이벤트가 이 접두사를 공유하며, 그 차이가 중요함.

일반 `ToolCallTrace`는 `Running Bash...`, `Reading a file...`, `Loading skill...`, `Calling KnowledgeSearch` 같은 점진적 `status` 문자열을 담음. 파일 작업이 많은 턴에서는 이런 이벤트가 기록의 대부분을 차지할 수 있음. 진행 상황을 이해할 때는 이를 사용하고, 호출을 재구성할 때는 수명 주기 마커를 사용하면 됨.

`ToolCallTrace:Started`는 대화 기록에서 가장 가치 있는 이벤트임. 하네스가 무엇을 선택하고 무엇을 준비했는지 기록함.

| 필드 | 의미 |
| --- | --- |
| `toolCallId` | 시작, 완료, 실패가 공유하는 상관관계 ID |
| `toolName` | 내부 도구 식별자 |
| `toolDisplayName` | 활동 추적에 표시되는 사람이 읽을 수 있는 이름 |
| `toolKind` | 기능 범주: `search`, `tool`, `agent` |
| `filledParameters` | 에이전트가 제공한 입력 |
| `unfilledParameters` | 아직 누락된 입력 |
| `hiddenFilledParameters` | 사용자 입력으로 표시되지 않는 런타임 제공 값 |

Skill은 별도로 처리해야 함. `toolName: "skill"`로 로드된 Skill을 식별하고, 이름은 `toolDisplayName`을 사용해야 함. `toolKind`가 반드시 있다고 가정하거나 모든 Skill을 일반 이름인 `skill` 아래로 묶으면 안 됨.

`ToolCallTrace:Completed`는 동일한 `toolCallId`, `durationMs`, 텍스트 또는 JSON일 수 있는 `result`와 함께 호출의 성공적인 종료를 나타냄. 해당 단계의 관찰 결과가 담기는 곳은 `result`임.

`ToolCallTrace:Failed`는 커넥터 인증 문제, 잘못된 매개변수, 시간 초과, MCP 또는 샌드박스 오류를 찾을 때 가장 먼저 살펴볼 곳임. `status`와 `errorMessage`를 모두 확인해야 함. 다음 설명용 예시처럼 `status` 문자열에 진단 정보가 직접 포함될 수도 있음.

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

여기서는 별도 오류 필드를 열지 않고도 HTTP 상태와 커넥터 메시지를 볼 수 있음. 다른 실패에서는 유용한 세부 정보가 `errorMessage`에 들어 있을 수 있음.

### `turn.complete`와 `turn.awaitConsent`

`turn.complete`는 해당 턴에서 하네스 작업이 끝났음을 나타냄. 페이로드가 비어 있으므로 마커 자체가 신호의 전부임. 에이전트 응답 뒤에 올 수 있지만 모든 턴에 존재하지는 않음. 턴이 닫혔다는 명시적 확인으로 취급하되 필수 경계로 간주해서는 안 되며, 없다는 이유로 실패라고 읽으면 안 됨.

`turn.awaitConsent`는 도구에 사용자 권한 승인이 필요할 때 나타남. 예를 들어 동의 카드를 표시하는 커넥터 작업이 이에 해당함. 페이로드에는 `requestId`, `toolName`, 승인을 기다리는 `connectors`가 담김. 이 이벤트에서 멈춰 있는 턴은 에이전트가 아니라 사용자를 기다리는 것이므로, 존재하지 않는 성능 문제를 찾기 전에 알아 두면 유용함.

### `SessionInfo`

여러 세션의 문제를 분류할 때는 `SessionInfo`부터 살펴보면 유용함. `startTimeUtc`, `endTimeUtc`, `turnCount`, `type`, `outcome`, `outcomeReason`에서 시작하면 됨. 추가 필드로 `impliedSuccess`, `csatScore`, `lastUserIntentId`가 있을 수 있지만 모든 레코드에 있다고 가정하면 안 됨.

[`SessionInfo` 참조](https://learn.microsoft.com/microsoft-copilot-studio/analytics-transcripts-powerapps#common-activity-value-types)에 설명된 대로 **세션 유형**과 **세션 결과**는 서로 다른 열에 보관해야 함. 유형에는 `Engaged`, `Unengaged`가 포함됨. 결과의 표기는 대화 기록 계열에 따라 달라지므로, 모든 계열이 같은 값 집합을 사용한다고 가정하지 말고 `Resolved`, `Abandoned`, `HandOff`, 리터럴 문자열 `None` 같은 값을 서로 구분해야 함.

원래 값을 보존해야 함. 대소문자를 구분하지 않는 비교로 대문자·소문자 차이는 처리할 수 있지만, 이름이 다른 결과를 합쳐서는 안 됨. `HandOff`와 `Escalated`를 구분하고, 리터럴 `None`과 누락된 값도 구분해야 함. 낯선 값은 의미를 추측하지 말고 그대로 보존하며, `None`을 대화가 성공했다는 증거로 취급하면 안 됨.

함께 제공되는 `outcomeReason`은 세션이 끝난 이유를 설명하며, 대개 결과 값만 보는 것보다 유용함. 예시 값에는 `NoError`, `UserExit`, `Resolved`, `UserError`, `SystemError`, `AgentTransferConfiguredByAuthor`, `AgentTransferRequestedByUser`, `AgentTransferFromQuestionMaxAttempts`가 있음.

## 간추린 턴 예시

다음 설명용 턴에서는 상태 스트림을 생략했으며, 메시지와 식별자는 가상의 값임.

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

이를 대본이 아니라 반복 루프로 읽어야 함. 추론이 호출을 준비하고, 호출이 관찰 결과를 반환하며, 그 관찰 결과가 답변을 만들어 내거나 다음 추론으로 이어짐.

## 무엇을 신뢰할 것인가

몇 가지 습관을 들이면 잘못 해석하는 일을 피할 수 있음.

무엇이든 세기 전에 분할된 행을 병합해야 함. 누락된 것처럼 보이는 완료 이벤트가 다음 행에 들어 있을 수 있기 때문임. 매번 검색할 때 `name`과 `valueType`을 모두 대조해야 함. 도구 호출은 인접 여부가 아니라 `toolCallId`로 연결해야 함. 대량으로 문제를 분류할 때는 `SessionInfo`를 먼저 읽고, 실패와 정상적인 인계를 구분하는 데 `outcomeReason`을 활용하면 됨.

도표를 보고 순서를 추론할 때는 주의해야 함. 앞에 추론이 없는 호출이라고 해서 에이전트가 단계를 건너뛰었다는 증거는 아님. 가져온 레코드에 시작 이벤트 없이 완료 이벤트만 있을 수도 있으므로, 버리지 말고 보존해야 함.

또한 수명 주기 마커가 없다는 것은 약한 증거로 취급해야 함. 완료는 이를 유발한 이벤트 뒤에 오고, `turn.complete`는 선택적이며, 추론은 제품이 노출하기로 한 곳에만 나타남. 기록된 완료는 플랫폼이 무엇을 보고했는지 보여 주는 유용한 증거이지, 사용자의 목표가 달성되었다는 증거는 아님. 누락되거나 마스킹된 내용에도 맥락이 필요함.

## 마무리

대화를 확인할 수 있다면 Preview 기록이나 Agent Debugger에서 시작하면 됨. Copilot 하네스 대화 기록을 더 깊이 살펴봐야 한다면 먼저 모든 레코드를 확보하고, 누가 말하고 있는지 확인한 뒤, 도구 호출 ID를 따라 인수와 결과를 추적해야 함. 대개 수천 줄의 상태 정보를 처음부터 끝까지 읽는 것보다 유용함.

공백을 실패라고 부르기 전에 다른 배치, 자식 대화, 대기 중인 동의 요청이 있는지 확인해야 함. 채팅에서 똑같아 보이더라도 해결해야 할 문제는 서로 다름.
