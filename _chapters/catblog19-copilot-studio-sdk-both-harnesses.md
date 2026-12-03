---
layout: "chapter"
date: 2026-10-21
title: "하나의 SDK 클라이언트로 두 Copilot Studio 하네스 사용하기(미리 보기)"
short_title: "하나의 SDK, 두 하네스"
description: "Microsoft Entra ID 로그인으로 두 Copilot Studio 하네스용 사용자 지정 클라이언트를 만들고, GitHub Copilot 하네스 에이전트의 추론과 도구 호출을 표시하는 방법을 알아봄."
order: 19
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/copilot-studio-sdk-both-harnesses/"
source_author: "adilei"
source_published: "2026-10-21"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/copilot-studio-sdk-both-harnesses/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/)(Microsoft Copilot Studio CAT)의 adilei(@adilei) 원문 [One SDK Client for Both Copilot Studio Harnesses (Preview)](https://microsoft.github.io/mcscatblog/posts/copilot-studio-sdk-both-harnesses/)(2026-10-21)을 한글로 옮긴 것입니다. 원문 표현이 우선합니다.
</div>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-studio-sdk-both-harnesses/header.png' | relative_url }}" alt="채팅 애플리케이션이 하나의 Copilot Studio 클라이언트를 통해 Standard 하네스와 GitHub Copilot 하네스에 연결됨" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>하나의 Copilot Studio 클라이언트로 Standard 하네스와 GitHub Copilot 하네스에 연결하는 채팅 애플리케이션임.</figcaption>
</figure>

[You Probably Don't Need Manual Authentication](https://microsoft.github.io/mcscatblog/posts/you-dont-need-manual-auth/)에서는 에이전트의 인증 설정을 **Authenticate with Microsoft**로 유지하면서 **Microsoft Entra ID 로그인**을 통해 자체 앱에 Copilot Studio 에이전트를 넣는 방법을 소개했음. 앱은 로그인에 Entra 앱 등록을 사용하고, 에이전트와 통신하는 데 Microsoft 365 Agents SDK를 사용함.

그런데 에이전트가 GitHub Copilot 하네스를 사용한다면 어떨까?

Copilot Studio 클라이언트의 새 버전에는 GitHub Copilot 하네스 지원이 추가됨. **두 하네스에 같은 클라이언트를 사용하면 됨.** 환경 ID와 에이전트 스키마 이름을 전달하고, 기존과 같은 대화 메서드를 계속 사용하면 됨.

이 기능은 이미 [JavaScript](https://github.com/microsoft/Agents-for-js)와 [.NET](https://github.com/microsoft/Agents-for-net/tree/main/src/libraries/Client/Microsoft.Agents.CopilotStudio.Client) 클라이언트에 포함되어 있으며, Python 지원도 예정되어 있음. 여기서는 React 샘플을 확장하므로 JavaScript를 사용함.

> **2026년 10월 미리 보기:** 이 글에서는 JavaScript 클라이언트 `1.10.0-beta.8.g158a2c07ad`를 사용함. [공식 통합 개요](https://learn.microsoft.com/en-us/microsoft-365/agents-sdk/integrate-with-mcs)에는 아직 GitHub Copilot 하네스 에이전트가 공식 지원되지 않는 것으로 나와 있으므로, 이 글은 미리 보기 예제로 봐야 함.
>
> 이 클라이언트의 엔드포인트는 지역별로 아직 배포 중이므로 [조기 릴리스 환경](https://learn.microsoft.com/en-us/power-platform/admin/early-release)에서 테스트를 시작하는 것이 좋음.

## WebChat에서의 사용 경험

WebChat은 이미 스트리밍, 사용자 지정 가능한 대화 기록, 펼칠 수 있는 활동 그룹을 처리함. 덕분에 직접 작성하지 않아도 되는 채팅 UI가 상당히 많음. 다만 **필수는 아님**. 이미 마음에 드는 프런트엔드가 있다면 그곳에서 SDK를 사용하면 됨.

GitHub Copilot 하네스 에이전트는 답변과 함께 추론 및 도구 호출 활동을 보낼 수 있음. 클라이언트는 이 활동을 앱에 노출함. 다음은 에이전트가 요청을 처리하는 동안 활동 세부 정보를 접어 둔 WebChat 예시임.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-studio-sdk-both-harnesses/activity-collapsed.png' | relative_url }}" alt="Agent 활동 그룹을 접어 둔 상태에서 요청을 처리하는 에이전트" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>활동 세부 정보를 접어 둔 상태에서 에이전트가 요청을 처리하는 모습임.</figcaption>
</figure>

세부 정보가 필요하면 그룹을 펼쳐 추론과 도구 실행 단계를 확인할 수 있음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-studio-sdk-both-harnesses/activity-expanded.png' | relative_url }}" alt="추론과 Finished 상태의 Get items 도구 호출을 보여 주는 펼쳐진 Agent 활동 그룹" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>펼친 화면에는 추론과 Finished로 표시된 Get items 호출이 나타남.</figcaption>
</figure>

## React 샘플 사용하기

기존 [React WebChat 샘플](https://github.com/microsoft/Agents/tree/main/samples/nodejs/copilotstudio-webchat-react)에는 Microsoft 로그인과 Fluent 테마가 포함되어 있음. 추론이나 도구 호출은 표시하지 않지만, 글 뒷부분에서 추가할 예정임.

Node.js 22가 필요함. 샘플을 가져와 종속성을 업데이트함.

```bash
git clone https://github.com/microsoft/Agents.git
cd Agents
git checkout 1544bcae38f8865b1f095ffcf8df51561e302065
cd samples/nodejs/copilotstudio-webchat-react

npm install --save-exact \
  @microsoft/agents-copilotstudio-client@1.10.0-beta.8.g158a2c07ad \
  @microsoft/agents-activity@1.10.0-beta.8.g158a2c07ad \
  botframework-webchat@4.19.2 \
  botframework-webchat-fluent-theme@4.19.2 \
  rxjs@7.8.2
```

같은 코드에서 시작할 수 있도록 샘플 리비전과 패키지 버전을 고정했음. WebChat과 Fluent 테마의 버전은 서로 맞춰야 함. 이 지원이 안정 릴리스에 포함되는 시점은 [JavaScript 클라이언트 릴리스 정보](https://github.com/microsoft/Agents-for-js/releases)에서 확인하면 됨.

## 에이전트 연결 설정하기

인증을 **Authenticate with Microsoft**로 설정한 [게시된 에이전트](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/publication-fundamentals-publish-channels)와 해당 에이전트에 액세스할 수 있는 사용자가 필요함.

앱 등록은 [샘플의 안내](https://github.com/microsoft/Agents/blob/1544bcae38f8865b1f095ffcf8df51561e302065/samples/nodejs/copilotstudio-webchat-react/README.md#3-create-an-application-registration-in-entra-id)를 따르면 됨.

1. 에이전트의 테넌트에 Entra 앱 등록을 새로 만들거나 기존 등록을 재사용함.
2. **`http://localhost:3000`**을 **Single-page application** 리디렉션 URI로 등록함.
3. **Power Platform API > Delegated permissions > CopilotStudio.Copilots.Invoke**를 추가하고 조직에서 요구하는 동의를 받음.

브라우저에 클라이언트 암호를 넣거나 수동 인증으로 전환할 필요는 없음. 권한에 관한 자세한 내용은 [SDK 통합 가이드](https://learn.microsoft.com/en-us/microsoft-copilot-studio/publication-integrate-web-or-native-app-m365-agents-sdk#configure-your-app-registration-for-user-interactive-sign-in)에 나와 있음.

GitHub Copilot 하네스 UI는 현재 복사할 수 있는 SDK 엔드포인트를 제공하지 않음. 클라이언트 설정과 샘플의 Microsoft Authentication Library(MSAL) 로그인 설정에 다음 값이 필요함.

| 값 | 사용 위치 | 확인할 곳 |
|---|---|---|
| 환경 ID | Copilot Studio 클라이언트 | Copilot Studio URL에서 `/environments/` 뒤에 오는 값 |
| [에이전트 스키마 이름](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/settings-overview#agent-details) | Copilot Studio 클라이언트 | GitHub Copilot 하네스: **… > Settings > Agent details**. Standard 하네스: **Settings > Advanced > Metadata** |
| 테넌트 ID 및 애플리케이션/클라이언트 ID | SPA 로그인(MSAL) | Entra 앱 등록의 **Overview** 페이지 |

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-studio-sdk-both-harnesses/ghcp-schema-name.png' | relative_url }}" alt="Agent details가 선택되어 있고 Identity 아래에 Schema name 복사 아이콘이 표시된 에이전트 설정" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>스키마 이름이 필드에 표시할 수 있는 길이보다 길 수 있으므로 여기의 복사 버튼을 사용해야 함.</figcaption>
</figure>

**`src/settings.js`**를 생성함. 샘플은 두 종류의 설정을 모두 이곳에 저장함. MSAL이 로그인을 처리하고 액세스 토큰을 획득하면, 샘플이 이를 Copilot Studio 클라이언트에 전달함.

```javascript
import {
  AgentType, ConnectionSettings, PowerPlatformCloud
} from '@microsoft/agents-copilotstudio-client'

export class SampleConnectionSettings extends ConnectionSettings {
  constructor () {
    super({
      environmentId: 'YOUR_ENVIRONMENT_ID',
      schemaName: 'YOUR_AGENT_SCHEMA_NAME',
      cloud: PowerPlatformCloud.Prod,
      copilotAgentType: AgentType.Published
    })
    // Used by the sample's MSAL sign-in helper.
    this.tenantId = 'YOUR_TENANT_ID'
    this.appClientId = 'YOUR_APP_CLIENT_ID'
    this.authority = 'https://login.microsoftonline.com'
  }
}
```

`PowerPlatformCloud.Prod`를 사용하고 `directConnectUrl`은 설정하지 않음.

`npm start`를 실행하고 **`http://localhost:3000`**을 열어 로그인함. 이제 에이전트와 채팅할 수 있어야 함.

> 같은 환경에서 각 하네스에 게시된 에이전트를 대상으로 동일한 앱 등록을 사용해 JavaScript 클라이언트를 확인했음. 바꾼 것은 `schemaName`뿐임. 두 에이전트 모두 스트리밍 활동을 반환했고, 동일한 대화 안에서 인사와 후속 메시지에 응답했음.

## 추론과 도구 호출은 어떻게 표시할까?

이제 스크린샷에 나온 추론 및 도구 호출 표시 기능을 추가해 봄.

WebChat에는 이미 [펼칠 수 있는 활동 그룹](https://github.com/microsoft/BotFramework-WebChat/blob/v4.19.2/docs/CHAIN_OF_THOUGHTS.md)이 있으므로 별도의 추론 패널을 만들 필요가 없음. SDK의 thought 및 tool-call 엔터티를 WebChat이 기대하는 형식으로 변환하기만 하면 됨.

현재 이 확장은 추론과 도구 호출이 표시되는 방식을 이해하고 시연하기 위한 방법임. 채팅 인터페이스에서 바로 사용할 수 있는 더 다양한 옵션도 앞으로 기대할 만함.

이 글에는 두 개의 도우미 모듈과 교체용 `Chat.tsx`를 첨부했음. React 샘플의 **`src/`** 디렉터리에 저장하면 됨.

- [activityDetails.ts](https://microsoft.github.io/mcscatblog/assets/posts/copilot-studio-sdk-both-harnesses/activityDetails.ts): thought 업데이트와 도구 상태 변경을 수집함.
- [agentActivity.ts](https://microsoft.github.io/mcscatblog/assets/posts/copilot-studio-sdk-both-harnesses/agentActivity.ts): 이 업데이트를 WebChat의 기본 그룹에 연결함.
- [Chat.tsx](https://microsoft.github.io/mcscatblog/assets/posts/copilot-studio-sdk-both-harnesses/Chat.tsx): 로그인, 오류 표시, 연결 정리까지 포함한 완전한 교체용 컴포넌트임.

기존 `acquireToken.ts`는 유지함. 로그인 방식이 아니라 활동을 표시하는 방식을 바꾸는 것임. 다운로드 파일은 [MIT 라이선스](https://microsoft.github.io/mcscatblog/assets/posts/copilot-studio-sdk-both-harnesses/LICENSE.txt)로 제공됨.

### 연결 감싸기

`Chat.tsx`에서 도우미를 가져옴.

```typescript
import { createAgentActivityConnection } from './agentActivity'
```

그런 다음 `CopilotStudioWebChat.createConnection` 대신 사용함.

```typescript
const client = new CopilotStudioClient(settings, token)
const next = createAgentActivityConnection(
  client,
  { showReasoning: true, showToolCalls: true },
  {
    onBusyChange: setBusy,
    onError: failure => setError(failure.message)
  }
)
setConnection(next)
```

`setBusy`와 `setError`는 다운로드 가능한 컴포넌트의 상태 설정 함수임. `showReasoning`과 `showToolCalls`는 SDK가 아니라 이 도우미에 속함. 둘 중 하나만 켜거나, 둘 다 켜거나, 모두 끌 수 있음.

### WebChat에 렌더링 맡기기

렌더링에는 여전히 샘플의 Fluent 컴포넌트를 사용함.

```tsx
<FluentThemeProvider variant="copilot">
  <Composer
    directLine={connection}
    disabled={busy || Boolean(error)}
    styleOptions={styleOptions}
  >
    <BasicWebChat />
  </Composer>
</FluentThemeProvider>
```

전체 컴포넌트에서 `styleOptions`는 컴포넌트 바깥에 두고 `partGroupDefaultOpen: false`를 설정함. 예제가 채팅에만 집중하도록 파일 업로드도 비활성화했음.

## 에이전트가 반환하는 내용은 무엇일까?

도우미는 SDK 활동을 다음과 같이 처리함.

| 콘텐츠 | 표시 방식 |
|---|---|
| 스트리밍 또는 완성된 답변 텍스트 | 일반적인 WebChat 답변 |
| `thought` 엔터티 | 엔터티의 `text`를 사용하는 추론 단계 |
| `toolCall` 엔터티 | `toolCallId`로 연결하며 Started, Finished 또는 Failed 상태를 갖는 이름 있는 단계 |

thought 텍스트가 도착하면 도우미는 청크마다 메시지를 추가하는 대신 기존 단계를 업데이트함. 에이전트가 같은 도구를 두 번 호출하면 각각 별개의 호출로 유지됨. 각 턴에는 자체 그룹이 생기며, 중단된 턴은 중단된 것으로 표시됨.

이 도우미는 레거시 도구 이벤트도 처리함. 일반 메시지와 추천 응답은 그대로 통과시킴. 도구 인수, 결과, 비공개 플래너 메타데이터는 활동 내역에 포함하지 않음.

> `showReasoning`은 서비스가 클라이언트에 보내는 추론만 표시함. 에이전트의 추론 기능을 켜거나 모든 진행 상황 업데이트를 thought로 취급하는 설정이 아님. 실제로 받는 내용은 하네스와 모델에 따라 달라짐.

메시지 자체의 렌더링 방식을 바꾸고 싶다면 [WebChat 미들웨어 가이드](https://microsoft.github.io/mcscatblog/posts/webchat-middlewares/)에서 확장 지점을 확인할 수 있음.
