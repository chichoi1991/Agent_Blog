---
layout: "chapter"
date: 2026-12-03
title: "Copilot UX components로 Microsoft 365 Copilot 안에서 ServiceNow 카탈로그 항목 검색하고 요청하기"
short_title: "Copilot UX와 ServiceNow"
description: "Copilot 커넥터와 SharePoint가 호스팅하는 SPFx 기반 Copilot UX component를 사용해 Microsoft 365 Copilot 안에서 ServiceNow 카탈로그 항목을 찾고 항목 정의로 생성한 양식을 작성·제출하는 방법을 알아봄."
order: 28
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/copilot-ux-components-servicenow/"
source_author: "suparna-banerjee23"
source_published: "2026-12-03"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/copilot-ux-components-servicenow/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/)(Microsoft Copilot Studio CAT)의 suparna-banerjee23(@suparna-banerjee23) 원문 [Search and Request ServiceNow Catalog Items Inside Microsoft 365 Copilot with Copilot UX Components](https://microsoft.github.io/mcscatblog/posts/copilot-ux-components-servicenow/)(2026-12-03)을 한글로 옮긴 것입니다. 원문 표현이 우선합니다.
</div>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-ux-components-servicenow/header.png' | relative_url }}" alt="검색과 요청: Microsoft 365 Copilot 채팅 안의 카탈로그 검색, 결과 그리드, 요청 양식, 제출된 요청" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
</figure>

IT 서비스 카탈로그에는 수백 개의 항목이 있고, 각각 고유한 요청 양식이 있음. 사용자는 제품 이름을 모르는 경우가 많음. 알고 있는 것은 *“짧은 동영상을 편집해야 해요.”* 같은 할 일임. [Copilot 커넥터](https://learn.microsoft.com/microsoft-365/copilot/connectors/overview)를 사용하면 사용자가 제품 이름을 전혀 언급하지 않아도 Microsoft 365 Copilot이 의미를 바탕으로 적합한 항목을 찾을 수 있음. 하지만 실제 요청을 하려면 여전히 항목을 고르고 양식을 작성해야 하며, 텍스트 답변만으로는 충분하지 않음.

이 간극을 메우는 한 가지 방법이 SharePoint Framework(SPFx) 1.24부터 일반 공급되는 [Copilot UX components](https://learn.microsoft.com/sharepoint/dev/spfx/copilot/overview-copilot-apps)임. 검색 결과는 채팅 안에 그리드로 표시되며, 항목의 ServiceNow 정의에서 생성된 요청 양식도 같은 대화 안에서 열리고 로그인한 사용자로 제출됨. **SharePoint가 컴포넌트를 호스팅하므로 별도의 호스트를 프로비저닝할 필요가 없음.** MCP Apps 같은 다른 접근 방식은 글의 끝에서 다룸.

> 2026년 11월 기준으로 정확한 내용임. 제품이 빠르게 발전하므로 최신 기능과 라이선스는 링크된 문서를 확인해야 함.

## 솔루션이 해야 할 일

- **설명을 카탈로그 항목으로 바꾸기.** “동영상을 편집해야 해요”라는 설명을 사용자가 선택할 수 있는, 식별 가능한 ServiceNow 항목 몇 개로 바꿔야 함.
- **항목마다 화면을 하드 코딩하지 않고 각 항목의 양식 지원하기.** 카탈로그 항목마다 필드가 다르고, 시간이 지나면서 새 항목도 추가됨.
- **실제 사용자로 요청 실행하기.** ServiceNow가 해당 사용자의 액세스 권한을 적용하고 그 사람을 요청자로 기록해야 함.
- **모든 쓰기 작업을 사람이 통제하도록 하기.** 사용자가 선택하지 않으면 ServiceNow에 아무것도 제출되지 않아야 함.

## 솔루션 동작 방식

두 가지 기능이 함께 작동함.

- **동기화된 커넥터 인덱스에 대한 의미 기반 검색.** 커넥터가 카탈로그 항목을 Microsoft 365에 인덱싱함. 컴포넌트는 그 인덱스를 의미 기반으로 검색하고, 각 ServiceNow 항목을 식별하는 메타데이터를 포함한 관련 항목을 반환받음. 이를 통해 그리드에 항목을 표시하고 선택한 항목의 양식을 불러올 수 있음.
- **채팅 안의 대화형 UI.** Copilot UX component는 Microsoft 365 Copilot이 대화 안에 렌더링하는 SPFx 컴포넌트임. 선언적 에이전트가 텍스트로 답하는 대신 이를 열고, 컴포넌트는 사용자의 로그인 정보를 사용해 원본 업무 시스템에서 작업함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-ux-components-servicenow/pattern.png' | relative_url }}" alt="패턴 다이어그램: 사용자가 선언적 에이전트에 요청하면 SharePoint가 호스팅하는 Copilot UX component가 열림. 컴포넌트는 Copilot 커넥터 인덱스로 항목을 찾고, 사용자가 제출하면 로그인한 사용자로 원본 업무 시스템에서 작업함." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>패턴: Copilot 커넥터로 찾고, Copilot UX component로 작업함.</figcaption>
</figure>

여기에 ServiceNow만을 위한 특별한 부분은 없음. Copilot 커넥터와 API가 있는 시스템이라면 어디서든 같은 구조를 따를 수 있음.

## 실제 동작 살펴보기

프로젝트 관리자가 고객 데모용 짧은 제품 동영상을 편집해야 함. 회사에서 제공하는 도구가 무엇인지 몰라 에이전트에게 *“동영상 편집에 사용할 수 있는 소프트웨어 목록을 찾아 줘.”*라고 요청함.

1. **검색.** 가장 관련성이 높은 항목(Camtasia, Adobe Creative Cloud, Snagit)이 각각 **Select** 버튼과 함께 채팅의 그리드에 표시됨. 아직 ServiceNow에서는 아무것도 변경되지 않음.
2. **선택.** Camtasia를 선택하면 해당 항목의 ServiceNow 변수로 생성된 요청 양식이 나타남.
3. **작성.** 양식을 작성함. **Submit**을 사용할 수 있게 되기 전에 필수 필드를 검사함.
4. **제출.** ServiceNow 요청 링크가 포함된 요청 번호를 받으며, 본인이 요청자로 기록됨.
5. **다시 검색.** 검색창이 UI에 남아 있으므로 처음부터 다시 시작하지 않고 다른 항목을 찾을 수 있음.

<video controls muted preload="metadata" poster="https://microsoft.github.io/mcscatblog/assets/posts/copilot-ux-components-servicenow/servicenow-catalog-demo-poster.jpg" title="Copilot UX component 실제 동작: 그리드, 생성된 요청 양식, 제출, ServiceNow의 요청">
  <source src="https://microsoft.github.io/mcscatblog/assets/posts/copilot-ux-components-servicenow/servicenow-catalog-demo.mp4" type="video/mp4">
  <a href="https://microsoft.github.io/mcscatblog/assets/posts/copilot-ux-components-servicenow/servicenow-catalog-demo.mp4">Copilot UX component 데모 동영상 보기</a>
</video>

## 내부 구조: ServiceNow 예시

이 절은 직접 구현하려는 독자를 위한 내용임. 솔루션에는 다섯 가지 구성 요소가 있음.

- **Copilot 커넥터(동기화형):** [ServiceNow Catalog 커넥터](https://learn.microsoft.com/microsoft-365/copilot/connectors/servicenow-catalog-overview)가 카탈로그 항목을 Microsoft 365에 인덱싱함.
- **프로 코드 선언적 에이전트:** 호출하는 UI가 같은 패키지에 포함되어야 하므로 Agent Builder가 아닌 SPFx 프로젝트에 정의된 [선언적 에이전트](https://learn.microsoft.com/microsoft-365-copilot/extensibility/overview-declarative-agent)임. 선언적 에이전트 확장이 처음이라면 [선언적 에이전트의 사용자 지정 API와 MCP에 대한 실습 안내](https://microsoft.github.io/mcscatblog/posts/custom-api-and-mcp-in-declarative-agents/)가 좋은 입문 자료임.
- **Copilot UX component:** 그리드, 양식, 확인 화면과 에이전트가 호출하는 도구로 구성됨.
- **Microsoft 365 Copilot Retrieval API:** Copilot과 같은 인덱스에 대해 [의미 기반 검색](https://learn.microsoft.com/microsoft-365/copilot/extensibility/api/ai-services/retrieval/overview)을 수행하고 구조화된 결과를 반환함.
- **ServiceNow가 신뢰하는 Microsoft Entra ID:** 컴포넌트가 사용자 토큰으로 [Entra ID로 보호된 API를 호출](https://learn.microsoft.com/sharepoint/dev/spfx/use-aadhttpclient)함. 샘플의 [Configure ServiceNow](https://github.com/microsoft/CopilotStudioSamples/tree/main/extensibility/copilot-ux-components/servicenow-catalog-copilot-sample#3-configure-servicenow) 단계에 설명된 대로 ServiceNow는 이 토큰을 수락하고 자체 사용자에 매핑하도록 구성됨.

이 구성 요소들은 다음과 같이 연결됨. 경로 ①은 Microsoft Graph를 통한 읽기 전용 검색임. 경로 ②와 ③은 사용자가 클릭한 뒤에만 실행됨. 컴포넌트가 사용자 토큰으로 ServiceNow Service Catalog API를 직접 호출해 먼저 항목의 양식 정의를 불러오고, 이후 요청을 제출함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-ux-components-servicenow/architecture-servicenow.png' | relative_url }}" alt="세 영역에 걸친 상세 아키텍처: 선언적 에이전트와 Copilot UX component가 있는 Microsoft 365 Copilot을 실행하는 사용자 브라우저, SharePoint App Catalog·Microsoft Entra ID·Microsoft Graph Retrieval API·Copilot 커넥터 인덱스가 있는 Microsoft 365, Entra ID OIDC 신뢰·CORS 규칙·REST API·카탈로그 항목·요청이 있는 ServiceNow 인스턴스." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>엔드포인트, 권한, ServiceNow 구성을 포함한 ServiceNow 아키텍처임. 이미지를 선택하면 확대할 수 있음.</figcaption>
</figure>

## 코드 가져오기

전체 솔루션은 Copilot Studio Samples 리포지토리의 [ServiceNow catalog in Microsoft 365 Copilot](https://github.com/microsoft/CopilotStudioSamples/tree/main/extensibility/copilot-ux-components/servicenow-catalog-copilot-sample) 샘플로 제공됨. Copilot UX component와 선언적 에이전트가 포함된 SPFx 프로젝트, Entra ID 앱을 등록하고 ServiceNow를 구성하는 PowerShell 스크립트가 들어 있음. 학습 및 데모용 샘플이므로 프로덕션에서 사용하기 전에 보안, 오류 처리, 지원 요구 사항을 검토해야 함.

## 설계 결정

### 탐색에는 동기화형 커넥터 사용

이 샘플은 동기화형 커넥터와 Microsoft 365 Copilot Retrieval API를 사용하므로 검색이 Microsoft 365 안에서 실행됨. 의미를 바탕으로 카탈로그 항목을 찾고 항목 식별 정보를 컴포넌트용 데이터로 반환함. 더 단순한 경로이며 실제로 테스트한 방식이고, ServiceNow뿐 아니라 동기화형 Copilot 커넥터라면 모두 사용할 수 있음.

다른 가능한 경로로는 [페더레이션 커넥터](https://learn.microsoft.com/microsoft-365/copilot/connectors/federated-connectors-overview)가 있음. ServiceNow의 [서비스 카탈로그용 AI Search](https://www.servicenow.com/docs/r/servicenow-platform/service-catalog/config-ai-search-cat.html)를 [MCP 도구로 노출](https://www.servicenow.com/community/servicenow-otto-articles/turn-ai-search-into-an-mcp-tool-your-external-agents-can-call/ta-p/3605849)해 사용하는 방식임. 요청마다 ServiceNow에서 실시간 결과와 권한 검사를 제공하지만, ServiceNow AI Search 및 MCP 설정이 필요하고 MCP 서버를 호출할 때마다 ServiceNow AI 사용량(assists)을 소비함. 다른 데이터 원본에는 이에 상응하는 검색 도구가 없을 수 있음. 이 경로는 테스트하지 않았음.

데모 커넥터는 모든 사용자에게 표시되도록 설정되어 있음. 프로덕션에서는 **Only people with access to this data source**로 설정해야 함. ServiceNow Catalog 커넥터는 [전체 크롤링 중 사용자 조건과 ID 변경 사항을 동기화](https://learn.microsoft.com/microsoft-365/copilot/connectors/servicenow-catalog-overview)함.

### 컴포넌트 안에서 검색

에이전트는 짧은 자연어 쿼리를 컴포넌트에 전달함. 자체 지식에서 명확히 일치하는 항목이 정확히 하나 반환된 경우에만 항목 ID를 전달할 수도 있으며, 컴포넌트는 형식이 올바른 ID만 수락함. 이후 컴포넌트가 직접 검색을 수행하고 그리드와 양식에 사용할 구조화된 결과를 받음.

이렇게 역할을 나눈 이유는 UI에서 양식을 불러오고 요청을 제출하려면 정확한 항목 식별 정보가 필요하기 때문임. Retrieval API에서 이를 데이터로 가져오면 모델이 답변에서 ID를 복사하는 데 의존하지 않아도 되고, Copilot의 응답도 짧게 유지할 수 있음. 그 대신 Copilot 자체의 그라운딩과 별도로 두 번째 검색이 실행되므로 그리드와 Copilot의 텍스트가 가끔 다를 수 있음. 에이전트 지침은 그리드를 열 때 텍스트로 항목을 나열하지 않도록 해 이를 처리함.

### ServiceNow 변수에서 생성하는 양식

항목마다 별도의 화면 없이 각 양식을 지원하기 위해 컴포넌트는 ServiceNow API가 반환한 항목 변수로 양식을 구성함. 텍스트, 숫자, 선택, 라디오, 체크박스, 날짜, 참조 필드 같은 일반적인 유형을 지원함. 처리할 수 없는 경우(지원하지 않는 필수 변수, 필수 첨부 파일, 주문할 수 없는 항목)에는 대신 ServiceNow 포털의 해당 항목 링크를 표시함. ServiceNow UI 정책, 클라이언트 스크립트, 종속 필드 동작까지 재현하지는 않음.

### 제출은 UI에서만 수행

에이전트의 유일한 도구는 컴포넌트를 여는 것임. 모델이 호출하는 제출 도구는 없으므로 사용자가 **Submit**을 클릭할 때만 ServiceNow에 요청이 전송됨. ServiceNow는 비밀번호가 아니라 수명이 짧은 사용자 토큰을 받고, 모든 호출에 해당 사용자의 권한을 적용함. 다른 에이전트 작업의 사람 승인에 대해서는 [이 human-in-the-loop 패턴](https://microsoft.github.io/mcscatblog/posts/human-in-the-loop-custom-connector/)을 참고하면 됨.

### 사용자에게 보이는 내용을 Copilot에 알려 주기

컴포넌트는 현재 상태(결과, 선택한 항목, 요청 번호)를 Copilot과 [공유](https://learn.microsoft.com/sharepoint/dev/spfx/copilot/provide-context-to-copilot)하므로, *“이 옵션들을 비교해 줘”* 같은 후속 질문도 같은 대화에서 처리할 수 있음.

## 사전 요구 사항과 라이선스

- **라이선스:** Copilot Workbench 테스트를 포함해 모든 사용자, 개발자, 테스터에게 Microsoft 365 Copilot 라이선스가 필요함. Copilot UX components에는 사용량 기반 요금이 없고, Retrieval API는 [Copilot 라이선스 사용자에게 포함](https://learn.microsoft.com/microsoft-365/copilot/extensibility/api/ai-services/retrieval/overview#licensing)되며, 동기화형 커넥터의 인덱싱에도 추가 비용이 없음. [Copilot UX components 가용성](https://learn.microsoft.com/sharepoint/dev/spfx/copilot/overview-copilot-apps)과 [커넥터 사전 요구 사항](https://learn.microsoft.com/microsoft-365/copilot/connectors/prerequisites)을 참고하면 됨.
- **클라이언트:** 지원되는 브라우저 또는 데스크톱 클라이언트의 Copilot이 필요함. 일반 공급 시점에는 Teams 모바일을 포함한 iOS와 Android가 지원되지 않음.
- **Microsoft 365 관리자:** SharePoint App Catalog에 패키지를 배포하고 API 권한을 승인할 수 있는 관리자, 커넥터를 배포할 AI Administrator, 사용자에게 에이전트를 제공할 관리자가 필요함.
- **Entra ID:** ServiceNow용 범위를 노출하는 앱 등록이 필요함.
- **ServiceNow:** Entra ID(OIDC) 신뢰와 CORS 규칙을 구성할 관리자 액세스 권한이 필요함. 각 사용자의 Entra ID ID가 ServiceNow 사용자에 매핑되어야 하며, 이 구성에서는 이메일로 일치시켰음.

> **권한은 테넌트 전체에 적용됨.** SPFx 솔루션에 승인된 API 권한(여기서는 Retrieval API의 `ExternalItem.Read.All`과 ServiceNow 범위)은 테넌트의 모든 SPFx 솔루션에 적용되므로 보안 팀과 함께 검토해야 함.

## 다른 선택지: MCP Apps

Microsoft 365 Copilot은 MCP 서버가 제공하는 대화형 UI인 [MCP Apps](https://learn.microsoft.com/microsoft-365-copilot/extensibility/plugin-mcp-apps)도 렌더링함. Copilot이 대화를 진행하고 에이전트 지침을 따른다는 점은 같으며, 차이는 서버, 도구, UI가 어디에 있느냐임.

- **ServiceNow 호스팅.** ServiceNow의 MCP Server Console에서는 [MCP 앱을 도구에 연결](https://www.servicenow.com/docs/r/intelligent-experiences/create-an-mcp-app.html)할 수 있음([시작하기](https://www.servicenow.com/community/servicenow-otto-articles/getting-started-with-mcp-apps-in-mcp-server-console/ta-p/3581618)). 직접 호스팅할 서버는 없지만 도구와 UI를 ServiceNow에서 만들고 관리하며, [ServiceNow Otto 개요](https://www.servicenow.com/content/dam/servicenow-assets/public/en-us/doc-type/legal/servicenow-otto-overview.pdf)에 명시된 대로 ServiceNow MCP Server 호출 시 ServiceNow AI 사용 단위(assists)를 소비함. 제공되는 도구가 검색, 양식, 제출의 전체 경험을 지원하는지는 검증하지 않았음.
- **자체 호스팅.** ServiceNow 인증을 처리하는 자체 MCP 서버를 직접 만들고 호스팅하며 비용을 부담함. 도구와 UI를 제어할 수 있고, 같은 UI를 [Copilot Studio](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/mcp-apps)를 포함한 다른 MCP Apps 호스트에서도 사용할 수 있음.

반면 Copilot UX components는 SharePoint가 UI를 호스팅하므로 운영할 MCP 서버가 없음. 더 폭넓은 MCP의 장단점은 [MCP 서버와 커넥터 비교](https://microsoft.github.io/mcscatblog/posts/compare-mcp-servers-pp-connectors/)를 참고하면 됨.

## 참고 자료

- [첫 Copilot UX component 만들기](https://learn.microsoft.com/sharepoint/dev/spfx/copilot/get-started/build-your-first-copilot-app)
- [Copilot UX component에서 데이터에 액세스하기](https://learn.microsoft.com/sharepoint/dev/spfx/copilot/access-data)
- [컴포넌트에서 Copilot에 맥락 제공하기](https://learn.microsoft.com/sharepoint/dev/spfx/copilot/provide-context-to-copilot)
- [SPFx에서 Entra ID로 보호된 API에 연결하기](https://learn.microsoft.com/sharepoint/dev/spfx/use-aadhttpclient)
- [Copilot 커넥터 사전 요구 사항과 라이선스](https://learn.microsoft.com/microsoft-365/copilot/connectors/prerequisites)

HR, 시설, 재무, 액세스 요청 모두 같은 패턴에 들어맞음. 필요한 것을 직접 찾는 것보다 말로 설명하기가 쉬운 모든 곳에 적용할 수 있음. 어떤 프로세스를 Copilot 채팅으로 가장 먼저 가져오고 싶은지 댓글로 알려 주기 바람.
