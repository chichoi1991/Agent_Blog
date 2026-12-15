---
layout: "chapter"
date: 2026-11-21
title: "Copilot & Agents Bootcamp 살펴보기: 모든 세션과 실습을 직접 진행하는 방법"
short_title: "Copilot & Agents Bootcamp"
description: "새로워진 Copilot & Agents Bootcamp의 Chat-Cowork-Copilot Studio 스토리, 3일 일정과 실습, CAT의 도움을 받아 조직에서 운영하는 방법을 안내함."
order: 26
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/copilot-agents-bootcamp/"
source_author: "chrisgarty"
source_published: "2026-11-21"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/copilot-agents-bootcamp/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/)(Microsoft Copilot Studio CAT)의 chrisgarty(@chrisgarty) 원문 [Inside the Copilot & Agents Bootcamp: Every Session and Lab, Ready for You to Run](https://microsoft.github.io/mcscatblog/posts/copilot-agents-bootcamp/)(2026-11-21)을 한글로 옮긴 것입니다. 원문 표현이 우선합니다.
</div>

사람들은 자주 비슷한 질문을 함. "우리 조직 사람들은 Copilot Chat, Cowork, 에이전트를 사용하고 있습니다. 일부는 프롬프트와 기술을 공유하고, 일부 메이커는 에이전트를 만들고 있습니다. 조직 내 더 많은 사람이 Copilot 생태계의 다양한 기능을 이해하고, 조직 전체가 신뢰하고 활용할 수 있게 하려면 어떻게 해야 할까요?"

이 질문을 바탕으로 지난주 11월 10~12일 애틀랜타에서 [Copilot & Agents Bootcamp](https://microsoft.github.io/mcs-labs/events/architecture-bootcamp/)를 진행했음. Copilot Acceleration Team(CAT)의 동료 AI 아키텍트와 Copilot Agents and Platform Ecosystem(CAPE) 팀 동료도 함께했음. 3일 동안 17개 모듈, 11개 실습을 진행하고 다양한 이야기를 나눴음.

CAT와 CAPE 팀은 여러 지역에서 긴밀히 협력하는 고객을 대상으로 대면 부트캠프를 제공함. 하지만 콘텐츠를 활용하기 위해 비행기를 탈 필요는 없음. 모든 모듈, 슬라이드 자료, 실습이 온라인에 공개되어 있어 원하는 속도로 학습하거나 조직 내 세션을 진행하는 데 활용할 수 있음. 이 글에서는 최근 달라진 내용, 부트캠프의 핵심 흐름, 전체 일정, 배운 내용을 공유하거나 적용하는 데 CAT의 도움이 필요할 때 연락하는 방법을 소개함.

## Architecture Bootcamp에서 Copilot & Agents Bootcamp로

이전에 CAT 부트캠프에 참석했다면 **Copilot Studio Architecture Bootcamp**라는 이름으로 기억할 것임. 새로운 이름인 **Copilot & Agents Bootcamp**는 더 넓어진 범위를 반영함. 여전히 중심에는 Copilot Studio가 있지만, 사용자가 처음부터 Copilot Studio를 사용하는 것은 아님. Copilot Chat으로 시작하고, 점점 Copilot Cowork에서 여러 단계의 작업을 실행하며, 일부는 Copilot Code로 앱을 만듦. 아키텍트가 에이전트를 어디에 둘지 올바르게 판단하려면 전체 환경을 이해해야 함.

새로워진 부트캠프에는 다음 주제의 세션과 실습이 포함됨.

- **Copilot Chat 및 Work IQ:** 웹과 업무 맥락에 기반한 응답, 응답 모드, Researcher, Analyst
- **Copilot Cowork:** 여러 단계의 작업을 위한 기술, 플러그인, 코드
- **Copilot Code:** 간단한 웹 앱을 만들고 게시하기
- **하네스:** Microsoft Copilot 하네스(이전 GitHub Copilot, 즉 GHCP 하네스), Copilot Chat 하네스(선언형 에이전트), Standard 하네스, Customer Conversation 하네스, Microsoft Copilot Managed Runtime에서 실행되는 앱
- **FinOps 및 거버넌스:** 크레딧 사용량 계획, 에이전트 ID, ALM, 평가, Copilot Agent Kit

애틀랜타 부트캠프에 맞춰 기존 세션과 실습을 모두 새로 정비했으며, 스크린샷, 단계, 안내가 현재 제품과 일치하도록 업데이트했음.

## 핵심 흐름: 보조 작업, 반복 가능한 작업, 프로덕션 준비 작업

3일간 계속 돌아온 핵심 아이디어는 *단계적 발전*임. 대부분의 조직에는 이미 각 단계에 있는 사용자가 있음. 특정 작업이 어느 단계에 해당하는지 파악하고 의도적으로 다음 단계로 발전시키는 것이 목표임.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/assisted-repeatable-production.png' | relative_url }}" alt="Copilot Chat 요약, Copilot Cowork가 만든 슬라이드, 기술을 불러오는 Copilot Studio 에이전트를 보여 주는 실습 스크린샷 세 장" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습에서 경험하는 동일한 발전 흐름: 근거 기반 요약을 위한 Copilot Chat, 반복 가능한 결과를 위한 Cowork, 프로덕션 결과물을 위한 Copilot Studio 에이전트</figcaption>
</figure>

**Copilot Chat을 이용한 보조 작업.** 사용자가 질문하면 Copilot은 Work IQ를 통해 웹과 업무 맥락을 바탕으로 응답을 구성하고, 사용자는 실행에 옮길 수 있는 요약을 받음. 빠르고 개인화되어 있지만, 매번 사용자가 적절한 질문을 해야 함. 업무 맥락을 어떻게 가져오고 제어하는지 알고 싶다면 [Work IQ: 사용 방식, 라이선스, 제어](https://microsoft.github.io/mcscatblog/posts/work-iq-context-layer-you-already-have/)를 참고하면 됨.

**Copilot Cowork를 이용한 반복 가능한 작업.** 계정 브리핑을 준비하거나 영업 인사이트를 후속 조치로 바꾸는 등 같은 여러 단계의 작업이 반복된다면 Cowork에서 절차를 기술이나 플러그인으로 패키징할 수 있음. 그러면 매번 같은 방식으로 작업을 실행할 수 있으며, 다른 사람도 동일한 작업을 할 수 있도록 기술이나 플러그인을 공유할 수도 있음.

**Copilot Studio를 이용한 프로덕션 준비 작업.** 결과물이 프로덕션 품질이어야 하고, 팀 전체가 사용하며, 버전 관리와 일괄 업데이트, 거버넌스가 필요하다면 에이전트를 도입할 때임. Copilot Studio는 지침, 기술, 지식, 도구, Hooks, 평가, 워크플로, 수명 주기 관리, 모니터링, 거버넌스를 제공함. 개인 프롬프트를 수십 개 공유하는 대신 하나의 에이전트에서 일관되고 근거에 기반한 동작을 제공할 수 있음.

### 실습도 같은 흐름을 따름

첫째 날과 둘째 날 오전의 진행 흐름은 다음과 같음.

**실습 1**에서는 업로드한 보고서와 회사 정책을 근거로 Copilot Chat 및 Work IQ를 활용해 비즈니스 요약을 준비함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab1-chat-preread.webp' | relative_url }}" alt="세 가지 주요 결과와 인용을 포함한 분기 비즈니스 리뷰 사전 자료를 보여 주는 Copilot Chat 응답" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 1: Copilot Chat에서 출처를 포함해 작성한 비즈니스 리뷰 사전 자료</figcaption>
</figure>

**실습 2**에서는 일반적인 영업 작업에 Copilot Chat, 영업 에이전트, Cowork를 비교하며 적절한 도구를 선택하는 방법을 연습함. 특정 팀을 위한 기술을 묶은 Cowork 플러그인도 사용함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab2-cowork-sales-plugin.webp' | relative_url }}" alt="zava-sales 및 daily-crm-update 기술을 포함한 Zava Sales Cowork 플러그인" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 2: 영업 기술을 패키징해 매번 같은 방식으로 작업을 실행하는 Cowork 플러그인</figcaption>
</figure>

**실습 4**에서는 Cowork 기술을 Copilot Chat 하네스 에이전트(선언형 에이전트)에 업로드함. 반복 가능한 작업을 공유 작업으로 발전시키는 연결 단계임.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab4-upload-skill.webp' | relative_url }}" alt="hotel-operations-briefing 압축 파일이 표시된 Agent Builder의 기술 업로드 대화 상자" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 4: 선언형 에이전트에서 Cowork 기술 재사용</figcaption>
</figure>

**실습 6**에서는 지침과 기술을 함께 활용해 제안 요청서(RFP)에 응답하는 Microsoft Copilot 하네스 에이전트를 구축함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab6-skill-load-trace.webp' | relative_url }}" alt="rfp-response 기술을 불러오는 Microsoft Copilot 하네스 에이전트 활동" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 6: 요청에 맞는 rfp-response 기술을 에이전트가 불러옴</figcaption>
</figure>

기술이 처음이라면 둘째 날 전에 [이제 에이전트도 기술을 사용함](https://microsoft.github.io/mcscatblog/posts/modern-mcs-agent-skills/)을 읽어보면 좋음.

## 3일 전체 일정

각 모듈의 링크에는 슬라이드 자료가 포함된 모듈 페이지가 연결되어 있음. 수준은 100(입문)부터 300(고급)까지임.

### 1일 차: 배경 이해, 시작, 하네스

1일 차에는 전체 맥락을 살펴보고 Copilot 생태계 전반을 빠르게 직접 경험함.

| 세션 | 수준 |
|---------|-------|
| 실습 소개(실습 환경 및 테넌트 설정) | |
| [모듈 1: Microsoft Copilot 에이전트 생태계](https://microsoft.github.io/mcs-labs/modules/agents-workflows-making-them-real-latest/?event=architecture-bootcamp) | 100 |
| [모듈 2: Copilot Chat 및 Work IQ](https://microsoft.github.io/mcs-labs/modules/m365-copilot-latest/?event=architecture-bootcamp) + [실습 1](https://microsoft.github.io/mcs-labs/labs/copilot-chat-workiq/?event=architecture-bootcamp) | 100 |
| [모듈 3: Cowork: 기술, 플러그인, 코드](https://microsoft.github.io/mcs-labs/modules/cowork-latest/?event=architecture-bootcamp) + [실습 2: 인사이트에서 실행까지](https://microsoft.github.io/mcs-labs/labs/cowork-zava-sales/?event=architecture-bootcamp) | 100–200 |
| [실습 3: Copilot Code로 간단한 웹 앱 만들기](https://microsoft.github.io/mcs-labs/labs/copilot-code-web-app/?event=architecture-bootcamp) | 100 |
| [모듈 4: Copilot Chat 하네스: 선언형 에이전트](https://microsoft.github.io/mcs-labs/modules/copilot-harness-latest/?event=architecture-bootcamp) + [실습 4: Cowork 기술 재사용](https://microsoft.github.io/mcs-labs/labs/declarative-agent-skill-reuse/?event=architecture-bootcamp) | 200 |
| [모듈 5: Standard 하네스: 구성 요소 모델](https://microsoft.github.io/mcs-labs/modules/standard-harness/?event=architecture-bootcamp) + [실습 5](https://microsoft.github.io/mcs-labs/labs/standard-harness-components/?event=architecture-bootcamp) | 200 |

실습 3은 특히 인기가 많음. 참석자들은 Copilot Code를 사용해 부트캠프 실습 추적 웹 앱을 직접 만들고 게시한 다음, 후속 프롬프트로 계속 개선함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab3-code-lab-tracker.webp' | relative_url }}" alt="3일 차 일정과 완료된 실습을 표시하는 부트캠프 실습 추적 웹 앱" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 3: Copilot Code로 만들고 게시한 부트캠프 실습 추적 앱</figcaption>
</figure>

### 2일 차: 지식, 도구, 전용 하네스

2일 차에는 Copilot Studio 에이전트의 구성 방식과 각 하네스의 사용 시점을 자세히 살펴봄. 최신 Microsoft Copilot 하네스 기능에 대한 배경은 [새 하네스, 새로운 규칙? CAT가 안내함](https://microsoft.github.io/mcscatblog/posts/new-orchestrator-resources/)을 참고하면 됨.

| 세션 | 수준 |
|---------|-------|
| [모듈 6: 하네스, 오케스트레이션, 구성 요소 모델](https://microsoft.github.io/mcs-labs/modules/harnesses-and-component-models-latest/?event=architecture-bootcamp) | 200 |
| [모듈 7: 심층 살펴보기: 지침과 기술](https://microsoft.github.io/mcs-labs/modules/instructions-and-skills/?event=architecture-bootcamp) + [실습 6](https://microsoft.github.io/mcs-labs/labs/instructions-skills-authoring/?event=architecture-bootcamp) | 300 |
| [모듈 8: 심층 살펴보기: 지식, 도구, Hooks](https://microsoft.github.io/mcs-labs/modules/knowledge-and-tools-deep-dive/?event=architecture-bootcamp) + [실습 7: 여행 정책 에이전트](https://microsoft.github.io/mcs-labs/labs/hooks-knowledge-travel-policy/?event=architecture-bootcamp) | 200–300 |
| [모듈 9: Customer Conversation 하네스](https://microsoft.github.io/mcs-labs/modules/customer-conversation-harness/?event=architecture-bootcamp) + [실습 8](https://microsoft.github.io/mcs-labs/labs/customer-assist-agent/?event=architecture-bootcamp) | 200 |
| [모듈 10: Microsoft Copilot Managed Runtime의 앱](https://microsoft.github.io/mcs-labs/modules/managed-apps/?event=architecture-bootcamp) + [실습 9](https://microsoft.github.io/mcs-labs/labs/managed-apps-build/?event=architecture-bootcamp) | 200 |

실습 7에서는 세션 시작 Hook으로 사용자의 위치에 맞게 응답을 조정함. 선택 확장 과제에서는 도구 실행 전 Hook을 추가해 예약 항공편이 승인된 항공사인지 확인함. 더 알아보려면 [Copilot Studio의 Hooks](https://microsoft.github.io/mcscatblog/posts/hooks-in-copilot-studio/)를 참고하면 됨.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab7-hooks-travel-policy.webp' | relative_url }}" alt="모의 항공편 예약 전에 UserPromptSubmitted 및 PreTool Hooks가 실행된 것을 보여 주는 Travel Policy Agent 응답" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 7: 예약 도구 전에 Hooks가 실행되고 올바른 여행 정책을 인용하는 응답</figcaption>
</figure>

실습 8에서는 고객 대면 시나리오를 다룸. 기본 에이전트가 구체적인 요청을 전문 하위 에이전트에 전달하며, 채팅과 음성으로 모두 테스트할 수 있음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab8-customer-assist-canvas.webp' | relative_url }}" alt="구독 취소 하위 에이전트로 요청을 전달하는 기본 에이전트가 표시된 Customer Conversation 에이전트 캔버스" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 8: 취소 요청을 하위 에이전트로 전달하는 Customer Conversation 에이전트</figcaption>
</figure>

### 3일 차: 워크플로 및 운영

3일 차에는 에이전트 구축에서 운영으로 나아감. 자동화, 통합, 에이전트를 책임감 있게 운영하는 데 필요한 내용을 다룸.

| 세션 | 수준 |
|---------|-------|
| [모듈 11: 워크플로](https://microsoft.github.io/mcs-labs/modules/workflows-latest/?event=architecture-bootcamp) + [실습 10](https://microsoft.github.io/mcs-labs/labs/workflows-autonomous/?event=architecture-bootcamp) | 300 |
| [모듈 12: 에이전트 통합(A2A 포함)](https://microsoft.github.io/mcs-labs/modules/agent-integration/?event=architecture-bootcamp) + [실습 11](https://microsoft.github.io/mcs-labs/labs/agent-integration-team/?event=architecture-bootcamp) | 200 |
| [모듈 13: ALM, 분석, 평가](https://microsoft.github.io/mcs-labs/modules/alm-and-analytics/?event=architecture-bootcamp) | 300 |
| [모듈 14: 코딩 에이전트: 플러그인, 마이그레이션, 생성](https://microsoft.github.io/mcs-labs/modules/coding-agents/?event=architecture-bootcamp) | 300 |
| [모듈 15: AI FinOps](https://microsoft.github.io/mcs-labs/modules/ai-finops/?event=architecture-bootcamp) | 200 |
| [모듈 16: 에이전트 ID](https://microsoft.github.io/mcs-labs/modules/agent-identity/?event=architecture-bootcamp) | 200 |
| [모듈 17: Copilot Agent Kit](https://microsoft.github.io/mcs-labs/modules/copilot-agent-kit/?event=architecture-bootcamp) | 200 |

실습 10에서는 워크플로가 수신 이메일을 분류하고 답장 초안을 작성한 뒤, 실제로 전송하기 전에 사람의 검토를 기다림.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab10-workflow-run.webp' | relative_url }}" alt="답장을 보내기 전에 Copilot, Human review, If/Else 노드가 완료되는 워크플로 실행" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 10: 사람의 검토 단계가 포함된 성공적인 워크플로 실행</figcaption>
</figure>

실습 11에서는 운영 에이전트를 전문 에이전트에 연결하고 어떤 작업이 위임됐는지 정확히 확인함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab11-specialist-trace.webp' | relative_url }}" alt="Zava Operations Assistant가 Zava Stock & Policy Specialist에 위임한 작업을 보여 주는 활동" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 11: 재고 요청을 전문 에이전트에 위임함</figcaption>
</figure>

운영 관련 모듈은 최근 게시물 몇 편과 함께 보면 좋음. 통합에 대해서는 [MCP와 A2A를 사용해 다른 Copilot Studio 에이전트에서 Microsoft Copilot 하네스 에이전트 호출하기](https://microsoft.github.io/mcscatblog/posts/call-ghcp-harness-agents-mcp-a2a/), Copilot Agent Kit에 대해서는 [Model Assessment로 Copilot Studio 에이전트 평가하기](https://microsoft.github.io/mcscatblog/posts/model-assessment/)를 참고하면 됨.

## 조직에서 부트캠프 운영하기

이 콘텐츠는 재사용을 염두에 두고 설계됨. 실제 진행 경험에서 얻은 몇 가지 제안은 다음과 같음.

- **실습 환경을 먼저 준비함.** 각 실습에 필요한 사전 준비 사항이 안내되어 있음. 참석자가 실습에 집중할 수 있도록 세션 전에 테넌트, 라이선스, 환경을 준비해야 함.
- **핵심 흐름을 강조함.** 보조 작업, 반복 가능한 작업, 프로덕션 준비 작업이라는 이야기는 새로운 아이디어를 어디에 적용할지 판단하는 정신적 모델을 제공함. 매일 시작할 때 되짚어 볼 가치가 있음.
- **질의응답 시간을 확보함.** 애틀랜타에서 나눈 좋은 대화 중 일부는 질의응답 시간에 나왔음. 게시된 일정에 권장 질의응답 시간이 포함되어 있음.
- **문제가 있는 부분을 알려줌.** 실습 단계가 화면에 보이는 내용과 다르면 [문제를 보고](https://github.com/microsoft/mcs-labs/issues)해 모두가 사용할 수 있도록 수정할 수 있음.

> 제품은 빠르게 바뀌므로 Power Platform Community Conference(PPCC), Microsoft Ignite, Microsoft Build 같은 주요 행사가 끝나면 특히 부트캠프를 자주 업데이트함. 부트캠프 페이지에 마지막 업데이트 날짜가 표시되므로 세션을 진행하기 전에 날짜를 확인하고 게시된 슬라이드 자료를 새로 내려받아야 함.

## CAT 소개

[Copilot Acceleration Team(CAT)](https://aka.ms/WhoIsCAT)은 Microsoft Copilot 엔지니어링 팀의 일부임. Microsoft 365 Copilot과 Copilot Studio의 도입 및 성공을 가속화하는 것이 우리의 사명임. 실제 고객 경험을 바탕으로 개발한 리소스, 도구, 프로그램, 지침을 제공하며, 예시는 다음과 같음.

- **도구:** [Copilot Agent Kit](https://aka.ms/copilotagentkit), [Copilot Studio용 Skills](https://github.com/microsoft/skills-for-copilot-studio), [Agent Skills & Plugins Gallery](https://aka.ms/catagentskills)
- **프로그램:** Copilot & Agents Bootcamp, [Agent In A Day](https://aka.ms/agiad), [Microsoft Copilot Agents Labs](https://microsoft.github.io/mcs-labs/)
- **지침:** [Power Platform Architecture Center](https://aka.ms/powerarchitecture), [Copilot Studio 지침](https://aka.ms/copilotstudioguidance), [Copilot Studio 샘플](https://microsoft.github.io/CopilotStudioSamples/)
- **인사이트:** 이 블로그인 [The Custom Engine](https://aka.ms/catblog)

## CAT와 Microsoft 계정 팀의 협업 방식

CAT는 Microsoft 계정 팀을 보완하며 대체하지 않음. 계정 팀은 조직과 우선순위, Microsoft와의 전반적인 관계를 잘 알고 있음. CAT는 Copilot 엔지니어링 팀 및 유사한 문제를 해결하는 고객과 긴밀히 협업하며 쌓은 제품 및 아키텍처 전문성을 제공함.

실제로는 계정 팀이 주요 연락 창구로 남고, CAT는 아키텍처 및 설계 검토, 도입 및 활성화, 제품 피드백을 엔지니어링 팀에 전달하는 일을 지원할 수 있음.

## CAT 지원 요청 방법

Copilot Chat, Cowork, Copilot Studio 프로젝트를 계획 중이며 CAT의 참여를 원한다면 Microsoft 계정 팀에 문의하거나 [CAT 지원을 직접 요청](https://aka.ms/GetCAT)하면 됨. 시나리오와 보조 작업·반복 가능한 작업·프로덕션 준비 작업 중 현재 어느 단계인지, 어떤 점이 진행을 막는지 알려주면 됨.

## 핵심 요약

- **Copilot Studio Architecture Bootcamp**가 **Copilot & Agents Bootcamp**로 이름과 범위를 바꾸었으며, Copilot Chat, Copilot Cowork, Copilot Code, 최신 에이전트 하네스, FinOps, 거버넌스 콘텐츠가 추가됨.
- 17개 모듈과 11개 실습 전체가 [온라인](https://microsoft.github.io/mcs-labs/events/architecture-bootcamp/)에 공개되어 있어 자기 주도 학습이나 조직 내 교육에 활용할 수 있음.
- 핵심 흐름은 작업을 **보조 작업**(Copilot Chat)에서 **반복 가능한 작업**(Copilot Cowork), **프로덕션 준비 작업**(Copilot Studio 에이전트)으로 발전시키는 것임.
- CAT는 계정 팀과 협력하며, 프로젝트에 대한 [도움을 요청](https://aka.ms/GetCAT)할 수 있음.

현재 대부분의 사용자는 어느 단계에 있으며, 다음 단계로 나아가는 데 무엇이 걸림돌인지 댓글로 알려주기 바람.
