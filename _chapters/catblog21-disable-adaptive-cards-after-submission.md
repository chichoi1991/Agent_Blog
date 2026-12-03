---
layout: "chapter"
date: 2026-11-11
title: "Copilot Studio 에이전트에서 제출 후 Adaptive Card 비활성화하기"
short_title: "제출 후 Adaptive Card 비활성화"
description: "WebChat을 사용하는 사용자 지정 웹 포털과 Universal Actions를 사용하는 Microsoft Teams에서 제출 후 Adaptive Card를 비활성화하거나 교체하는 두 가지 검증된 패턴을 설명함."
order: 21
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/disable-adaptive-cards-after-submission/"
source_author: "mmonisha"
source_published: "2026-11-11"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/disable-adaptive-cards-after-submission/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/)(Microsoft Copilot Studio CAT)의 mmonisha(@mmonisha) 원문 [Disabling Adaptive Cards After Submission in Copilot Studio Agents](https://microsoft.github.io/mcscatblog/posts/disable-adaptive-cards-after-submission/)(2026-11-11)을 한글로 옮긴 것입니다. 원문 표현이 우선합니다.
</div>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/disable-adaptive-cards-after-submission/header.png' | relative_url }}" alt="Submit을 클릭하면 카드는 내용을 받았지만, 받았다는 사실을 알려 주는 것을 잊어버림" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
</figure>

Adaptive Card 양식을 포함한 에이전트를 출시했다고 가정해 봄. 사용자가 양식을 채우고 Submit을 클릭하자 방금 입력한 데이터가 사라짐. 카드는 여전히 멀쩡하게 입력할 수 있는 모습이므로, 사용자는 제출이 실패했다고 생각해 다시 채우고 Submit을 한 번 더 누름. 그렇게 애쓴 대가로 오류를 받게 됨.

실제로 잘못된 것은 없음. 에이전트는 데이터를 정상적으로 받아 처리했음. 다만 카드가 그 사실을 사용자에게 알려 주지 않았을 뿐이며, 수천 명의 직원에게 에이전트를 배포하고 나면 이 작은 틈이 실제 지원 문제로 커짐.

다행히 해결할 수 있음. 다만 올바른 해결책은 에이전트가 어디에서 실행되는지에 전적으로 달려 있음. 사용자 지정 웹 포털과 Microsoft Teams에서 플랫폼이 제공하는 제어 수단이 다르므로, 이 글에서는 두 경우를 모두 살펴봄.

## 이런 일이 발생하는 이유

Adaptive Card에는 기본적으로 “제출 후 비활성화” 동작이 내장되어 있지 않음. 사용자가 카드를 제출하면 다음과 같이 동작함.

1. 입력 필드가 초기화됨(화면에서 데이터가 사라짐)
2. 카드는 계속 조작할 수 있는 상태로 남음
3. 대화가 이미 다음 단계로 넘어갔기 때문에 두 번째 제출 시 오류가 발생함

이는 플랫폼의 동작이며 에이전트 로직의 버그가 아님. 에이전트는 데이터를 정상적으로 받아 처리했음. 하지만 사용자는 그 사실을 알지 못함.

## 두 가지 패턴, 두 가지 채널

해결 방법은 에이전트가 제공되는 위치에 따라 달라짐.

| 채널 | 패턴 | 메커니즘 |
|---|---|---|
| 웹 포털(WebChat) | Attachment middleware | 클라이언트 측에서 카드 비활성화 |
| Microsoft Teams | Universal Actions | 서버 측에서 카드 교체 |
| Microsoft 365 Copilot | 지원되는 우회 방법 없음 | `Action.Execute`가 적용되지 않음 |

먼저 두 가지 우회 방법을 살펴본 뒤, 둘 다 적용할 수 없는 Microsoft 365 Copilot에서 에이전트를 제공할 때 어떻게 해야 할지 설명함.

## 패턴 1: 사용자 지정 웹 포털(BotFramework-WebChat)

> 이 패턴은 BotFramework-WebChat SDK로 자체 사용자 지정 웹 포털이나 셀프서비스 페이지에 임베드한 에이전트처럼, 클라이언트를 직접 제어할 수 있는 경우에 적용됨.
>
> Microsoft 365 [Employee Self-Service(ESS) 에이전트](https://learn.microsoft.com/microsoft-365/copilot/employee-self-service/overview)에는 적용되지 **않음**. 이름은 비슷하지만 ESS는 Microsoft 365 Copilot 채널에서 실행되며 클라이언트를 직접 호스팅하지 않으므로, 이 미들웨어를 연결할 곳이 없음. 글 뒷부분에서 해당 채널을 별도로 다룸.

아이디어는 간단함. WebChat의 **[attachment middleware](https://microsoft.github.io/mcscatblog/posts/webchat-middlewares/)**를 사용해 카드가 가장 최근 봇 메시지에 속하는지 확인함. 그렇지 않다면, 즉 사용자가 이미 그 단계를 지나갔다면 카드를 비활성 상태로 렌더링함.

### 핵심 로직

미들웨어는 Adaptive Card 렌더링을 가로채고 해당 activity를 store의 최신 메시지와 비교함.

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

핵심은 `disabled={!recentBotMessage}` 줄임. 봇이 새 메시지를 보내면 이전 카드가 비활성화됨. 입력은 읽기 전용이 되고 버튼은 작동하지 않음.

### CSS로 시각적 피드백 제공하기

버튼을 이미 사용했다는 사실이 명확히 드러나도록, 수행된 작업의 스타일을 지정하는 CSS 클래스를 추가함.

```css
#webchat .card__action--performed {
  background-color: #0063b1 !important;
  border-color: #0063b1 !important;
  color: White !important;
}
```

제출한 버튼이 파란색으로 채워진 “완료” 상태로 표시되어 사용자에게 명확한 시각적 신호를 줌.

### 연결하기

WebChat을 렌더링할 때 미들웨어를 전달함.

```javascript
<ReactWebChat
  attachmentMiddleware={attachmentMiddleware}
  directLine={directLine}
  store={store}
/>
```

> 이는 **클라이언트 측** 해결책임. UI에서 재제출을 막지만 서버 측에서 강제하지는 않음. 대부분의 셀프서비스 포털 시나리오에는 이 정도로 충분함.

전체 동작 샘플은 [BotFramework-WebChat 저장소](https://github.com/microsoft/BotFramework-WebChat/tree/main/samples/05.custom-components/l.disable-adaptive-cards)에서 확인할 수 있음.

## 패턴 2: Microsoft Teams(Universal Actions)

여기서부터 흥미로워짐. Teams에서는 클라이언트를 제어할 수 없으므로 WebChat 미들웨어를 적용할 수 없음. Teams용 에이전트를 더 폭넓게 설계하고 있다면 [Teams 에이전트 패턴 글](https://microsoft.github.io/mcscatblog/posts/copilot-studio-teams-agent-patterns/)에서 전반적인 설계 고려 사항을 확인할 수 있음. 이번 문제에는 [**Universal Actions**](https://learn.microsoft.com/en-us/adaptive-cards/authoring-cards/universal-action-model)를 사용함. 에이전트가 카드 작업에 응답하고 그 자리에 새 카드를 반환할 수 있게 하는 모델임.

### Universal Actions의 동작 방식

```text
사용자 -> Teams: 카드를 채우고 Submit 클릭
Teams -> Copilot Studio 에이전트: verb가 포함된 invoke activity 전송
Copilot Studio 에이전트 -> Copilot Studio 에이전트: 데이터 처리, verb에 따라 분기
Copilot Studio 에이전트 -> Teams: 교체 카드 반환(HTTP 200)
Teams -> 사용자: 원래 카드를 확인 카드로 교체
```

카드에서는 `Action.Submit` 대신 고유한 **verb**가 있는 `Action.Execute`를 사용함. 사용자가 버튼을 클릭하면 Teams가 Copilot Studio로 invoke activity를 보냄. 토픽이 이를 받아 데이터를 처리하고 새 카드를 반환하면, Teams가 원래 카드를 새 카드로 바꿈.

사용자는 양식이 확인 메시지로 바뀐 것을 보게 됨. 모호함도, 재제출도 없음.

### 1단계: `Action.Execute`를 사용하는 카드 설계하기

어떤 Adaptive Card에서 시작해도 됨. JSON을 직접 작성하고 싶지 않다면 [Copilot으로 카드를 생성](https://microsoft.github.io/mcscatblog/posts/adaptive-card-generation/)한 뒤 작업을 수정해도 됨. 핵심 변경 사항은 작업 버튼에 있음. `Action.Submit`을 `Action.Execute`로 바꾸고 `verb`를 추가함.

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

> Universal Actions를 지원하지 않는 클라이언트에서도 카드가 무리 없이 대체 동작하도록 `"fallback": "Action.Submit"`을 사용함.

### 2단계: “Send a message” 노드로 보내기

Copilot Studio에서 Adaptive Card JSON과 함께 [**Send a message**](https://learn.microsoft.com/microsoft-copilot-studio/authoring-send-message) 노드를 사용함. [**Ask with Adaptive Card**](https://learn.microsoft.com/microsoft-copilot-studio/authoring-ask-with-adaptive-card) 노드는 사용하지 않음. 이 노드는 내부적으로 `Action.Submit`을 사용하므로 invoke/refresh 흐름을 트리거하지 않음.

### 3단계: 수신용 토픽 만들기

invoke activity로 트리거되는 토픽을 만듦. 다음 스키마로 들어오는 페이로드를 파싱해 verb를 추출함.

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

그런 다음 `resultData.action.verb`에 따라 분기함.
- `feedbackSubmitForm` → 입력을 처리하고 감사 카드를 반환함
- `feedbackSkipForm` → 건너뛰었다는 확인 카드를 반환함

### 4단계: 교체 카드 반환하기

응답은 Universal Action 응답 형식을 따라야 함.

<details>
<summary>교체 카드가 포함된 Universal Action 응답</summary>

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

원래 카드가 교체됨. 버튼도 입력란도 없이 깔끔한 확인 메시지만 남음.

> Copilot Studio 테스트 캔버스가 아니라 Teams에서 직접 테스트해야 함. 테스트 패널에서는 invoke/refresh 흐름이 동작하지 않을 수 있음.

이 패턴의 완전한 가져오기용 버전([Nghiem Doan](https://github.com/nghiemdoan-msft) 제작)은 [CopilotStudioSamples 저장소](https://github.com/microsoft/CopilotStudioSamples/tree/main/authoring/solutions/adaptive-card-refresh)에서 바로 가져올 수 있는 솔루션으로 제공됨.

## Microsoft 365 Copilot 채널은 어떨까?

위 두 패턴은 클라이언트를 직접 제어하거나(WebChat), Teams를 사용한다는(Universal Actions) 전제를 둠. **Microsoft 365 Copilot** 채널에서는 어느 전제도 성립하지 않음. Microsoft의 자체 [Employee Self-Service(ESS) 에이전트](https://learn.microsoft.com/microsoft-365/copilot/employee-self-service/overview)를 비롯해 이곳에서 제공되는 에이전트가 늘고 있으므로 이 차이는 과거보다 더 중요해짐.

2026년 7월 기준 상황은 다음과 같음.

- **WebChat 미들웨어를 적용할 수 없음.** 클라이언트를 직접 호스팅하지 않으므로 attachment middleware를 연결할 곳이 없음.
- **Universal Actions가 실행되지 않음.** Adaptive Card의 `Action.Execute`는 [Microsoft 365 Copilot 채널에서 지원하지 않는 노드 유형](https://learn.microsoft.com/microsoft-copilot-studio/publication-add-bot-to-microsoft-teams#known-limitations)에 해당하므로, 카드를 교체하는 invoke/refresh 흐름 자체가 실행되지 않음.

현재 Microsoft 365 Copilot에서는 제출 후 카드를 비활성화하거나 교체하는 지원 방식이 없음. 현실적인 방법은 이 제약을 고려해 설계하는 것임. 가능하면 카드를 정보 제공용으로 유지하고, 제출 작업에 크게 의존하는 카드 대신 Question 노드나 대화 턴으로 입력을 수집하며, 클릭 후 아무 변화가 없어 보여도 “접수됨”으로 이해할 수 있도록 카드 문구를 작성함.

> ESS는 여기서 빠지기 쉬운 함정임. 사용자 지정 포털 시나리오와 성격이 비슷하므로 WebChat 해결책도 그대로 적용할 수 있을 것 같지만, ESS는 클라이언트 측 Hook이 닿을 수 없고 Teams 카드 교체도 적용되지 않는 Microsoft 365 Copilot 채널에서 실행됨. 겉보기에는 같은 문제지만 규칙은 다름.

## 핵심 정리

- Adaptive Card는 기본적으로 제출 후 비활성화되지 않음. 직접 구현해야 함.
- **사용자 지정 웹 포털**에서는 WebChat attachment middleware로 클라이언트 측에서 카드를 비활성화함. 깔끔하고 시각적이며 간단한 방법임.
- **Microsoft Teams**에서는 `Action.Execute`와 verb를 사용하는 Universal Actions를 활용함. Copilot Studio 토픽이 invoke를 수신하고 데이터를 처리한 뒤 교체 카드를 반환함.
- 두 패턴은 서로 다른 메커니즘으로 같은 UX 문제를 해결함. 사용할 패턴은 채널에 따라 결정되므로, 에이전트가 실행되는 위치를 기준으로 선택하면 됨.
- ESS 에이전트가 실행되는 **Microsoft 365 Copilot** 채널에는 현재 어느 패턴도 적용되지 않음. `Action.Execute` 카드가 지원되지 않으므로 제출 직후의 경험을 다른 방식으로 설계해야 함.
- 이전 버전과의 호환성을 위해 Universal Action 카드에는 항상 `"fallback": "Action.Submit"`을 포함함.

## 잘 다듬어진 에이전트는 작은 순간들이 모여 만들어짐

Adaptive Card는 에이전트 안에서 실제 입력을 수집하는 가장 좋은 방법 중 하나임. 하지만 피드백 없는 입력은 반대편에 있는 사람에게 추측만 강요함. 고장 난 듯한 에이전트와 완성도 있게 느껴지는 에이전트의 차이는 사용자가 Submit을 클릭한 직후 무엇을 보느냐는 단 한 순간에 있는 경우가 많음. WebChat에서는 클라이언트 측에서, Teams에서는 서버 측에서 그 순간을 매듭지으면, 누군가 버그를 신고할 생각을 하기도 전에 에이전트에 대한 신뢰를 갉아먹는 작고 조용한 불만 하나를 없앨 수 있음.

그러니 다음 카드를 출시하기 전에 직접 Submit 버튼을 클릭하고 무슨 일이 일어나는지 살펴볼 것. 답이 “아무 일도 없음”이라면, 이제 정확히 어떻게 고칠지 알게 되었음.

여러분의 에이전트에서는 제출 직후의 순간을 어떻게 처리하고 있는지 댓글로 들려주기 바람.
