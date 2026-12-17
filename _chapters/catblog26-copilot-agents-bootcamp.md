---
layout: "chapter"
title: "Copilot & Agents Bootcamp 살펴보기: 직접 진행할 수 있는 모든 세션과 실습"
short_title: "Copilot & Agents Bootcamp"
description: "새로워진 Copilot & Agents Bootcamp의 흐름과 3일간의 전체 일정, 조직 내 운영 방법을 소개합니다."
date: 2026-11-21
order: 26
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/copilot-agents-bootcamp/"
source_author: "chrisgarty"
source_published: "2026-11-21"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/copilot-agents-bootcamp/"
image:
  path: /assets/catblog/copilot-agents-bootcamp/header.png
  alt: "Copilot & Agents Bootcamp: Copilot Chat의 지원을 받는 작업, Cowork의 반복 가능한 작업, Copilot Studio 에이전트의 프로덕션 준비 작업을 보여 주는 실습 스크린샷"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/) (Microsoft Copilot Studio CAT)의 chrisgarty 원문 [Inside the Copilot & Agents Bootcamp: Every Session and Lab, Ready for You to Run](https://microsoft.github.io/mcscatblog/posts/copilot-agents-bootcamp/)(2026-11-21)을 한글로 옮긴 것입니다. 원문 표현이 우선합니다.
</div>

사람들은 종종 이런 질문을 합니다. "우리 직원들은 Copilot Chat, Cowork, 에이전트를 사용해 일하고 있습니다. 일부는 프롬프트와 스킬을 공유하고, 일부 메이커는 에이전트를 만들고 있습니다. 조직의 더 많은 사람이 Copilot 생태계의 다양한 기능을 이해하고, 조직 전체가 신뢰하고 활용할 수 있게 하려면 어떻게 해야 할까요?"

이 질문을 바탕으로 지난주 11월 10~12일 애틀랜타에서 열린 [Copilot & Agents Bootcamp](https://microsoft.github.io/mcs-labs/events/architecture-bootcamp/)를 동료 Copilot Acceleration Team(CAT) AI 아키텍트 및 Copilot Agents and Platform Ecosystem(CAPE) 팀 동료들과 함께 진행했습니다. 3일 동안 17개 모듈과 11개 실습, 그리고 수많은 훌륭한 토론이 있었습니다!

CAT와 CAPE 팀은 긴밀하게 협력하는 고객을 대상으로 다양한 지역에서 대면 부트캠프를 진행합니다. 하지만 이 콘텐츠를 활용하기 위해 비행기 표가 필요한 것은 아닙니다. 모든 모듈과 슬라이드 자료, 실습이 온라인에 공개되어 있으므로 각자의 속도에 맞춰 학습하거나 조직 내 세션을 진행하는 데 활용할 수 있습니다. 이 글에서는 최근 달라진 점, 부트캠프가 전달하는 이야기, 전체 일정, 그리고 배운 내용을 공유하거나 적용하는 데 도움이 필요할 때 CAT의 지원을 받는 방법을 살펴봅니다.

## Architecture Bootcamp에서 Copilot & Agents Bootcamp로

이전에 CAT 부트캠프에 참석했다면 **Copilot Studio Architecture Bootcamp**라는 이름을 기억하실 것입니다. 새 이름인 **Copilot & Agents Bootcamp**는 더 넓어진 범위를 반영합니다. Copilot Studio는 여전히 중심에 있지만 사용자는 거기서 시작하지 않습니다. Copilot Chat에서 시작하고, 점점 더 많은 다단계 작업을 Copilot Cowork에서 수행하며, 일부는 Copilot Code로 앱을 만듭니다. 아키텍트가 에이전트를 어디에 적용할지 올바르게 결정하려면 이 전체 환경을 이해해야 합니다.

따라서 새로워진 부트캠프에는 이제 다음 주제에 대한 세션과 실습이 포함됩니다.

- **Copilot Chat과 Work IQ:** 웹과 업무 컨텍스트에 기반한 그라운딩, 응답 모드, Researcher, Analyst
- **Copilot Cowork:** 다단계 작업을 위한 스킬, 플러그인, 코드
- **Copilot Code:** 간단한 웹 앱 빌드 및 게시
- **하네스:** Microsoft Copilot 하네스(이전 GitHub Copilot 또는 GHCP 하네스), Copilot Chat 하네스(선언형 에이전트), Standard 하네스, Customer Conversation 하네스, Microsoft Copilot Managed Runtime에서 실행되는 앱
- **FinOps와 거버넌스:** 크레딧 소비 계획, 에이전트 ID, ALM, 평가, Copilot Agent Kit

애틀랜타 행사를 위해 기존 세션과 실습을 모두 새로 정비했으므로 스크린샷, 단계, 지침이 현재 제품과 일치합니다.

## 이야기의 흐름: 지원을 받는 작업, 반복 가능한 작업, 프로덕션 준비 작업

3일 내내 계속 돌아온 핵심 개념은 *단계적 발전*입니다. 대부분의 조직에는 이미 각 단계에 있는 사람들이 있습니다. 목표는 어떤 작업이 어느 단계에 속하는지 파악하고 의도적으로 다음 단계로 발전시키는 것입니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/assisted-repeatable-production.png' | relative_url }}" alt="Copilot Chat 요약, Copilot Cowork가 생성한 슬라이드, 스킬을 로드하는 Copilot Studio 에이전트를 보여 주는 세 실습 스크린샷" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습에서 나타나는 같은 발전 과정: 근거 있는 요약을 위한 Copilot Chat, 반복 가능한 결과물을 위한 Cowork, 프로덕션 산출물을 위한 Copilot Studio 에이전트</figcaption>
</figure>

**Copilot Chat에서 지원을 받는 작업.** 사용자가 질문하면 Copilot은 웹과 Work IQ를 통한 업무 컨텍스트를 근거로 답변을 생성하고, 사용자는 바로 활용할 수 있는 요약을 받습니다. 빠르고 개인화되어 있지만 매번 사용자가 올바른 질문을 해야 한다는 점에 의존합니다. 업무 컨텍스트를 검색하고 제어하는 방식을 이해하려면 [Work IQ: How It's Used, Licensed, and Controlled](https://microsoft.github.io/mcscatblog/posts/work-iq-context-layer-you-already-have/)를 읽어 보세요.

**Copilot Cowork에서 반복 가능한 작업.** 계정 브리핑을 준비하거나 영업 인사이트를 후속 조치로 전환하는 것처럼 같은 다단계 작업이 계속 발생하면 Cowork에서 절차를 스킬이나 플러그인으로 패키징할 수 있습니다. 이제 작업이 매번 같은 방식으로 실행되며, 스킬이나 플러그인을 공유해 다른 사람도 같은 작업을 완료할 수 있도록 할 수 있습니다.

**Copilot Studio에서 프로덕션 준비가 된 작업.** 결과물이 프로덕션 품질이어야 하고 팀 전체가 사용하며 버전 관리, 일괄 업데이트, 거버넌스가 필요하다면 에이전트가 필요한 시점입니다. Copilot Studio는 지침, 스킬, 지식, 도구, 훅, 평가, 워크플로, 수명 주기 관리, 모니터링, 거버넌스를 제공합니다. 에이전트를 사용하면 수많은 개인 프롬프트 대신 한 곳에서 모든 사람이 일관되고 근거 있는 동작을 얻을 수 있습니다.

### 실습도 이 흐름을 따릅니다

첫날부터 둘째 날 중반까지의 진행 과정은 다음과 같습니다.

**실습 1**에서는 업로드한 보고서와 회사 정책을 근거로 Copilot Chat과 Work IQ를 사용해 비즈니스 요약을 작성합니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab1-chat-preread.webp' | relative_url }}" alt="세 가지 발견 사항과 인용이 포함된 분기별 비즈니스 검토 사전 읽기 자료를 보여 주는 Copilot Chat 응답" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 1: Copilot Chat이 작성한 출처가 포함된 비즈니스 검토 사전 읽기 자료</figcaption>
</figure>

**실습 2**에서는 일반적인 영업 작업에 대해 Copilot Chat, 영업 에이전트, Cowork를 비교하며 적절한 도구를 선택하는 연습을 합니다. 그 과정에서 특정 팀을 위한 스킬을 묶은 Cowork 플러그인을 사용합니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab2-cowork-sales-plugin.webp' | relative_url }}" alt="zava-sales와 daily-crm-update 스킬이 포함된 Zava Sales Cowork 플러그인" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 2: 작업이 매번 같은 방식으로 실행되도록 영업 스킬을 패키징한 Cowork 플러그인</figcaption>
</figure>

**실습 4**에서는 Cowork 스킬을 Copilot Chat 하네스 에이전트(선언형 에이전트)에 업로드하여 반복 가능한 작업을 공유 작업으로 연결합니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab4-upload-skill.webp' | relative_url }}" alt="hotel-operations-briefing zip 파일이 표시된 Agent Builder의 스킬 업로드 대화 상자" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 4: 선언형 에이전트에서 Cowork 스킬 재사용</figcaption>
</figure>

**실습 6**에서는 지침과 스킬을 함께 사용하여 제안 요청에 응답하는 Microsoft Copilot 하네스 에이전트를 만듭니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab6-skill-load-trace.webp' | relative_url }}" alt="rfp-response 스킬이 로드되는 Microsoft Copilot 하네스 에이전트 활동" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 6: 요청과 일치하므로 에이전트가 rfp-response 스킬을 사용합니다</figcaption>
</figure>

스킬이 처음이라면 둘째 날에 앞서 [Agents Have Skills Now](https://microsoft.github.io/mcscatblog/posts/modern-mcs-agent-skills/)를 읽어 보는 것이 좋습니다.

## 3일간의 전체 일정

각 모듈은 슬라이드 자료가 포함된 해당 페이지로 연결됩니다. 난이도는 100(입문)부터 300(고급)까지입니다.

### 1일 차: 전체 맥락, 시작, 하네스

첫날에는 전체 맥락을 설정하고 모두가 Copilot 생태계 전반을 빠르게 직접 체험합니다.

| 세션 | 난이도 |
|---------|-------|
| 실습 소개(실습 환경 및 테넌트 설정) | |
| [모듈 1: Microsoft Copilot 에이전트 생태계](https://microsoft.github.io/mcs-labs/modules/agents-workflows-making-them-real-latest/?event=architecture-bootcamp) | 100 |
| [모듈 2: Copilot Chat과 Work IQ](https://microsoft.github.io/mcs-labs/modules/m365-copilot-latest/?event=architecture-bootcamp) + [실습 1](https://microsoft.github.io/mcs-labs/labs/copilot-chat-workiq/?event=architecture-bootcamp) | 100 |
| [모듈 3: Cowork: 스킬, 플러그인, 코드](https://microsoft.github.io/mcs-labs/modules/cowork-latest/?event=architecture-bootcamp) + [실습 2: 인사이트에서 행동으로](https://microsoft.github.io/mcs-labs/labs/cowork-zava-sales/?event=architecture-bootcamp) | 100–200 |
| [실습 3: Copilot Code: 간단한 웹 앱 만들기](https://microsoft.github.io/mcs-labs/labs/copilot-code-web-app/?event=architecture-bootcamp) | 100 |
| [모듈 4: Copilot Chat 하네스: 선언형 에이전트](https://microsoft.github.io/mcs-labs/modules/copilot-harness-latest/?event=architecture-bootcamp) + [실습 4: Cowork 스킬 재사용](https://microsoft.github.io/mcs-labs/labs/declarative-agent-skill-reuse/?event=architecture-bootcamp) | 200 |
| [모듈 5: Standard 하네스: 구성 요소 모델](https://microsoft.github.io/mcs-labs/modules/standard-harness/?event=architecture-bootcamp) + [실습 5](https://microsoft.github.io/mcs-labs/labs/standard-harness-components/?event=architecture-bootcamp) | 200 |

실습 3은 참가자들에게 특히 인기가 많습니다. 참가자는 Copilot Code로 부트캠프 실습 추적기를 직접 만들고 게시한 다음 후속 프롬프트로 이를 개선합니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab3-code-lab-tracker.webp' | relative_url }}" alt="3일 차 일정과 완료된 실습이 표시된 부트캠프 실습 추적 웹 앱" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 3: Copilot Code로 빌드하고 게시한 부트캠프 실습 추적기</figcaption>
</figure>

### 2일 차: 지식, 도구, 전용 하네스

둘째 날에는 Copilot Studio 에이전트가 어떻게 구성되는지, 각 하네스를 언제 사용해야 하는지 심층적으로 알아봅니다. 새로워진 Microsoft Copilot 하네스 기능의 배경은 [New Harness, New Rules? CAT's Got You](https://microsoft.github.io/mcscatblog/posts/new-orchestrator-resources/)를 참고하세요.

| 세션 | 난이도 |
|---------|-------|
| [모듈 6: 하네스, 오케스트레이션, 구성 요소 모델](https://microsoft.github.io/mcs-labs/modules/harnesses-and-component-models-latest/?event=architecture-bootcamp) | 200 |
| [모듈 7: 심층 탐구: 지침과 스킬](https://microsoft.github.io/mcs-labs/modules/instructions-and-skills/?event=architecture-bootcamp) + [실습 6](https://microsoft.github.io/mcs-labs/labs/instructions-skills-authoring/?event=architecture-bootcamp) | 300 |
| [모듈 8: 심층 탐구: 지식, 도구, 훅](https://microsoft.github.io/mcs-labs/modules/knowledge-and-tools-deep-dive/?event=architecture-bootcamp) + [실습 7: 출장 정책 에이전트](https://microsoft.github.io/mcs-labs/labs/hooks-knowledge-travel-policy/?event=architecture-bootcamp) | 200–300 |
| [모듈 9: Customer Conversation 하네스](https://microsoft.github.io/mcs-labs/modules/customer-conversation-harness/?event=architecture-bootcamp) + [실습 8](https://microsoft.github.io/mcs-labs/labs/customer-assist-agent/?event=architecture-bootcamp) | 200 |
| [모듈 10: Microsoft Copilot Managed Runtime에서 실행되는 앱](https://microsoft.github.io/mcs-labs/modules/managed-apps/?event=architecture-bootcamp) + [실습 9](https://microsoft.github.io/mcs-labs/labs/managed-apps-build/?event=architecture-bootcamp) | 200 |

실습 7에서는 세션 시작 훅을 사용하여 사용자 위치에 맞게 답변을 조정하고, 선택적 확장에서는 예약이 승인된 항공사에 해당하는지 확인하는 도구 실행 전 훅을 추가합니다. 더 알아보고 싶다면 [Hooks in Copilot Studio](https://microsoft.github.io/mcscatblog/posts/hooks-in-copilot-studio/)에서 자세히 살펴볼 수 있습니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab7-hooks-travel-policy.webp' | relative_url }}" alt="모의 항공편 예약 전에 UserPromptSubmitted 및 PreTool 훅이 실행된 것을 보여 주는 Travel Policy Agent 응답" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 7: 예약 도구 전에 훅이 실행되고 답변에서 올바른 출장 정책을 인용합니다</figcaption>
</figure>

실습 8에서는 고객 대면 시나리오로 전환하여 기본 에이전트가 특정 요청을 전문 하위 에이전트에 전달하며, 채팅과 음성 모두에서 테스트할 수 있습니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab8-customer-assist-canvas.webp' | relative_url }}" alt="기본 에이전트가 구독 취소 하위 에이전트로 요청을 라우팅하는 Customer Conversation 에이전트 캔버스" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 8: 취소 요청을 하위 에이전트로 라우팅하는 Customer Conversation 에이전트</figcaption>
</figure>

### 3일 차: 워크플로와 운영

셋째 날에는 에이전트 구축에서 운영으로 넘어가 자동화, 통합, 그리고 책임감 있는 에이전트 운영에 필요한 모든 것을 다룹니다.

| 세션 | 난이도 |
|---------|-------|
| [모듈 11: 워크플로](https://microsoft.github.io/mcs-labs/modules/workflows-latest/?event=architecture-bootcamp) + [실습 10](https://microsoft.github.io/mcs-labs/labs/workflows-autonomous/?event=architecture-bootcamp) | 300 |
| [모듈 12: 에이전트 통합(A2A 포함)](https://microsoft.github.io/mcs-labs/modules/agent-integration/?event=architecture-bootcamp) + [실습 11](https://microsoft.github.io/mcs-labs/labs/agent-integration-team/?event=architecture-bootcamp) | 200 |
| [모듈 13: ALM, 분석, 평가](https://microsoft.github.io/mcs-labs/modules/alm-and-analytics/?event=architecture-bootcamp) | 300 |
| [모듈 14: 코딩 에이전트: 플러그인, 마이그레이션, 생성](https://microsoft.github.io/mcs-labs/modules/coding-agents/?event=architecture-bootcamp) | 300 |
| [모듈 15: AI FinOps](https://microsoft.github.io/mcs-labs/modules/ai-finops/?event=architecture-bootcamp) | 200 |
| [모듈 16: 에이전트 ID](https://microsoft.github.io/mcs-labs/modules/agent-identity/?event=architecture-bootcamp) | 200 |
| [모듈 17: Copilot Agent Kit](https://microsoft.github.io/mcs-labs/modules/copilot-agent-kit/?event=architecture-bootcamp) | 200 |

실습 10에서는 워크플로가 수신 이메일을 분류하고 답장 초안을 작성한 뒤, 어떤 내용이든 보내기 전에 사람의 검토를 기다립니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab10-workflow-run.webp' | relative_url }}" alt="답장을 보내기 전에 Copilot, Human review, If/Else 노드가 완료되는 워크플로 실행 화면" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 10: 사람의 검토 단계가 포함된 성공적인 워크플로 실행</figcaption>
</figure>

실습 11에서는 운영 에이전트를 전문 에이전트에 연결하고 정확히 어떤 작업이 위임되었는지 보여 줍니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab11-specialist-trace.webp' | relative_url }}" alt="Zava Stock &amp; Policy Specialist에게 전달한 작업을 보여 주는 Zava Operations Assistant 활동" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 11: 재고 요청을 전문 에이전트에 위임</figcaption>
</figure>

운영 모듈은 최근 게시물 몇 편과 함께 보면 좋습니다. 통합에 대해서는 [Call Microsoft Copilot Harness Agents from Other Copilot Studio Agents with MCP and A2A](https://microsoft.github.io/mcscatblog/posts/call-ghcp-harness-agents-mcp-a2a/)를, Copilot Agent Kit에 대해서는 [Assess your Copilot Studio agent with Model Assessment](https://microsoft.github.io/mcscatblog/posts/model-assessment/)를 참고하세요.

## 조직에서 부트캠프 진행하기

이 콘텐츠는 재사용하도록 설계되었습니다. 직접 진행한 경험을 바탕으로 몇 가지 제안을 드립니다.

- **실습 환경을 먼저 설정하세요.** 각 실습에는 필수 구성 요소가 나와 있습니다. 참가자들이 구축에 시간을 쓸 수 있도록 세션 전에 테넌트, 라이선스, 환경을 준비하세요.
- **이야기의 흐름을 강조하세요.** 지원을 받는 작업, 반복 가능한 작업, 프로덕션 준비 작업이라는 흐름은 각각의 새로운 아이디어를 어디에 적용할지 판단하는 사고 모델을 제공합니다. 매일 시작할 때 이를 반복해 설명할 가치가 있습니다.
- **질의응답 시간을 확보하세요.** 애틀랜타에서 가장 좋은 대화 중 일부는 질의응답 시간에 나왔습니다. 공개된 일정에 권장 질의응답 시간이 포함되어 있습니다.
- **문제가 있으면 알려 주세요.** 실습 단계가 실제 화면과 일치하지 않으면 [문제를 보고](https://github.com/microsoft/mcs-labs/issues)해 주세요. 모두를 위해 수정하겠습니다.

> 제품이 빠르게 변하기 때문에 저희는 부트캠프를 자주 업데이트합니다. 특히 Power Platform Community Conference(PPCC), Microsoft Ignite, Microsoft Build 같은 주요 행사 이후에 그렇습니다. 부트캠프 페이지에는 마지막 업데이트 날짜가 표시되므로, 세션을 진행하기 전에 그 날짜를 확인하고 공개된 자료에서 슬라이드를 새로 받아 사용하세요.

## CAT는 누구인가요?

[Copilot Acceleration Team(CAT)](https://aka.ms/WhoIsCAT)은 Microsoft의 Copilot 엔지니어링 팀에 속해 있습니다. 저희의 임무는 Microsoft 365 Copilot과 Copilot Studio의 도입과 성공을 가속하는 것입니다. 이를 위해 실제 고객 경험을 바탕으로 개발한 리소스, 도구, 프로그램, 지침을 제공합니다.

- **도구:** [Copilot Agent Kit](https://aka.ms/copilotagentkit), [Skills for Copilot Studio](https://github.com/microsoft/skills-for-copilot-studio), [Agent Skills & Plugins Gallery](https://aka.ms/catagentskills)
- **프로그램:** Copilot & Agents Bootcamp, [Agent In A Day](https://aka.ms/agiad), [Microsoft Copilot Agents Labs](https://microsoft.github.io/mcs-labs/)
- **지침:** [Power Platform Architecture Center](https://aka.ms/powerarchitecture), [Copilot Studio guidance](https://aka.ms/copilotstudioguidance), [Copilot Studio Samples](https://microsoft.github.io/CopilotStudioSamples/)
- **인사이트:** 이 블로그 [The Custom Engine](https://aka.ms/catblog)

## CAT와 Microsoft 계정 팀의 협력 방식

CAT는 Microsoft 계정 팀을 보완하며 대체하지 않습니다. 계정 팀은 여러분의 조직과 우선순위, Microsoft와의 전반적인 관계를 잘 알고 있습니다. CAT는 Copilot 엔지니어링 팀 및 유사한 문제를 해결하는 고객과 긴밀히 협력하면서 쌓은 깊이 있는 제품 및 아키텍처 전문 지식을 제공합니다.

실제로 계정 팀이 계속해서 기본 연락 창구를 맡는 한편, CAT는 아키텍처 및 설계 검토, 도입 및 역량 강화, 제품 피드백을 엔지니어링 팀에 전달하는 일을 지원할 수 있습니다.

## CAT의 지원을 받는 방법

Copilot Chat, Cowork 또는 Copilot Studio 프로젝트를 계획하면서 CAT의 참여를 원한다면 Microsoft 계정 팀에 문의하거나 직접 [CAT 지원을 요청](https://aka.ms/GetCAT)하세요. 시나리오가 무엇인지, 지원을 받는 작업에서 반복 가능한 작업을 거쳐 프로덕션 준비 작업으로 나아가는 여정에서 어느 단계에 있는지, 무엇이 장애물인지 알려 주세요.

## 핵심 요약

- **Copilot Studio Architecture Bootcamp**가 **Copilot & Agents Bootcamp**로 바뀌었으며, Copilot Chat, Copilot Cowork, Copilot Code, 최신 에이전트 하네스, FinOps, 거버넌스에 대한 새로운 콘텐츠가 추가되었습니다.
- 17개 모듈과 11개 실습을 모두 [온라인](https://microsoft.github.io/mcs-labs/events/architecture-bootcamp/)에서 이용할 수 있어 자기 주도 학습이나 조직 내부 교육에 활용할 수 있습니다.
- 핵심 흐름은 작업을 **지원을 받는 단계**(Copilot Chat)에서 **반복 가능한 단계**(Copilot Cowork)를 거쳐 **프로덕션 준비 단계**(Copilot Studio 에이전트)로 발전시키는 것입니다.
- CAT는 계정 팀과 협력하며, 프로젝트에 대해 [저희의 지원을 요청](https://aka.ms/GetCAT)할 수 있습니다.

현재 대부분의 사용자는 어느 단계에 있으며, 그 작업이 다음 단계로 나아가는 것을 무엇이 막고 있나요? 댓글로 알려 주세요.
