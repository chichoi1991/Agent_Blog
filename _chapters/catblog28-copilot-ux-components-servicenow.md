---
layout: "chapter"
title: "Copilot UX 구성 요소로 Microsoft 365 Copilot에서 ServiceNow 카탈로그 항목 검색 및 요청하기"
short_title: "Copilot UX로 ServiceNow 카탈로그 이용"
description: "Microsoft 365 Copilot에서 ServiceNow 카탈로그 항목을 검색하고 동적으로 생성된 요청 양식을 제출합니다."
order: 28
category: "catblog"
date: 2026-12-03
source_url: "https://microsoft.github.io/mcscatblog/posts/copilot-ux-components-servicenow/"
source_author: "suparna-banerjee23"
source_published: "2026-12-03"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/copilot-ux-components-servicenow/"
image: "/assets/catblog/copilot-ux-components-servicenow/header.png"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/) (Microsoft Copilot Studio CAT)의 suparna-banerjee23 원문 [Search and Request ServiceNow Catalog Items Inside Microsoft 365 Copilot with Copilot UX Components](https://microsoft.github.io/mcscatblog/posts/copilot-ux-components-servicenow/)(2026-12-03)을 한글로 옮긴 것입니다. 원문 표현이 우선합니다.
</div>

IT 서비스 카탈로그에는 수백 개의 항목이 있고, 각 항목에는 고유한 요청 양식이 있습니다. 사용자는 제품 이름을 아는 경우가 드물지만, 해야 할 일은 압니다. *"짧은 동영상을 편집해야 해요."* [Copilot 커넥터](https://learn.microsoft.com/microsoft-365/copilot/connectors/overview)를 사용하면 제품 이름을 말하지 않아도 Microsoft 365 Copilot이 의미를 바탕으로 적절한 항목을 찾을 수 있습니다. 하지만 항목을 요청하려면 여전히 항목을 선택하고 양식을 작성해야 하므로 텍스트 답변만으로는 부족합니다.

이 간극을 메우는 한 가지 방법은 SharePoint Framework(SPFx) 1.24부터 일반 공급되는 [Copilot UX 구성 요소](https://learn.microsoft.com/sharepoint/dev/spfx/copilot/overview-copilot-apps)를 사용하는 것입니다. 검색 결과는 채팅에서 그리드로 표시되고, 항목의 ServiceNow 정의에서 생성된 요청 양식은 같은 대화에서 열어 로그인한 사용자로 제출할 수 있습니다. **SharePoint가 구성 요소를 호스팅하므로 별도의 호스트를 프로비저닝할 필요가 없습니다.** MCP Apps와 같은 다른 접근 방식은 마지막에 다룹니다.

> 2026년 11월 기준으로 정확한 내용입니다. 이러한 제품은 빠르게 발전하므로 현재의 기능과 라이선스는 링크된 설명서에서 확인하세요.

## 솔루션이 수행해야 할 작업

- **설명을 카탈로그 항목으로 전환합니다.** "동영상을 편집해야 해요"라는 말을 사용자가 선택할 수 있고 식별 가능한 ServiceNow 항목의 짧은 목록으로 바꿔야 합니다.
- **항목마다 화면을 하드 코딩하지 않고 각 항목의 양식을 지원합니다.** 카탈로그 항목마다 필드가 다르고 시간이 지나면서 새 항목이 추가됩니다.
- **실제 사용자로 요청을 실행합니다.** ServiceNow는 해당 사용자의 액세스 권한을 적용하고 그 사람을 요청자로 기록해야 합니다.
- **모든 쓰기 작업을 사람이 제어하도록 합니다.** 사용자가 선택하지 않는 한 ServiceNow에 아무것도 제출되지 않습니다.

## 솔루션 작동 방식

두 가지 기능이 함께 작동합니다.

- **동기화된 커넥터의 인덱스에서 의미 기반 검색.** 커넥터는 카탈로그 항목을 Microsoft 365에 인덱싱합니다. 구성 요소는 이 인덱스에서 의미를 기준으로 검색하여 각 ServiceNow 항목을 식별하는 메타데이터를 포함한 관련 항목을 반환받습니다. 이를 그리드로 표시하고 선택한 항목의 양식을 불러올 수 있습니다.
- **채팅 안의 대화형 UI.** Copilot UX 구성 요소는 Microsoft 365 Copilot이 대화에 렌더링하는 SPFx 구성 요소입니다. 선언적 에이전트가 텍스트로 답하는 대신 이를 열고, 구성 요소는 사용자의 로그인 정보를 이용해 기준 시스템에서 작업을 수행합니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-ux-components-servicenow/pattern.png' | relative_url }}" alt="패턴 다이어그램: 사용자가 선언적 에이전트에 요청하면 SharePoint가 호스팅하는 Copilot UX 구성 요소가 열립니다. 구성 요소는 Copilot 커넥터 인덱스에서 항목을 찾고 사용자가 제출한 후 로그인한 사용자로 기준 시스템에서 작업합니다." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>패턴: Copilot 커넥터로 찾고 Copilot UX 구성 요소로 작업합니다.</figcaption>
</figure>

여기에는 ServiceNow에만 한정되는 부분이 없습니다. Copilot 커넥터와 API가 있는 모든 시스템에서 같은 방식을 사용할 수 있습니다.

## 동작 살펴보기

프로젝트 관리자가 고객 데모를 위해 짧은 제품 동영상을 편집해야 합니다. 회사에서 어떤 도구를 제공하는지 모르기 때문에 에이전트에 요청합니다. *"동영상 편집에 사용할 수 있는 소프트웨어 목록을 찾아줘."*

1. **검색.** 가장 적합한 결과(Camtasia, Adobe Creative Cloud, Snagit)가 각각 **Select** 버튼과 함께 채팅의 그리드에 표시됩니다. 아직 ServiceNow에서 변경된 것은 없습니다.
2. **선택.** Camtasia를 선택하면 해당 항목의 ServiceNow 변수에서 생성된 요청 양식이 나타납니다.
3. **작성.** 양식을 작성합니다. **Submit**을 누를 수 있도록 하기 전에 필수 필드를 확인합니다.
4. **제출.** ServiceNow의 요청 링크가 포함된 요청 번호를 받으며, 본인이 요청자로 기록됩니다.
5. **다시 검색.** UI에 검색창이 남아 있으므로 처음부터 다시 시작하지 않고 다른 항목을 찾을 수 있습니다.

<video controls muted playsinline poster="https://microsoft.github.io/mcscatblog/assets/posts/copilot-ux-components-servicenow/servicenow-catalog-demo-poster.jpg" title="Copilot UX 구성 요소 시연: 그리드, 생성된 요청 양식, 제출 및 ServiceNow의 요청">
  <source src="https://microsoft.github.io/mcscatblog/assets/posts/copilot-ux-components-servicenow/servicenow-catalog-demo.mp4" type="video/mp4">
  <a href="https://microsoft.github.io/mcscatblog/assets/posts/copilot-ux-components-servicenow/servicenow-catalog-demo.mp4">Copilot UX 구성 요소 시연: 그리드, 생성된 요청 양식, 제출 및 ServiceNow의 요청</a>
</video>

## 내부 동작: ServiceNow 예제

이 섹션은 직접 구축하려는 독자를 위한 것입니다. 솔루션은 다섯 가지 구성 요소로 이루어집니다.

- **Copilot 커넥터(동기화):** [ServiceNow Catalog 커넥터](https://learn.microsoft.com/microsoft-365/copilot/connectors/servicenow-catalog-overview)가 카탈로그 항목을 Microsoft 365에 인덱싱합니다.
- **프로 코드 선언적 에이전트:** 호출하는 UI가 같은 패키지에 포함되어야 하므로 Agent Builder가 아닌 SPFx 프로젝트에서 정의한 [선언적 에이전트](https://learn.microsoft.com/microsoft-365-copilot/extensibility/overview-declarative-agent)입니다. 선언적 에이전트 확장이 처음이라면 [선언적 에이전트의 사용자 지정 API와 MCP에 대한 이 연습](https://microsoft.github.io/mcscatblog/posts/custom-api-and-mcp-in-declarative-agents/)이 좋은 입문 자료입니다.
- **Copilot UX 구성 요소:** 그리드, 양식, 확인 화면과 에이전트가 호출하는 도구입니다.
- **Microsoft 365 Copilot Retrieval API:** Copilot이 사용하는 것과 동일한 인덱스에서 [의미 기반 검색](https://learn.microsoft.com/microsoft-365/copilot/extensibility/api/ai-services/retrieval/overview)을 수행하고 구조화된 결과를 반환합니다.
- **ServiceNow가 신뢰하는 Microsoft Entra ID:** 구성 요소는 사용자의 토큰으로 [Entra ID로 보호되는 API를 호출](https://learn.microsoft.com/sharepoint/dev/spfx/use-aadhttpclient)합니다. 샘플의 [ServiceNow 구성](https://github.com/microsoft/CopilotStudioSamples/tree/main/extensibility/copilot-ux-components/servicenow-catalog-copilot-sample#3-configure-servicenow) 단계에서 설명하듯 ServiceNow는 이 토큰을 받아 자체 사용자에 매핑하도록 구성됩니다.

연결 방식은 다음과 같습니다. 경로 ①은 Microsoft Graph를 통한 읽기 전용 검색입니다. 경로 ②와 ③은 사용자가 클릭한 후에만 실행됩니다. 구성 요소는 사용자의 토큰으로 ServiceNow Service Catalog API를 직접 호출하여 먼저 항목의 양식 정의를 불러온 다음 요청을 제출합니다.

<figure class="screenshot">
  <a href="{{ '/assets/catblog/copilot-ux-components-servicenow/architecture-servicenow.png' | relative_url }}"><img src="{{ '/assets/catblog/copilot-ux-components-servicenow/architecture-servicenow.png' | relative_url }}" alt="세 영역에 걸친 상세 아키텍처: 선언적 에이전트와 Copilot UX 구성 요소를 포함해 Microsoft 365 Copilot을 실행하는 사용자 브라우저, SharePoint App Catalog와 Microsoft Entra ID, Microsoft Graph Retrieval API, Copilot 커넥터 인덱스를 포함하는 Microsoft 365, Entra ID OIDC 신뢰와 CORS 규칙, REST API, 카탈로그 항목 및 요청을 포함하는 ServiceNow 인스턴스." loading="lazy" onerror="this.style.display='none';this.closest('figure').classList.add('pending')"></a>
  <figcaption>엔드포인트, 권한 및 ServiceNow 구성을 포함한 ServiceNow 아키텍처입니다. 이미지를 선택하면 확대됩니다.</figcaption>
</figure>

## 코드 가져오기

전체 솔루션은 Copilot Studio Samples 리포지토리에서 [Microsoft 365 Copilot의 ServiceNow 카탈로그](https://github.com/microsoft/CopilotStudioSamples/tree/main/extensibility/copilot-ux-components/servicenow-catalog-copilot-sample) 샘플로 제공됩니다. Copilot UX 구성 요소와 선언적 에이전트가 포함된 SPFx 프로젝트, Entra ID 앱을 등록하고 ServiceNow를 구성하는 PowerShell 스크립트가 들어 있습니다. 이 샘플은 학습 및 데모용이므로 프로덕션에서 사용하기 전에 보안, 오류 처리 및 지원 요구 사항을 검토하세요.

## 설계 결정

### 검색을 위한 동기화된 커넥터

이 샘플은 동기화된 커넥터와 Microsoft 365 Copilot Retrieval API를 사용하므로 검색이 Microsoft 365 내에서 실행됩니다. 의미를 기준으로 카탈로그 항목을 찾고 항목 식별 정보를 구성 요소용 데이터로 반환합니다. 더 단순한 방식이며, 우리가 테스트한 방식이고, ServiceNow뿐 아니라 모든 동기화된 Copilot 커넥터와 함께 작동합니다.

또 다른 방법은 ServiceNow의 [서비스 카탈로그용 AI Search](https://www.servicenow.com/docs/r/servicenow-platform/service-catalog/config-ai-search-cat.html)를 [MCP 도구로 노출](https://www.servicenow.com/community/servicenow-otto-articles/turn-ai-search-into-an-mcp-tool-your-external-agents-can-call/ta-p/3605849)하여 사용하는 [페더레이션 커넥터](https://learn.microsoft.com/microsoft-365/copilot/connectors/federated-connectors-overview)입니다. 이 방식은 요청할 때마다 ServiceNow에서 실시간 결과와 권한 검사를 제공하지만 ServiceNow AI Search 및 MCP 설정에 의존하며 MCP 서버를 호출할 때마다 ServiceNow AI 사용량(assists)을 소비합니다. 다른 데이터 원본에는 이에 상응하는 검색 도구가 없을 수도 있습니다. 이 방식은 테스트하지 않았습니다.

데모 커넥터는 모든 사용자에게 표시됩니다. 프로덕션에서는 **Only people with access to this data source**로 설정하세요. ServiceNow Catalog 커넥터는 [전체 크롤링 중 사용자 조건과 ID 변경 사항을 동기화합니다](https://learn.microsoft.com/microsoft-365/copilot/connectors/servicenow-catalog-overview).

### 구성 요소 내부의 검색

에이전트는 구성 요소에 짧은 자연어 쿼리를 전달합니다. 자체 지식에서 명확하게 일치하는 항목이 정확히 하나 반환되는 경우에만 항목 ID도 전달할 수 있으며, 구성 요소는 올바른 형식의 ID만 허용합니다. 그런 다음 구성 요소가 직접 검색을 실행하고 그리드와 양식에 사용할 구조화된 결과를 가져옵니다.

UI에서 양식을 불러오고 요청을 제출하려면 정확한 항목 식별 정보가 필요하기 때문에 이처럼 역할을 나누었습니다. Retrieval API에서 데이터를 가져오면 모델이 답변에서 ID를 복사하는 데 의존하지 않아도 되고 Copilot의 응답도 짧게 유지됩니다. 대신 Copilot 자체의 그라운딩과 별도로 두 번째 검색이 이루어지므로 그리드와 Copilot의 텍스트가 가끔 다를 수 있습니다. 에이전트 지침은 그리드를 열 때 항목을 텍스트로 나열하지 않도록 하여 이를 처리합니다.

### ServiceNow 변수에서 생성하는 양식

별도의 화면 없이 각 항목의 양식을 지원하기 위해 구성 요소는 ServiceNow API가 반환한 항목의 변수로 양식을 구성합니다. 텍스트, 숫자, 선택, 라디오, 확인란, 날짜 및 참조 필드와 같은 일반적인 형식을 지원합니다. 처리할 수 없는 경우(지원하지 않는 필수 변수, 필수 첨부 파일 또는 주문할 수 없는 항목)에는 대신 ServiceNow 포털의 해당 항목 링크를 표시합니다. ServiceNow UI 정책, 클라이언트 스크립트 또는 종속 필드 동작은 재현하지 않습니다.

### UI에서만 제출

에이전트의 유일한 도구는 구성 요소를 엽니다. 모델이 호출하는 제출 도구는 없으므로 사용자가 **Submit**을 클릭할 때만 요청이 ServiceNow에 전송됩니다. ServiceNow는 암호가 아닌 수명이 짧은 사용자 토큰을 받고 모든 호출에 해당 사용자의 권한을 적용합니다. 다른 에이전트 작업에서 사람의 승인을 받는 방법은 [이 human-in-the-loop 패턴](https://microsoft.github.io/mcscatblog/posts/human-in-the-loop-custom-connector/)을 참조하세요.

### 사용자에게 보이는 내용을 Copilot에 알리기

구성 요소가 현재 상태(결과, 선택한 항목, 요청 번호)를 Copilot과 [공유](https://learn.microsoft.com/sharepoint/dev/spfx/copilot/provide-context-to-copilot)하므로 *"이 옵션들을 비교해줘"* 같은 후속 질문을 같은 대화에서 할 수 있습니다.

## 필수 구성 요소 및 라이선스

- **라이선스:** Copilot Workbench에서 테스트하는 경우를 포함하여 모든 사용자, 개발자 및 테스터에게 Microsoft 365 Copilot 라이선스가 필요합니다. Copilot UX 구성 요소에는 사용량 기반 요금이 없고, Retrieval API는 [Copilot 라이선스 사용자에게 포함](https://learn.microsoft.com/microsoft-365/copilot/extensibility/api/ai-services/retrieval/overview#licensing)되며, 동기화된 커넥터 인덱싱에도 추가 비용이 없습니다. [Copilot UX 구성 요소 제공 여부](https://learn.microsoft.com/sharepoint/dev/spfx/copilot/overview-copilot-apps)와 [커넥터 필수 구성 요소](https://learn.microsoft.com/microsoft-365/copilot/connectors/prerequisites)를 참조하세요.
- **클라이언트:** 지원되는 브라우저 또는 데스크톱 클라이언트의 Copilot. Teams 모바일을 포함한 iOS 및 Android는 일반 공급 시점에 지원되지 않습니다.
- **Microsoft 365 관리자:** SharePoint App Catalog에 패키지를 배포하고 API 권한을 승인할 수 있는 관리자, 커넥터를 배포할 AI Administrator, 사용자에게 에이전트를 제공할 관리자가 필요합니다.
- **Entra ID:** ServiceNow를 위한 범위를 노출하는 앱 등록이 필요합니다.
- **ServiceNow:** Entra ID(OIDC) 신뢰와 CORS 규칙을 구성할 관리자 액세스 권한이 필요합니다. 각 사용자의 Entra ID ID는 해당 ServiceNow 사용자에 매핑되어야 합니다. 이 설정에서는 이메일로 일치시켰습니다.

> **권한은 테넌트 전체에 적용됩니다.** SPFx 솔루션에 대해 승인된 API 권한(여기서는 Retrieval API의 `ExternalItem.Read.All` 및 ServiceNow 범위)은 테넌트의 모든 SPFx 솔루션에 적용되므로 보안 팀과 함께 검토하세요.

## 다른 선택지: MCP Apps

Microsoft 365 Copilot은 MCP 서버가 제공하는 대화형 UI인 [MCP Apps](https://learn.microsoft.com/microsoft-365-copilot/extensibility/plugin-mcp-apps)도 렌더링합니다. Copilot이 여전히 대화를 실행하고 에이전트의 지침을 따릅니다. 차이는 서버와 도구, UI가 어디에 있는지입니다.

- **ServiceNow 호스팅.** ServiceNow의 MCP Server Console은 [MCP 앱을 도구에 연결](https://www.servicenow.com/docs/r/intelligent-experiences/create-an-mcp-app.html)할 수 있습니다([시작하기](https://www.servicenow.com/community/servicenow-otto-articles/getting-started-with-mcp-apps-in-mcp-server-console/ta-p/3581618)). 직접 호스팅할 서버는 없지만 도구와 UI는 ServiceNow에서 구축 및 관리하며, [ServiceNow Otto 개요](https://www.servicenow.com/content/dam/servicenow-assets/public/en-us/doc-type/legal/servicenow-otto-overview.pdf)에 명시된 대로 ServiceNow MCP Server를 호출하면 ServiceNow AI 사용 단위(assists)가 소비됩니다. 사용 가능한 도구가 검색, 양식 및 제출의 전체 경험을 지원하는지는 확인하지 않았습니다.
- **직접 호스팅.** ServiceNow 인증을 처리하는 자체 MCP 서버를 구축하고 호스팅하며 비용을 부담합니다. 도구와 UI를 직접 제어하며 같은 UI를 [Copilot Studio](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/mcp-apps)를 포함한 다른 MCP Apps 호스트에서도 사용할 수 있습니다.

반면 Copilot UX 구성 요소는 SharePoint가 UI를 호스팅하므로 실행할 MCP 서버가 없습니다. MCP의 더 폭넓은 장단점은 [MCP 서버와 커넥터 비교](https://microsoft.github.io/mcscatblog/posts/compare-mcp-servers-pp-connectors/)를 참조하세요.

## 참고 자료

- [첫 번째 Copilot UX 구성 요소 빌드](https://learn.microsoft.com/sharepoint/dev/spfx/copilot/get-started/build-your-first-copilot-app)
- [Copilot UX 구성 요소에서 데이터 액세스](https://learn.microsoft.com/sharepoint/dev/spfx/copilot/access-data)
- [구성 요소에서 Copilot에 컨텍스트 제공](https://learn.microsoft.com/sharepoint/dev/spfx/copilot/provide-context-to-copilot)
- [SPFx에서 Entra ID로 보호되는 API에 연결](https://learn.microsoft.com/sharepoint/dev/spfx/use-aadhttpclient)
- [Copilot 커넥터 필수 구성 요소 및 라이선스](https://learn.microsoft.com/microsoft-365/copilot/connectors/prerequisites)

인사, 시설, 재무 및 액세스 요청도 모두 같은 패턴에 적합합니다. 즉, 필요한 것을 찾는 것보다 설명하는 것이 더 쉬운 모든 곳에 적용할 수 있습니다. 어떤 프로세스를 Copilot 채팅에 가장 먼저 도입하시겠습니까? 댓글로 알려주세요.
