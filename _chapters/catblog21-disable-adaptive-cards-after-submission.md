---
layout: "chapter"
date: 2026-11-11
title: "Copilot Studio 에이전트에서 Adaptive Card 제출 후 비활성화하기"
short_title: "Adaptive Card 제출 후 비활성화"
description: "WebChat의 클라이언트 미들웨어와 Teams의 Universal Actions를 사용해 제출 후 Adaptive Card를 비활성화하거나 교체하는 두 가지 패턴을 살펴봄."
order: 21
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/disable-adaptive-cards-after-submission/"
source_author: "mmonisha"
source_published: "2026-11-11"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/disable-adaptive-cards-after-submission/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/)(Microsoft Copilot Studio CAT)의 mmonisha(@mmonisha) 원문 [Disabling Adaptive Cards After Submission in Copilot Studio Agents](https://microsoft.github.io/mcscatblog/posts/disable-adaptive-cards-after-submission/)(2026-11-11)을 한글로 옮긴 것임. 원문 표현이 우선함.
</div>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/disable-adaptive-cards-after-submission/header.png' | relative_url }}" alt="제출을 눌렀음. 카드는 받았지만 그 사실을 알려주는 걸 깜빡했음." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
</figure>

Adaptive Card 양식을 포함한 에이전트를 배포했다고 가정해 보자. 사용자가 내용을 입력하고 제출을 누르자 방금 입력한 데이터가 사라짐. 카드는 여전히 입력 가능한 것처럼 보여 사용자는 제출이 실패했다고 생각함. 다시 작성해 제출하면 이번에는 대화가 이미 다음 단계로 넘어가 오류가 발생함.

실제로 잘못된 것은 없음. 에이전트는 데이터를 정상적으로 받아 처리했음. 다만 카드가 사용자에게 그 사실을 알려주지 않았을 뿐이며, 에이전트를 수천 명의 직원에게 배포한 뒤에는 이 작은 간극이 실제 지원 문제로 이어짐.

해결 방법은 있음. 다만 적절한 해결책은 에이전트가 어디에서 실행되는지에 따라 달라짐. 사용자 지정 웹 포털과 Microsoft Teams에서 사용할 수 있는 수단이 다르므로, 이 글에서는 두 가지 방법을 살펴봄.

## 이런 현상이 발생하는 이유

Adaptive Cards에는 기본적으로 "제출 후 비활성화" 기능이 없음. 사용자가 카드를 제출하면 다음과 같은 일이 일어남.

1. 입력 필드가 지워집니다(화면에서 데이터가 사라짐).
2. 카드는 계속 상호 작용할 수 있는 상태로 남음.
3. 대화가 이미 다음 단계로 넘어갔기 때문에 두 번째 제출은 오류를 일으킵니다.

이는 에이전트 로직의 버그가 아니라 플랫폼 동작임. 에이전트는 데이터를 정상적으로 받아 처리했지만, 사용자는 그 사실을 알 수 없음.

## 두 가지 패턴, 두 가지 채널

해결 방법은 에이전트가 노출되는 채널에 따라 달라집니다.

| 채널 | 패턴 | 메커니즘 |
|---|---|---|
| 웹 포털(WebChat) | 첨부 파일 미들웨어 | 클라이언트 측에서 카드 비활성화 |
| Microsoft Teams | Universal Actions | 서버 측에서 카드 교체 |
| Microsoft 365 Copilot | 지원되는 해결 방법 없음 | `Action.Execute`가 처리되지 않음 |

두 가지 해결 방법을 살펴본 다음, 둘 다 적용되지 않는 Microsoft 365 Copilot에서 에이전트를 사용할 때의 대응 방법도 알아봄.

## 패턴 1: 사용자 지정 웹 포털(BotFramework-WebChat)

> 이 패턴은 BotFramework-WebChat SDK를 사용해 직접 만든 사용자 지정 웹 포털이나 셀프 서비스 페이지에 에이전트를 삽입하고, 클라이언트를 제어할 수 있을 때 사용할 수 있음.
>
> 이름이 비슷하더라도 Microsoft 365 [Employee Self-Service(ESS) 에이전트](https://learn.microsoft.com/microsoft-365/copilot/employee-self-service/overview)에는 적용되지 않음. ESS는 Microsoft 365 Copilot 채널에서 실행되고 클라이언트를 호스팅하지 않으므로 이 미들웨어를 연결할 지점이 없음. 이 채널에 대한 내용은 글 후반부에서 다룸.

간단한 방법은 WebChat의 **[첨부 파일 미들웨어](https://microsoft.github.io/mcscatblog/posts/webchat-middlewares/)**를 사용해 카드가 가장 최근 봇 메시지에 속하는지 확인하는 것임. 그렇지 않다면(즉, 사용자가 이미 다음 메시지로 넘어갔다면) 카드를 비활성화 상태로 렌더링함.

### 핵심 로직

미들웨어는 Adaptive Card 렌더링을 가로채 해당 활동을 스토어의 최신 메시지와 비교함.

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

핵심은 `disabled={!recentBotMessage}`임. 봇이 새 메시지를 보내면 이전 카드는 비활성화됨. 입력은 읽기 전용이 되고 버튼은 작동하지 않음.

### CSS로 시각적 피드백 제공

버튼을 이미 사용했다는 점을 명확히 표시하려면 수행된 작업을 스타일링하는 CSS 클래스를 추가함.

```css
#webchat .card__action--performed {
  background-color: #0063b1 !important;
  border-color: #0063b1 !important;
  color: White !important;
}
```

제출한 버튼이 파란색으로 채워진 "완료" 모양으로 표시되어 사용자에게 분명한 시각적 신호를 줌.

### 미들웨어 연결

WebChat을 렌더링할 때 미들웨어를 전달함.

```javascript
<ReactWebChat
  attachmentMiddleware={attachmentMiddleware}
  directLine={directLine}
  store={store}
/>
```

> 이 방법은 **클라이언트 측** 해결책임. UI에서 재제출을 막지만 서버 측에서 강제하지는 않음. 대부분의 셀프 서비스 포털 시나리오에서는 충분함.

완전히 동작하는 샘플은 [BotFramework-WebChat 저장소](https://github.com/microsoft/BotFramework-WebChat/tree/main/samples/05.custom-components/l.disable-adaptive-cards)에서 확인할 수 있음.

## 패턴 2: Microsoft Teams(Universal Actions)

Teams에서는 클라이언트를 제어할 수 없으므로 WebChat 미들웨어를 적용할 수 없음. Teams용 에이전트 설계 전반은 [Teams 에이전트 패턴 글](https://microsoft.github.io/mcscatblog/posts/copilot-studio-teams-agent-patterns/)에서 다룸. 이 문제에는 에이전트가 카드 작업에 응답해 새 카드로 교체할 수 있게 하는 모델인 [**Universal Actions**](https://learn.microsoft.com/en-us/adaptive-cards/authoring-cards/universal-action-model)를 사용함.

### Universal Actions의 작동 방식

사용자가 카드를 작성해 제출을 누르면 Teams가 동사(verb)가 포함된 invoke 활동을 Copilot Studio에 보냅니다. 토픽이 이를 받아 데이터를 처리하고 새 카드를 반환하면 Teams가 원래 카드를 새 카드로 바꿉니다.

사용자는 양식 대신 확인 카드를 보게 됨. 모호함도 재제출도 없음.

| 순서 | 주체 | 동작 |
|---|---|---|
| 1 | 사용자 | 카드를 작성하고 제출을 누름 |
| 2 | Teams | verb가 포함된 invoke 활동을 에이전트에 보냄 |
| 3 | Copilot Studio 에이전트 | 데이터를 처리하고 verb에 따라 분기함 |
| 4 | Copilot Studio 에이전트 | HTTP 200과 교체 카드를 Teams에 반환함 |
| 5 | Teams | 원래 카드를 확인 카드로 교체해 사용자에게 표시함 |

### 1단계: `Action.Execute`를 사용해 카드 설계

기존 Adaptive Card에서 시작하면 됨. JSON을 직접 작성하고 싶지 않다면 [Copilot이 카드를 생성하도록](https://microsoft.github.io/mcscatblog/posts/adaptive-card-generation/) 한 뒤 작업을 수정할 수 있음. 중요한 변경점은 작업 버튼임. `Action.Submit`을 `Action.Execute`로 바꾸고 `verb`를 추가함.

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

> Universal Actions를 지원하지 않는 클라이언트에서도 카드가 자연스럽게 동작하도록 `"fallback": "Action.Submit"`을 사용하면 됨.

### 2단계: "메시지 보내기" 노드로 전송

Copilot Studio에서 Adaptive Card JSON과 함께 [**메시지 보내기**](https://learn.microsoft.com/microsoft-copilot-studio/authoring-send-message) 노드를 사용함. [**Adaptive Card로 질문**](https://learn.microsoft.com/microsoft-copilot-studio/authoring-ask-with-adaptive-card) 노드는 사용하지 않는 편이 좋음. 이 노드는 내부적으로 `Action.Submit`을 사용하므로 invoke/refresh 흐름을 실행하지 않음.

### 3단계: 수신 토픽 만들기

invoke 활동을 트리거로 하는 토픽을 만들고, 다음 스키마로 들어오는 페이로드를 분석해 동사를 추출함.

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

그런 다음 `resultData.action.verb`를 기준으로 분기함.
- `feedbackSubmitForm` → 입력을 처리하고 감사 카드 반환
- `feedbackSkipForm` → 건너뛰기 확인 카드 반환

### 4단계: 교체 카드 반환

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

원래 카드는 교체됨. 버튼도 입력 필드도 없이 깔끔한 확인 메시지만 남음.

> Copilot Studio 테스트 캔버스가 아니라 Teams에서 직접 테스트해야 함. 테스트 패널에서는 invoke/refresh 흐름이 동작하지 않을 수 있음.

완성된 가져오기 가능 버전은 [CopilotStudioSamples 저장소](https://github.com/microsoft/CopilotStudioSamples/tree/main/authoring/solutions/adaptive-card-refresh)에서 바로 가져올 수 있는 솔루션으로 제공됨. [Nghiem Doan](https://github.com/nghiemdoan-msft)이 만들었음.

## Microsoft 365 Copilot 채널은 어떨까요?

앞의 두 패턴은 각각 클라이언트(WebChat)를 제어하거나 Teams에 있다는 점을 전제로 함. 에이전트가 노출되는 곳이 점점 늘어나고 Microsoft의 [Employee Self-Service(ESS) 에이전트](https://learn.microsoft.com/microsoft-365/copilot/employee-self-service/overview)도 포함되므로, **Microsoft 365 Copilot** 채널에서는 어느 전제도 성립하지 않는다는 점이 중요함.

2026년 7월 현재 상황은 다음과 같음.

- **WebChat 미들웨어는 적용되지 않음.** 클라이언트를 호스팅하지 않으므로 첨부 파일 미들웨어를 연결할 곳이 없음.
- **Universal Actions가 실행되지 않음.** Adaptive Cards의 `Action.Execute`는 [Microsoft 365 Copilot 채널에서 지원하지 않는 노드 유형](https://learn.microsoft.com/microsoft-copilot-studio/publication-add-bot-to-microsoft-teams#known-limitations)에 포함되므로 카드를 교체하는 invoke/refresh 흐름이 실행되지 않음.

현재 Microsoft 365 Copilot에서 제출 후 카드를 비활성화하거나 교체하는 지원되는 방법은 없음. 현실적으로는 설계를 조정해야 함. 가능한 경우 카드는 정보 제공용으로 두고, 제출에 의존하는 카드 대신 질문 노드나 대화 차례를 통해 입력을 수집하며, 클릭 후 아무 일도 일어나지 않는 것처럼 보이더라도 카드 문구가 "받았습니다"라는 의미로 읽히도록 작성함.

> ESS는 빠지기 쉬운 함정임. 사용자 지정 포털 시나리오와 비슷해 보여 WebChat 해결책이 그대로 적용될 것 같지만, ESS는 클라이언트 측 Hook을 사용할 수 없고 Teams 카드 교체도 적용되지 않는 Microsoft 365 Copilot 채널에서 실행됨. 같은 문제처럼 보여도 규칙은 다름.

## 핵심 요점

- Adaptive Cards는 제출 후 기본적으로 비활성화되지 않음. 직접 구현해야 함.
- **사용자 지정 웹 포털**에서는 WebChat 첨부 파일 미들웨어를 사용해 클라이언트 측에서 카드를 비활성화할 수 있음. 깔끔하고 시각적이며 간단함.
- **Microsoft Teams**에서는 `Action.Execute`와 verb를 사용하는 Universal Actions를 활용함. Copilot Studio 토픽이 invoke를 수신해 데이터를 처리한 뒤 교체 카드를 반환함.
- 두 패턴은 서로 다른 메커니즘으로 같은 UX 문제를 해결함. 채널에 따라 사용할 방법이 달라지므로 에이전트가 있는 위치를 기준으로 선택하면 됨.
- ESS 에이전트가 있는 **Microsoft 365 Copilot** 채널에서는 현재 두 패턴 모두 적용할 수 없음. `Action.Execute` 카드가 지원되지 않으므로 제출 후의 경험을 다른 방식으로 설계해야 함.
- 이전 버전과의 호환성을 위해 Universal Action 카드에는 항상 `"fallback": "Action.Submit"`을 포함하면 됨.

## 완성도 높은 에이전트는 작은 순간들이 모여 만들어집니다

Adaptive Cards는 에이전트 안에서 실제 입력을 수집하는 가장 좋은 방법 중 하나지만, 피드백 없는 입력은 사용자 입장에서는 추측에 불과함. 에이전트가 고장 난 것처럼 느껴지는지 완성된 것처럼 느껴지는지는 종종 사용자가 제출을 누르는 순간 화면에 무엇이 표시되는지에 달려 있음. WebChat에서는 클라이언트 측으로, Teams에서는 서버 측으로 이 순간을 보완하면 사용자가 버그를 신고하기도 전에 신뢰를 떨어뜨리는 작고 조용한 불편을 없앨 수 있음.

다음 카드를 배포하기 전에 직접 제출 버튼을 눌러 무슨 일이 일어나는지 확인해 보기 바람. "아무것도 없다"가 답이라면 이제 해결 방법을 알게 된 것임.

여러분의 에이전트에서는 제출 후 상황을 어떻게 처리하고 있나요? 댓글로 알려주기 바람.
