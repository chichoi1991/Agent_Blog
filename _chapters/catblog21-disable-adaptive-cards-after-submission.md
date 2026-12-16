---
layout: "chapter"
title: "Copilot Studio 에이전트에서 제출 후 Adaptive Card 비활성화하기"
short_title: "제출한 Adaptive Card 비활성화"
description: "WebChat을 사용하는 사용자 지정 웹 포털과 Universal Actions를 사용하는 Microsoft Teams에서 제출 후 Adaptive Card를 비활성화하거나 교체하는 두 가지 검증된 패턴을 소개합니다."
date: 2026-11-11
order: 21
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/disable-adaptive-cards-after-submission/"
source_author: "mmonisha"
source_published: "2026-11-11"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/disable-adaptive-cards-after-submission/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/) (Microsoft Copilot Studio CAT)의 mmonisha 원문 [Disabling Adaptive Cards After Submission in Copilot Studio Agents](https://microsoft.github.io/mcscatblog/posts/disable-adaptive-cards-after-submission/)(2026-11-11)을 한글로 옮긴 것입니다. 원문 표현이 우선합니다.
</div>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/disable-adaptive-cards-after-submission/header.png' | relative_url }}" alt="제출을 클릭했습니다. 카드가 내용을 받았지만 알려주는 것을 잊었습니다." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
</figure>

Adaptive Card 양식이 있는 에이전트를 출시했습니다. 사용자가 양식을 채우고 제출을 클릭하자 방금 입력한 데이터가 사라집니다. 카드는 여전히 입력할 수 있는 것처럼 보이므로 사용자는 제출이 실패했다고 생각하고 다시 입력한 뒤 제출을 한 번 더 누릅니다. 그 결과 돌아오는 것은 오류입니다.

실제로 잘못된 것은 없습니다. 에이전트는 데이터를 정상적으로 수신하고 처리했습니다. 카드가 사용자에게 그 사실을 알려주지 않았을 뿐인데, 에이전트를 수천 명의 직원에게 배포하고 나면 이 작은 빈틈이 실제 지원 문제로 이어집니다.

다행히 해결할 수 있습니다. 다만 적절한 해결책은 에이전트가 어디에서 실행되는지에 전적으로 달려 있습니다. 사용자 지정 웹 포털과 Microsoft Teams에서는 플랫폼이 제공하는 수단이 다르므로, 이 글에서는 두 가지를 모두 살펴봅니다.

## 이런 현상이 발생하는 이유

Adaptive Card에는 기본적으로 "제출 후 비활성화" 동작이 내장되어 있지 않습니다. 사용자가 카드를 제출하면 다음과 같은 일이 일어납니다.

1. 입력 필드가 지워집니다(데이터가 화면에서 사라짐).
2. 카드는 여전히 상호 작용할 수 있는 상태로 남습니다.
3. 대화가 이미 다음 단계로 진행되었으므로 두 번째 제출 시 오류가 발생합니다.

이는 플랫폼의 동작이지 에이전트 로직의 버그가 아닙니다. 에이전트는 데이터를 정상적으로 수신하고 처리했습니다. 하지만 사용자는 그 사실을 알지 못합니다.

## 두 가지 패턴, 두 가지 채널

해결 방법은 에이전트가 제공되는 위치에 따라 다릅니다.

| 채널 | 패턴 | 동작 방식 |
|---|---|---|
| 웹 포털(WebChat) | 첨부 파일 미들웨어 | 클라이언트 측에서 카드 비활성화 |
| Microsoft Teams | Universal Actions | 서버 측에서 카드 교체 |
| Microsoft 365 Copilot | 지원되는 우회 방법 없음 | `Action.Execute`가 적용되지 않음 |

두 가지 우회 방법을 살펴본 후, 어느 쪽도 적용되지 않는 Microsoft 365 Copilot에서 에이전트가 실행될 때 어떻게 해야 하는지 알아보겠습니다.

## 패턴 1: 사용자 지정 웹 포털(BotFramework-WebChat)

> 이 패턴은 BotFramework-WebChat SDK를 사용해 직접 제어하는 사용자 지정 웹 포털이나 셀프서비스 페이지에 임베드한 에이전트에서 작동합니다.
>
> Microsoft 365 [Employee Self-Service(ESS) 에이전트](https://learn.microsoft.com/microsoft-365/copilot/employee-self-service/overview)에는 적용되지 **않습니다**. 이름은 비슷하지만 ESS는 사용자가 클라이언트를 호스팅하지 않는 Microsoft 365 Copilot 채널에서 실행되므로 이 미들웨어를 연결할 곳이 없습니다. 이 채널에 관한 섹션은 글 후반부에 있습니다.

아이디어는 간단합니다. WebChat의 **[첨부 파일 미들웨어](https://microsoft.github.io/mcscatblog/posts/webchat-middlewares/)**를 사용해 카드가 가장 최근의 봇 메시지에 속하는지 확인합니다. 그렇지 않다면(즉, 사용자가 이미 다음 단계로 넘어갔다면) 카드를 비활성화된 상태로 렌더링합니다.

### 핵심 로직

미들웨어는 Adaptive Card 렌더링을 가로채 활동을 스토어의 최신 메시지와 비교합니다.

```javascript
const attachmentMiddleware =
  () =>
  next =>
  ({ activity, attachment, ...others }) => {
    const { activities } = store.getState();
    const messageActivities = activities.filter(
      activity => activity.type === 'message'
    );
    const recentBotMessage = messageActivities.pop() === activity;

    switch (attachment.contentType) {
      case 'application/vnd.microsoft.card.adaptive':
        return (
          <AdaptiveCardContent
            actionPerformedClassName="card__action--performed"
            content={attachment.content}
            disabled={!recentBotMessage}
          />
        );

      default:
        return next({ activity, attachment, ...others });
    }
  };
```

핵심은 `disabled={!recentBotMessage}` 줄입니다. 봇이 새 메시지를 보내면 이전 카드가 비활성화됩니다. 입력 필드는 읽기 전용이 되고 버튼은 작동하지 않습니다.

### CSS를 사용한 시각적 피드백

버튼을 이미 사용했다는 것을 명확히 보여주려면 수행된 작업에 스타일을 적용하는 CSS 클래스를 추가합니다.

```css
#webchat .card__action--performed {
  background-color: #0063b1 !important;
  border-color: #0063b1 !important;
  color: White !important;
}
```

이렇게 하면 제출한 버튼이 진한 파란색으로 표시되어 "완료"되었다는 명확한 시각적 신호를 사용자에게 제공합니다.

### 적용하기

WebChat을 렌더링할 때 미들웨어를 전달합니다.

```javascript
<ReactWebChat
  attachmentMiddleware={attachmentMiddleware}
  directLine={directLine}
  store={store}
/>
```

> 이 방법은 **클라이언트 측** 솔루션입니다. UI에서 재제출을 방지하지만 서버 측에서 이를 강제하지는 않습니다. 대부분의 셀프서비스 포털 시나리오에서는 이것으로 충분합니다.

전체 작동 샘플은 [BotFramework-WebChat 리포지토리](https://github.com/microsoft/BotFramework-WebChat/tree/main/samples/05.custom-components/l.disable-adaptive-cards)에서 확인할 수 있습니다.

## 패턴 2: Microsoft Teams(Universal Actions)

이제 흥미로운 부분입니다. Teams에서는 클라이언트를 직접 제어하지 않으므로 WebChat 미들웨어를 적용할 수 없습니다. Teams용 에이전트를 더 폭넓게 설계하고 있다면 [Teams 에이전트 패턴 글](https://microsoft.github.io/mcscatblog/posts/copilot-studio-teams-agent-patterns/)에서 더 넓은 관점의 설계 고려 사항을 살펴볼 수 있습니다. 이 문제에는 에이전트가 카드 작업에 응답하고 그 자리에 새 카드를 반환할 수 있게 해주는 모델인 [**Universal Actions**](https://learn.microsoft.com/en-us/adaptive-cards/authoring-cards/universal-action-model)를 사용합니다.

### Universal Actions의 작동 방식

<details>
<summary>원본 Mermaid 다이어그램 코드</summary>

<pre><code>sequenceDiagram
    participant User
    participant Teams
    participant Agent as Copilot Studio Agent

    User-&gt;&gt;Teams: Fills out card, clicks Submit
    Teams-&gt;&gt;Agent: Sends invoke activity with verb
    Agent-&gt;&gt;Agent: Processes data, branches on verb
    Agent-&gt;&gt;Teams: Returns replacement card (HTTP 200)
    Teams-&gt;&gt;User: Original card replaced with confirmation
</code></pre>

</details>

```text
사용자 -> Teams: 카드를 작성하고 제출 클릭
Teams -> Copilot Studio 에이전트: verb가 포함된 invoke 활동 전송
Copilot Studio 에이전트 -> Copilot Studio 에이전트: 데이터 처리 및 verb에 따라 분기
Copilot Studio 에이전트 -> Teams: 교체 카드 반환(HTTP 200)
Teams -> 사용자: 원래 카드를 확인 카드로 교체
```

카드는 `Action.Submit` 대신 고유한 **verb**가 포함된 `Action.Execute`를 사용합니다. 사용자가 버튼을 클릭하면 Teams가 Copilot Studio에 invoke 활동을 보냅니다. 토픽이 이를 받아 데이터를 처리하고 새 카드를 반환합니다. Teams는 원래 카드를 새 카드로 바꿉니다.

사용자는 양식이 확인 메시지로 바뀌는 것을 보게 됩니다. 모호함도, 재제출도 없습니다.

### 1단계: `Action.Execute`를 사용해 카드 디자인

어떤 Adaptive Card에서든 시작할 수 있습니다. JSON을 직접 작성하고 싶지 않다면 [Copilot이 카드를 생성하도록 한 뒤](https://microsoft.github.io/mcscatblog/posts/adaptive-card-generation/) 작업을 수정해도 됩니다. 핵심 변경 사항은 작업 버튼에 있습니다. `Action.Submit`을 `Action.Execute`로 바꾸고 `verb`를 추가합니다.

<details>
<summary><code>Action.Execute</code>를 사용하는 Adaptive Card 작업 버튼</summary>

<pre><code class="language-json">{
  "type": "ActionSet",
  "actions": [
    {
      "type": "Action.Execute",
      "title": "Submit",
      "verb": "feedbackSubmitForm",
      "data": { "actionType": "submitted" },
      "fallback": "Action.Submit",
      "style": "positive"
    },
    {
      "type": "Action.Execute",
      "title": "Skip",
      "verb": "feedbackSkipForm",
      "data": { "actionType": "skipped" },
      "associatedInputs": "none",
      "fallback": "Action.Submit"
    }
  ]
}
</code></pre>

</details>

> Universal Actions를 지원하지 않는 클라이언트에서도 카드가 적절하게 대체 동작하도록 `"fallback": "Action.Submit"`을 사용하세요.

### 2단계: "메시지 보내기" 노드로 전송

Copilot Studio에서 Adaptive Card JSON과 함께 [**메시지 보내기**](https://learn.microsoft.com/microsoft-copilot-studio/authoring-send-message) 노드를 사용합니다. [**Adaptive Card로 질문**](https://learn.microsoft.com/microsoft-copilot-studio/authoring-ask-with-adaptive-card) 노드는 사용하지 마세요. 이 노드는 내부적으로 `Action.Submit`을 사용하므로 invoke/새로 고침 흐름을 트리거하지 않습니다.

### 3단계: 수신 토픽 만들기

invoke 활동에 의해 트리거되는 토픽을 만듭니다. 다음 스키마로 들어오는 페이로드를 구문 분석하여 verb를 추출합니다.

```yaml
kind: Record
properties:
  action:
    type:
      kind: Record
      properties:
        data:
          type:
            kind: Record
            properties:
              userResponse: String
        id: String
        title: String
        type: String
        verb: String
  trigger: String
```

그런 다음 `resultData.action.verb`에 따라 분기합니다.
- `feedbackSubmitForm` → 입력을 처리하고 감사 카드를 반환합니다.
- `feedbackSkipForm` → 건너뛰기 확인을 반환합니다.

### 4단계: 교체 카드 반환

응답은 Universal Action 응답 형식을 따라야 합니다.

<details>
<summary>교체 카드를 포함한 Universal Action 응답</summary>

<pre><code class="language-json">{
  "statusCode": 200,
  "type": "application/vnd.microsoft.card.adaptive",
  "value": {
    "type": "AdaptiveCard",
    "$schema": "https://adaptivecards.io/schemas/adaptive-card.json",
    "version": "1.5",
    "body": [
      {
        "type": "TextBlock",
        "text": "Thank you for your feedback!",
        "weight": "Bolder",
        "size": "Medium",
        "wrap": true
      },
      {
        "type": "TextBlock",
        "text": "Your response has been recorded.",
        "wrap": true,
        "isSubtle": true
      }
    ]
  }
}
</code></pre>

</details>

원래 카드가 교체됩니다. 버튼도 입력 필드도 없이 깔끔한 확인 메시지만 남습니다.

> Copilot Studio 테스트 캔버스가 아닌 Teams에서 직접 테스트하세요. 테스트 패널에서는 invoke/새로 고침 흐름이 작동하지 않을 수 있습니다.

이 패턴의 완전하고 가져올 수 있는 버전([Nghiem Doan](https://github.com/nghiemdoan-msft)이 제작)은 [CopilotStudioSamples 리포지토리](https://github.com/microsoft/CopilotStudioSamples/tree/main/authoring/solutions/adaptive-card-refresh)에서 바로 가져올 수 있는 솔루션으로 제공됩니다.

## Microsoft 365 Copilot 채널은 어떨까요?

위의 두 패턴은 클라이언트를 직접 제어하거나(WebChat) Teams를 사용한다고(Universal Actions) 가정합니다. **Microsoft 365 Copilot** 채널에서는 어느 가정도 성립하지 않습니다. Microsoft 자체 [Employee Self-Service(ESS) 에이전트](https://learn.microsoft.com/microsoft-365/copilot/employee-self-service/overview)를 포함해 이 채널에서 제공되는 에이전트가 점점 늘고 있어 이 차이는 과거보다 더 중요합니다.

2026년 7월 기준 상황은 다음과 같습니다.

- **WebChat 미들웨어를 적용할 수 없습니다.** 클라이언트를 직접 호스팅하지 않으므로 첨부 파일 미들웨어를 연결할 곳이 없습니다.
- **Universal Actions가 실행되지 않습니다.** Adaptive Card의 `Action.Execute`는 [Microsoft 365 Copilot 채널에서 지원되지 않는 노드 유형](https://learn.microsoft.com/microsoft-copilot-studio/publication-add-bot-to-microsoft-teams#known-limitations)에 해당하므로, 카드를 교체하는 invoke/새로 고침 흐름이 실행되지 않습니다.

현재 Microsoft 365 Copilot에서는 제출 후 카드를 비활성화하거나 교체하는 지원되는 방법이 없습니다. 현실적인 방법은 이를 고려해 설계하는 것입니다. 가능한 경우 카드는 정보 제공용으로 유지하고, 제출 위주의 카드 대신 질문 노드나 대화 턴을 통해 입력을 수집하며, 클릭해도 아무 일도 일어나지 않는 것처럼 보이더라도 "접수됨"으로 읽히도록 카드 텍스트를 작성하세요.

> ESS는 여기서 특히 혼동하기 쉽습니다. 사용자 지정 포털 시나리오와 공통점이 있어 WebChat 해결책도 적용될 것처럼 보이지만, ESS는 클라이언트 측 연결 지점에 접근할 수 없고 Teams 카드 교체도 적용되지 않는 Microsoft 365 Copilot 채널에서 실행됩니다. 겉보기에는 같은 문제지만 규칙은 다릅니다.

## 핵심 요약

- Adaptive Card는 제출 후 기본적으로 비활성화되지 않습니다. 직접 구현해야 합니다.
- **사용자 지정 웹 포털**에서는 WebChat 첨부 파일 미들웨어를 사용해 클라이언트 측에서 카드를 비활성화하세요. 깔끔하고 시각적이며 간단합니다.
- **Microsoft Teams**에서는 `Action.Execute`와 verb를 사용하는 Universal Actions를 사용하세요. Copilot Studio 토픽이 invoke를 수신하고 데이터를 처리한 뒤 교체 카드를 반환합니다.
- 두 패턴은 서로 다른 방식으로 같은 UX 문제를 해결합니다. 어떤 것을 사용할지는 채널에 달려 있으므로 에이전트가 실행되는 위치에 따라 선택하세요.
- ESS 에이전트가 실행되는 **Microsoft 365 Copilot** 채널에서는 현재 어느 패턴도 적용되지 않습니다. `Action.Execute` 카드가 지원되지 않으므로 제출 후 상황을 고려해 설계하세요.
- 하위 호환성을 위해 Universal Action 카드에는 항상 `"fallback": "Action.Submit"`을 포함하세요.

## 완성도 높은 에이전트는 작은 순간들의 연속입니다

Adaptive Card는 에이전트 안에서 실제 입력을 수집하는 가장 좋은 방법 중 하나입니다. 하지만 피드백 없는 입력은 상대방이 결과를 추측하게 할 뿐입니다. 고장 난 것처럼 느껴지는 에이전트와 완성된 것처럼 느껴지는 에이전트의 차이는 종종 단 한순간에 달려 있습니다. 바로 사용자가 제출을 클릭하는 순간 무엇을 보느냐입니다. WebChat의 클라이언트 측이든 Teams의 서버 측이든 그 순간을 매끄럽게 마무리하면, 누군가 버그를 신고하기도 훨씬 전부터 에이전트에 대한 신뢰를 갉아먹는 작고 조용한 불만 하나를 없앨 수 있습니다.

그러니 다음 카드를 출시하기 전에 직접 제출 버튼을 클릭하고 어떤 일이 일어나는지 살펴보세요. 답이 "아무것도 일어나지 않는다"라면 이제 어떻게 해결해야 하는지 정확히 알 수 있습니다.

여러분의 에이전트에서는 제출 후 순간을 어떻게 처리하고 있나요? 댓글로 들려주시면 좋겠습니다.
