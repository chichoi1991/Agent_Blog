---
layout: "chapter"
date: 2026-12-03
title: "Copilot UX 구성 요소로 Microsoft 365 Copilot에서 ServiceNow 카탈로그 항목 검색 및 요청하기"
short_title: "Copilot에서 ServiceNow 카탈로그 사용"
description: "사용자가 필요한 것을 설명해 ServiceNow 카탈로그 항목을 찾고 Microsoft 365 Copilot에서 요청 양식을 작성해 제출하도록 하는 방법을 소개함."
order: 28
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/copilot-ux-components-servicenow/"
source_author: "suparna-banerjee23"
source_published: "2026-12-03"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/copilot-ux-components-servicenow/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/) (Microsoft Copilot Studio CAT)의 suparna-banerjee23(@suparna-banerjee23)이 작성한 원문 [Search and Request ServiceNow Catalog Items Inside Microsoft 365 Copilot with Copilot UX Components](https://microsoft.github.io/mcscatblog/posts/copilot-ux-components-servicenow/)(2026-12-03)을 한글로 옮긴 것임. 원문 표현이 우선함.
</div>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-ux-components-servicenow/header.png' | relative_url }}" alt="Microsoft 365 Copilot 채팅에서 ServiceNow 카탈로그 검색, 결과 그리드, 요청 양식, 제출된 요청을 보여주는 화면" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
</figure>

IT 서비스 카탈로그에는 수백 개의 항목이 있고, 각각 별도의 요청 양식이 있음. 사용자는 제품 이름을 모르는 경우가 많음. 대신 무엇을 하려는지는 알고 있음. *"짧은 동영상을 편집해야 해요."* [Copilot 커넥터](https://learn.microsoft.com/microsoft-365/copilot/connectors/overview)를 사용하면 사용자가 제품 이름을 말하지 않아도 Microsoft 365 Copilot이 의미를 바탕으로 적합한 항목을 찾을 수 있음. 하지만 요청하려면 항목을 선택하고 양식을 작성해야 하므로 텍스트 답변만으로는 부족함.

이 간극을 메우는 한 가지 방법은 SharePoint Framework(SPFx) 1.24부터 일반 공급된 [Copilot UX 구성 요소](https://learn.microsoft.com/sharepoint/dev/spfx/copilot/overview-copilot-apps)를 사용하는 것임. 검색 결과는 채팅에 그리드로 표시되고, 선택한 항목의 ServiceNow 정의에서 생성한 요청 양식도 같은 대화 안에서 열고 제출할 수 있음. 이때 로그인한 사용자의 권한으로 처리함. **구성 요소는 SharePoint에서 호스팅하므로 별도 호스트를 프로비저닝할 필요가 없음.** MCP Apps 같은 다른 접근 방식은 글 끝에서 다룸.

> 2026년 11월 기준 내용임. 제품은 빠르게 바뀌므로 현재 기능 및 라이선스는 링크된 설명서에서 확인해야 함.

## 솔루션이 충족해야 할 요구 사항

- **설명을 카탈로그 항목으로 변환함.** "동영상을 편집하고 싶음"이라는 요청을 사용자가 선택할 수 있는 식별 가능한 ServiceNow 항목 몇 개로 바꿔야 함.
- **항목마다 화면을 하드코딩하지 않고 각 항목의 양식을 지원함.** 카탈로그 항목마다 필드가 다르고 새 항목도 계속 추가됨.
- **실제 사용자로 요청을 실행함.** ServiceNow가 해당 사용자의 액세스 권한을 적용하고 요청자로 기록해야 함.
- **쓰기 작업은 항상 사용자가 제어하도록 함.** 사용자가 직접 선택하지 않는 한 ServiceNow에 아무것도 제출하지 않음.

## 솔루션 작동 방식

두 가지 기능이 함께 작동함.

- **동기화된 커넥터 인덱스에서 의미 기반 검색을 수행함.** 커넥터가 카탈로그 항목을 Microsoft 365에 인덱싱함. 그런 다음 구성 요소가 의미를 기준으로 인덱스를 검색해 관련 항목과 ServiceNow 항목을 식별하는 메타데이터를 가져옴. 이를 이용해 그리드를 표시하고 선택한 항목의 양식을 불러옴.
- **채팅 안에 대화형 UI를 제공함.** Copilot UX 구성 요소는 Microsoft 365 Copilot이 대화에 렌더링하는 SPFx 구성 요소임. 선언형 에이전트가 텍스트로 답하는 대신 구성 요소를 열고, 구성 요소는 사용자의 로그인 정보를 이용해 레코드 시스템에서 작업함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-ux-components-servicenow/pattern.png' | relative_url }}" alt="패턴 다이어그램: 사용자가 선언형 에이전트에 요청하면 SharePoint에서 호스팅하는 Copilot UX 구성 요소가 열림. 구성 요소는 Copilot 커넥터 인덱스에서 항목을 찾고 제출 후 로그인한 사용자로 레코드 시스템에서 작업함." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>패턴: Copilot 커넥터로 찾고 Copilot UX 구성 요소로 작업함.</figcaption>
</figure>

이 방식은 ServiceNow에만 해당하지 않음. Copilot 커넥터와 API가 있는 시스템이라면 어디든 같은 형태로 구현할 수 있음.

## 실제 작동 모습

프로젝트 관리자가 고객 데모에 사용할 짧은 제품 동영상을 편집해야 함. 회사에서 어떤 도구를 제공하는지 모르므로 에이전트에게 이렇게 요청함. *"동영상 편집에 사용할 수 있는 소프트웨어 목록을 찾아줘."*

1. **검색함.** 채팅에 가장 적합한 결과(Camtasia, Adobe Creative Cloud, Snagit)가 그리드로 표시되고 각 항목에 **Select** 버튼이 있음. 아직 ServiceNow에서는 아무것도 변경되지 않음.
2. **선택함.** Camtasia를 선택하면 해당 항목의 ServiceNow 변수에서 생성된 요청 양식이 표시됨.
3. **작성함.** 양식을 작성함. 필수 필드를 확인한 뒤에만 **Submit**을 사용할 수 있음.
4. **제출함.** 요청 번호와 ServiceNow 요청 링크를 받으며 요청자는 해당 사용자로 기록됨.
5. **다시 검색함.** 검색창이 UI에 계속 표시되므로 처음부터 다시 시작하지 않고 다른 항목을 찾을 수 있음.

<video controls preload="metadata" poster="https://microsoft.github.io/mcscatblog/assets/posts/copilot-ux-components-servicenow/servicenow-catalog-demo-poster.jpg" title="Copilot UX 구성 요소 작동 영상: 그리드, 생성된 요청 양식, 제출, ServiceNow에 기록된 요청">
  <source src="https://microsoft.github.io/mcscatblog/assets/posts/copilot-ux-components-servicenow/servicenow-catalog-demo.mp4" type="video/mp4">
  브라우저에서 동영상을 재생할 수 없음. <a href="https://microsoft.github.io/mcscatblog/assets/posts/copilot-ux-components-servicenow/servicenow-catalog-demo.mp4">데모 동영상 보기</a>
</video>

## 내부 구조: ServiceNow 예제

직접 구현하려는 독자를 위한 내용임. 솔루션은 다섯 가지 구성 요소로 이뤄짐.

- **Copilot 커넥터(동기화됨):** [ServiceNow Catalog 커넥터](https://learn.microsoft.com/microsoft-365/copilot/connectors/servicenow-catalog-overview)가 카탈로그 항목을 Microsoft 365에 인덱싱함.
- **프로 코드 선언형 에이전트:** 호출 대상 UI도 같은 패키지에 포함해야 하므로 Agent Builder가 아닌 SPFx 프로젝트에서 [선언형 에이전트](https://learn.microsoft.com/microsoft-365-copilot/extensibility/overview-declarative-agent)를 정의함. 선언형 에이전트 확장이 처음이라면 [선언형 에이전트에서 사용자 지정 API와 MCP를 사용하는 안내](https://microsoft.github.io/mcscatblog/posts/custom-api-and-mcp-in-declarative-agents/)가 좋은 입문 자료임.
- **Copilot UX 구성 요소:** 그리드, 양식, 확인 화면과 에이전트가 호출하는 도구를 포함함.
- **Microsoft 365 Copilot Retrieval API:** Copilot이 사용하는 것과 동일한 인덱스를 대상으로 [의미 기반 검색](https://learn.microsoft.com/microsoft-365/copilot/extensibility/api/ai-services/retrieval/overview)을 수행하고 구조화된 결과를 반환함.
- **ServiceNow가 신뢰하는 Microsoft Entra ID:** 구성 요소가 사용자 토큰으로 [Entra ID 보안 API를 호출](https://learn.microsoft.com/sharepoint/dev/spfx/use-aadhttpclient)함. 예제의 [ServiceNow 구성](https://github.com/microsoft/CopilotStudioSamples/tree/main/extensibility/copilot-ux-components/servicenow-catalog-copilot-sample#3-configure-servicenow) 단계처럼 ServiceNow가 토큰을 수락하고 자체 사용자 계정에 연결하도록 구성함.

각 요소는 다음과 같이 연결됨. 경로 ①은 Microsoft Graph를 통한 읽기 전용 검색임. 경로 ②와 ③은 사용자가 클릭한 뒤에만 실행됨. 구성 요소는 사용자의 토큰으로 ServiceNow Service Catalog API를 직접 호출해 먼저 항목의 양식 정의를 불러온 다음 요청을 제출함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-ux-components-servicenow/architecture-servicenow.png' | relative_url }}" alt="사용자 브라우저의 Microsoft 365 Copilot, 선언형 에이전트 및 구성 요소, SharePoint 앱 카탈로그와 Entra ID 및 Graph Retrieval API와 커넥터 인덱스를 포함하는 Microsoft 365, OIDC 신뢰·CORS·REST API·카탈로그 항목·요청을 포함하는 ServiceNow 인스턴스로 구성된 상세 아키텍처" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>엔드포인트, 권한, ServiceNow 구성을 포함한 ServiceNow 아키텍처임. 이미지를 선택하면 확대해 볼 수 있음.</figcaption>
</figure>

## 코드 가져오기

전체 솔루션은 Copilot Studio Samples 리포지토리의 샘플인 [Microsoft 365 Copilot에서 ServiceNow 카탈로그 사용](https://github.com/microsoft/CopilotStudioSamples/tree/main/extensibility/copilot-ux-components/servicenow-catalog-copilot-sample)에서 확인할 수 있음. Copilot UX 구성 요소와 선언형 에이전트가 포함된 SPFx 프로젝트뿐 아니라 Entra ID 앱 등록과 ServiceNow 구성을 위한 PowerShell 스크립트도 포함됨. 이 샘플은 학습 및 데모용이므로 프로덕션에서 사용하기 전에 보안, 오류 처리, 지원 요구 사항을 검토해야 함.

## 설계 결정

### 검색에 동기화된 커넥터 사용

이 샘플에서는 동기화된 커넥터와 Microsoft 365 Copilot Retrieval API를 사용하므로 검색이 Microsoft 365 안에서 실행됨. 의미를 기준으로 카탈로그 항목을 찾고 구성 요소가 쓸 수 있도록 항목 식별자를 데이터로 반환함. 이 방식이 더 간단하고, 직접 테스트한 방식이며, ServiceNow뿐 아니라 어떤 동기화 Copilot 커넥터에도 적용할 수 있음.

[페더레이션 커넥터](https://learn.microsoft.com/microsoft-365/copilot/connectors/federated-connectors-overview)도 선택할 수 있음. ServiceNow [서비스 카탈로그용 AI Search](https://www.servicenow.com/docs/r/servicenow-platform/service-catalog/config-ai-search-cat.html)를 [MCP 도구로 노출](https://www.servicenow.com/community/servicenow-otto-articles/turn-ai-search-into-an-mcp-tool-your-external-agents-can-call/ta-p/3605849)하는 방식임. 매 요청마다 ServiceNow에서 실시간 결과와 권한 확인을 제공하지만 ServiceNow AI Search와 MCP 설정이 필요하고 MCP 서버를 호출할 때마다 ServiceNow AI 사용량(assist)이 소비됨. 다른 데이터 원본에는 이에 상응하는 검색 도구가 없을 수도 있음. 이 방식은 아직 테스트하지 않았음.

데모 커넥터는 모든 사용자에게 표시됨. 프로덕션에서는 **Only people with access to this data source**로 설정해야 함. ServiceNow Catalog 커넥터는 전체 크롤링 중 [사용자 조건과 ID 변경 사항을 동기화](https://learn.microsoft.com/microsoft-365/copilot/connectors/servicenow-catalog-overview)함.

### 구성 요소 내부에서 검색

에이전트는 짧은 자연어 쿼리를 구성 요소에 전달함. 항목 ID도 전달할 수 있지만 자체 지식에서 명확히 일치하는 항목이 정확히 하나만 반환된 경우에 한하며, 구성 요소는 형식이 올바른 ID만 수락함. 그런 다음 구성 요소가 직접 검색을 실행하고 그리드와 양식에 사용할 구조화된 결과를 가져옴.

UI에서 양식을 불러오고 요청을 제출하려면 정확한 항목 ID가 필요하므로 이렇게 역할을 나눴음. Retrieval API에서 데이터를 받아오면 모델이 답변에서 ID를 복사하는 데 의존하지 않아도 되고 Copilot의 응답도 짧게 유지할 수 있음. 단점은 Copilot 자체의 그라운딩과 별도로 검색을 한 번 더 수행한다는 점임. 따라서 그리드와 Copilot 텍스트가 가끔 다를 수 있음. 에이전트 지침은 그리드를 열 때 텍스트로 항목을 나열하지 않도록 해 이 문제를 처리함.

### ServiceNow 변수에서 양식 생성

항목마다 별도의 화면을 만들지 않으면서 각 항목의 양식을 지원하도록 구성 요소가 ServiceNow API에서 반환한 변수로 양식을 구성함. 텍스트, 숫자, 선택, 라디오, 확인란, 날짜, 참조 필드 등 일반적인 유형을 지원함. 처리할 수 없는 항목(지원하지 않는 필수 변수, 필수 첨부 파일 또는 주문할 수 없는 항목)이 있으면 ServiceNow 포털의 해당 항목으로 연결하는 링크를 표시함. ServiceNow UI 정책, 클라이언트 스크립트, 종속 필드 동작은 재현하지 않음.

### UI에서만 제출

에이전트가 사용하는 유일한 도구는 구성 요소를 여는 도구임. 모델이 호출하는 제출 도구는 없으므로 사용자가 **Submit**을 클릭할 때만 ServiceNow로 요청을 보냄. ServiceNow에는 비밀번호가 아니라 수명이 짧은 사용자 토큰을 전달하고, 모든 호출에 해당 사용자의 권한이 적용됨. 다른 에이전트 작업에 사람의 승인을 적용하는 방법은 [사람이 개입하는 패턴](https://microsoft.github.io/mcscatblog/posts/human-in-the-loop-custom-connector/) 참고.

### 사용자에게 보이는 내용을 Copilot에 전달

구성 요소는 현재 상태(검색 결과, 선택한 항목, 요청 번호)를 [Copilot과 공유](https://learn.microsoft.com/sharepoint/dev/spfx/copilot/provide-context-to-copilot)함. 따라서 *"이 옵션들을 비교해줘"* 같은 후속 질문도 같은 대화 안에서 처리할 수 있음.

## 사전 요구 사항 및 라이선스

- **라이선스:** Copilot Workbench 테스트를 포함해 모든 사용자, 개발자, 테스터에게 Microsoft 365 Copilot 라이선스가 필요함. Copilot UX 구성 요소에는 사용량 기반 요금이 없고, Retrieval API는 [Copilot 라이선스 사용자에게 포함](https://learn.microsoft.com/microsoft-365/copilot/extensibility/api/ai-services/retrieval/overview#licensing)되며, 동기화 커넥터 인덱싱에도 추가 비용이 없음. [Copilot UX 구성 요소 사용 가능 여부](https://learn.microsoft.com/sharepoint/dev/spfx/copilot/overview-copilot-apps)와 [커넥터 사전 요구 사항](https://learn.microsoft.com/microsoft-365/copilot/connectors/prerequisites)을 확인해야 함.
- **클라이언트:** 지원되는 브라우저 또는 데스크톱 클라이언트의 Copilot이 필요함. 정식 출시 시점에는 Teams 모바일을 포함한 iOS 및 Android가 지원되지 않음.
- **Microsoft 365 관리자:** SharePoint 앱 카탈로그에 패키지를 배포하고 API 권한을 승인할 관리자, 커넥터를 배포할 AI Administrator, 에이전트를 사용자에게 제공할 관리자가 필요함.
- **Entra ID:** ServiceNow용 범위를 노출하는 앱 등록이 필요함.
- **ServiceNow:** Entra ID(OIDC) 신뢰 및 CORS 규칙을 구성할 관리자 액세스가 필요함. 각 사용자의 Entra ID ID를 ServiceNow 사용자에 연결해야 함. 이 설정에서는 이메일을 기준으로 연결했음.

> **권한은 테넌트 전체에 적용됨.** SPFx 솔루션에 승인된 API 권한(여기서는 Retrieval API의 `ExternalItem.Read.All` 및 ServiceNow 범위)은 테넌트의 모든 SPFx 솔루션에 적용됨. 보안 팀과 함께 검토해야 함.

## 다른 선택지: MCP Apps

Microsoft 365 Copilot은 MCP 서버가 제공하는 대화형 UI인 [MCP Apps](https://learn.microsoft.com/microsoft-365-copilot/extensibility/plugin-mcp-apps)도 렌더링함. 대화 실행과 에이전트 지침 준수는 여전히 Copilot이 담당함. 달라지는 점은 서버, 도구, UI가 어디에 있는지임.

- **ServiceNow 호스팅.** ServiceNow MCP Server Console에서 [MCP 앱을 도구에 연결](https://www.servicenow.com/docs/r/intelligent-experiences/create-an-mcp-app.html)할 수 있음([시작 안내](https://www.servicenow.com/community/servicenow-otto-articles/getting-started-with-mcp-apps-in-mcp-server-console/ta-p/3581618)). 직접 호스팅할 서버는 없지만 도구와 UI를 ServiceNow에서 만들고 관리함. ServiceNow MCP Server 호출은 [ServiceNow Otto 개요](https://www.servicenow.com/content/dam/servicenow-assets/public/en-us/doc-type/legal/servicenow-otto-overview.pdf)에 안내된 대로 ServiceNow AI 사용량 단위(assist)를 소비함. 제공되는 도구가 검색, 양식, 제출 전체 경험을 지원하는지는 검증하지 않았음.
- **직접 호스팅.** ServiceNow 인증을 처리하는 자체 MCP 서버를 만들고 호스팅하며 비용을 부담함. 도구와 UI를 직접 제어할 수 있고, 같은 UI를 [Copilot Studio](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/mcp-apps) 등 다른 MCP Apps 호스트에서도 사용할 수 있음.

반면 Copilot UX 구성 요소에서는 SharePoint가 UI를 호스팅하므로 실행할 MCP 서버가 없음. MCP를 더 폭넓게 비교하려면 [MCP 서버와 커넥터 비교](https://microsoft.github.io/mcscatblog/posts/compare-mcp-servers-pp-connectors/) 참고.

## 참고 자료

- [첫 Copilot UX 구성 요소 빌드](https://learn.microsoft.com/sharepoint/dev/spfx/copilot/get-started/build-your-first-copilot-app)
- [Copilot UX 구성 요소에서 데이터 액세스](https://learn.microsoft.com/sharepoint/dev/spfx/copilot/access-data)
- [구성 요소의 컨텍스트를 Copilot에 제공](https://learn.microsoft.com/sharepoint/dev/spfx/copilot/provide-context-to-copilot)
- [SPFx에서 Entra ID 보안 API에 연결](https://learn.microsoft.com/sharepoint/dev/spfx/use-aadhttpclient)
- [Copilot 커넥터 사전 요구 사항 및 라이선스](https://learn.microsoft.com/microsoft-365/copilot/connectors/prerequisites)

HR, 시설, 재무, 액세스 요청 모두 같은 패턴에 적합함. 사람들이 필요한 것을 찾는 것보다 설명하는 편이 쉬운 모든 업무에 적용할 수 있음. 가장 먼저 Copilot 채팅으로 가져오고 싶은 업무는 무엇인가? 댓글로 의견을 들려주기 바람.
