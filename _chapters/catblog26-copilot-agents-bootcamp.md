---
layout: "chapter"
date: 2026-11-21
title: "Copilot & Agents Bootcamp 살펴보기: 직접 운영할 수 있는 모든 세션과 실습"
short_title: "Copilot & Agents Bootcamp"
description: "새로워진 Copilot & Agents Bootcamp의 Chat에서 Cowork, Copilot Studio로 이어지는 흐름과 모든 모듈·실습 링크를 담은 3일 일정, CAT의 도움을 받아 조직에서 운영하는 방법을 살펴봄."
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

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/header.png' | relative_url }}" alt="Copilot &amp; Agents Bootcamp: Copilot Chat의 업무 보조, Cowork의 반복 가능한 업무, Copilot Studio 에이전트의 프로덕션 수준 업무를 보여 주는 실습 스크린샷" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
</figure>

사람들은 종종 비슷한 질문을 함. “우리 직원들은 Copilot Chat, Cowork, 에이전트를 사용하고 있습니다. 일부는 프롬프트와 Skill을 공유하고 있고, 일부 제작자는 에이전트를 만들고 있습니다. 조직의 더 많은 사람이 Copilot 생태계의 폭넓은 기능을 이해하고, 조직 전체가 신뢰하고 활용할 수 있게 하려면 어떻게 해야 할까요?”

이 질문을 바탕으로 [Copilot & Agents Bootcamp](https://microsoft.github.io/mcs-labs/events/architecture-bootcamp/)가 구성됨. 필자는 지난주인 11월 10~12일 애틀랜타에서 Copilot Acceleration Team(CAT)의 동료 AI 아키텍트 및 Copilot Agents and Platform Ecosystem(CAPE) 팀 동료들과 함께 이 부트캠프를 진행함. 3일 동안 17개 모듈, 11개 실습, 그리고 많은 훌륭한 토론이 이어졌음!

CAT와 CAPE 팀은 가장 긴밀하게 협업하는 고객을 대상으로 여러 지역에서 대면 부트캠프를 진행함. 하지만 콘텐츠를 활용하기 위해 비행기 표가 필요한 것은 아님. 모든 모듈, 슬라이드 자료, 실습이 온라인으로 제공되므로 자신의 속도에 맞춰 학습하거나 조직 내부 세션을 진행하는 데 사용할 수 있음. 이 글에서는 최근 달라진 내용, 부트캠프가 전달하는 이야기, 전체 일정, 배운 내용을 공유하거나 적용하는 데 도움이 필요할 때 CAT의 참여를 요청하는 방법을 살펴봄.

## Architecture Bootcamp에서 Copilot & Agents Bootcamp로

이전에 CAT 부트캠프에 참석했다면 **Copilot Studio Architecture Bootcamp**라는 이름으로 기억할 것임. 새로운 이름인 **Copilot & Agents Bootcamp**는 더 넓어진 범위를 반영함. Copilot Studio가 여전히 중심에 있지만 사용자가 처음 시작하는 곳은 그곳이 아님. 사용자는 Copilot Chat에서 시작하고, 점점 더 많은 다단계 업무를 Copilot Cowork에서 실행하며, 일부는 Copilot Code로 앱을 만들고 있음. 아키텍트는 에이전트가 어디에 자리해야 할지 올바르게 판단하려면 이 전체 지형을 이해해야 함.

이에 따라 새로워진 부트캠프에는 다음 주제의 세션과 실습이 포함됨.

- **Copilot Chat과 Work IQ:** 웹 및 업무 맥락에 근거한 그라운딩, 응답 모드, Researcher, Analyst
- **Copilot Cowork:** 다단계 업무를 위한 Skill, 플러그인, 코드
- **Copilot Code:** 간단한 웹 앱 만들기 및 게시하기
- **하네스:** Microsoft Copilot 하네스(이전 명칭은 GitHub Copilot, 즉 GHCP 하네스), Copilot Chat 하네스(선언형 에이전트), Standard 하네스, Customer Conversation 하네스, Microsoft Copilot Managed Runtime의 앱
- **FinOps와 거버넌스:** 크레딧 소비 계획, 에이전트 ID, ALM, 평가, Copilot Agent Kit

애틀랜타 행사에 맞춰 기존의 모든 세션과 실습을 갱신했으므로 스크린샷, 절차, 안내가 현재 제품과 일치함.

## 핵심 흐름: 업무 보조, 반복 가능, 프로덕션 준비 완료

3일 내내 거듭 강조한 개념은 *발전 단계*임. 대부분의 조직에는 이미 각 단계에 있는 사람들이 있음. 목표는 특정 업무가 어느 단계에 해당하는지 알아보고 의도적으로 다음 단계로 발전시키는 것임.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/assisted-repeatable-production.png' | relative_url }}" alt="Copilot Chat 요약, Copilot Cowork가 만든 슬라이드, Skill을 불러오는 Copilot Studio 에이전트를 보여 주는 세 가지 실습 스크린샷" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습도 같은 발전 단계를 따름. Copilot Chat으로 근거 있는 요약을 만들고, Cowork로 반복 가능한 결과물을 생성하며, Copilot Studio 에이전트로 프로덕션용 산출물을 만듦.</figcaption>
</figure>

**Copilot Chat의 업무 보조.** 사용자가 질문하면 Copilot은 웹과 Work IQ를 통한 사용자의 업무 맥락에 근거해 답변하고, 사용자는 행동으로 옮길 수 있는 요약을 얻음. 빠르고 개인화되어 있지만 매번 사용자가 적절한 질문을 해야 한다는 전제가 있음. 이러한 업무 맥락이 어떻게 검색되고 제어되는지 이해하려면 [Work IQ: 사용 방식, 라이선스, 제어](https://microsoft.github.io/mcscatblog/posts/work-iq-context-layer-you-already-have/)를 참고하면 됨.

**Copilot Cowork의 반복 가능한 업무.** 고객사 브리핑을 준비하거나 영업 인사이트를 후속 조치로 전환하는 것처럼 같은 다단계 작업이 반복된다면 Cowork에서 그 절차를 Skill이나 플러그인으로 패키징할 수 있음. 이제 업무가 매번 같은 방식으로 실행되며, Skill이나 플러그인을 공유해 다른 사람도 같은 업무를 수행하도록 할 수 있음.

**Copilot Studio의 프로덕션 준비가 된 업무.** 결과물이 프로덕션 수준의 품질을 갖춰야 하고, 팀 전체가 사용하며, 버전 관리가 되고, 한 번 갱신하면 모두에게 적용되며, 거버넌스가 필요해지면 에이전트를 도입할 때임. Copilot Studio는 지침, Skill, 지식, 도구, Hook, 평가, 워크플로, 수명 주기 관리, 모니터링, 거버넌스를 제공함. 에이전트를 사용하면 수많은 개인 프롬프트에 의존하는 대신 한곳에서 모든 사용자에게 일관되고 근거 있는 동작을 제공할 수 있음.

### 실습도 이 흐름을 따름

첫날부터 둘째 날 전반까지는 다음과 같이 진행됨.

**실습 1**에서는 업로드한 보고서와 회사 정책에 근거해 Copilot Chat과 Work IQ로 비즈니스 요약을 작성함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab1-chat-preread.webp' | relative_url }}" alt="세 가지 주요 발견과 출처 인용이 포함된 분기 비즈니스 검토 사전 읽기 자료를 보여 주는 Copilot Chat 응답" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 1: Copilot Chat이 작성한 출처 인용이 포함된 비즈니스 검토 사전 읽기 자료</figcaption>
</figure>

**실습 2**에서는 일반적인 영업 업무를 대상으로 Copilot Chat, 영업 에이전트, Cowork를 비교하며 적절한 도구를 선택하는 연습을 함. 이 과정에서 특정 팀을 위한 Skill을 묶은 Cowork 플러그인을 사용함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab2-cowork-sales-plugin.webp' | relative_url }}" alt="zava-sales와 daily-crm-update Skill이 포함된 Zava Sales Cowork 플러그인" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 2: 업무가 매번 같은 방식으로 실행되도록 영업 Skill을 패키징한 Cowork 플러그인</figcaption>
</figure>

**실습 4**에서는 Cowork Skill을 가져와 Copilot Chat 하네스 에이전트(선언형 에이전트)에 업로드함. 이는 반복 가능한 업무에서 공유 가능한 업무로 넘어가는 다리 역할을 함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab4-upload-skill.webp' | relative_url }}" alt="hotel-operations-briefing zip 파일이 표시된 Agent Builder의 Skill 업로드 대화 상자" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 4: 선언형 에이전트에서 Cowork Skill 재사용하기</figcaption>
</figure>

**실습 6**에서는 지침과 Skill을 함께 사용해 제안 요청서에 응답하는 Microsoft Copilot 하네스 에이전트를 만듦.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab6-skill-load-trace.webp' | relative_url }}" alt="rfp-response Skill을 불러오는 Microsoft Copilot 하네스 에이전트 활동" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 6: 에이전트가 요청과 일치하는 rfp-response Skill을 선택해 불러옴.</figcaption>
</figure>

Skill이 생소하다면 둘째 날을 시작하기 전에 [이제 에이전트에도 Skill이 있음](https://microsoft.github.io/mcscatblog/posts/modern-mcs-agent-skills/)을 읽어 보면 좋은 입문 자료가 됨.

## 전체 3일 일정

각 모듈은 슬라이드 자료가 포함된 해당 페이지로 연결됨. 수준은 100(입문)부터 300(고급)까지임.

### 1일 차: 전체 맥락, 시작하기, 하네스

1일 차에는 전체 맥락을 설명하고 모든 참가자가 Copilot 생태계 전반을 빠르게 직접 체험하도록 함.

| 세션 | 수준 |
|---------|-------|
| 실습 소개(실습 환경 및 테넌트 설정) | |
| [모듈 1: Microsoft Copilot 에이전트 생태계](https://microsoft.github.io/mcs-labs/modules/agents-workflows-making-them-real-latest/?event=architecture-bootcamp) | 100 |
| [모듈 2: Copilot Chat과 Work IQ](https://microsoft.github.io/mcs-labs/modules/m365-copilot-latest/?event=architecture-bootcamp) + [실습 1](https://microsoft.github.io/mcs-labs/labs/copilot-chat-workiq/?event=architecture-bootcamp) | 100 |
| [모듈 3: Cowork: Skill, 플러그인, 코드](https://microsoft.github.io/mcs-labs/modules/cowork-latest/?event=architecture-bootcamp) + [실습 2: 인사이트에서 실행으로](https://microsoft.github.io/mcs-labs/labs/cowork-zava-sales/?event=architecture-bootcamp) | 100–200 |
| [실습 3: Copilot Code: 간단한 웹 앱 만들기](https://microsoft.github.io/mcs-labs/labs/copilot-code-web-app/?event=architecture-bootcamp) | 100 |
| [모듈 4: Copilot Chat 하네스: 선언형 에이전트](https://microsoft.github.io/mcs-labs/modules/copilot-harness-latest/?event=architecture-bootcamp) + [실습 4: Cowork Skill 재사용하기](https://microsoft.github.io/mcs-labs/labs/declarative-agent-skill-reuse/?event=architecture-bootcamp) | 200 |
| [모듈 5: Standard 하네스: 구성 요소 모델](https://microsoft.github.io/mcs-labs/modules/standard-harness/?event=architecture-bootcamp) + [실습 5](https://microsoft.github.io/mcs-labs/labs/standard-harness-components/?event=architecture-bootcamp) | 200 |

실습 3은 참가자들에게 특히 인기가 많음. 참가자들은 Copilot Code로 자신만의 부트캠프 실습 추적 앱을 만들고 게시한 다음 후속 프롬프트로 계속 개선함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab3-code-lab-tracker.webp' | relative_url }}" alt="3일 차 타임라인과 완료된 실습을 보여 주는 부트캠프 실습 추적 웹 앱" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 3: Copilot Code로 만들고 게시한 부트캠프 실습 추적 앱</figcaption>
</figure>

### 2일 차: 지식, 도구, 전용 하네스

2일 차에는 Copilot Studio 에이전트가 어떻게 구성되는지, 각 하네스를 언제 사용해야 하는지 깊이 살펴봄. 새로워진 Microsoft Copilot 하네스 기능의 배경은 [새 하네스, 새 규칙? CAT가 도와드림](https://microsoft.github.io/mcscatblog/posts/new-orchestrator-resources/)을 참고하면 됨.

| 세션 | 수준 |
|---------|-------|
| [모듈 6: 하네스, 오케스트레이션, 구성 요소 모델](https://microsoft.github.io/mcs-labs/modules/harnesses-and-component-models-latest/?event=architecture-bootcamp) | 200 |
| [모듈 7: 심층 탐구: 지침과 Skill](https://microsoft.github.io/mcs-labs/modules/instructions-and-skills/?event=architecture-bootcamp) + [실습 6](https://microsoft.github.io/mcs-labs/labs/instructions-skills-authoring/?event=architecture-bootcamp) | 300 |
| [모듈 8: 심층 탐구: 지식, 도구, Hook](https://microsoft.github.io/mcs-labs/modules/knowledge-and-tools-deep-dive/?event=architecture-bootcamp) + [실습 7: 출장 정책 에이전트](https://microsoft.github.io/mcs-labs/labs/hooks-knowledge-travel-policy/?event=architecture-bootcamp) | 200–300 |
| [모듈 9: Customer Conversation 하네스](https://microsoft.github.io/mcs-labs/modules/customer-conversation-harness/?event=architecture-bootcamp) + [실습 8](https://microsoft.github.io/mcs-labs/labs/customer-assist-agent/?event=architecture-bootcamp) | 200 |
| [모듈 10: Microsoft Copilot Managed Runtime의 앱](https://microsoft.github.io/mcs-labs/modules/managed-apps/?event=architecture-bootcamp) + [실습 9](https://microsoft.github.io/mcs-labs/labs/managed-apps-build/?event=architecture-bootcamp) | 200 |

실습 7에서는 세션 시작 Hook을 사용해 사용자 위치에 맞게 답변을 조정하고, 선택적 확장 과제에서는 도구 실행 전 Hook을 추가해 예약 항공사가 승인된 항공사인지 확인함. 여기서 아이디어가 떠올랐다면 [Copilot Studio의 Hooks](https://microsoft.github.io/mcscatblog/posts/hooks-in-copilot-studio/)에서 더 자세히 살펴볼 수 있음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab7-hooks-travel-policy.webp' | relative_url }}" alt="모의 항공편 예약 전에 실행된 UserPromptSubmitted 및 PreTool Hook을 보여 주는 Travel Policy Agent 응답" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 7: 예약 도구보다 먼저 Hook이 실행되며, 답변은 올바른 출장 정책을 인용함.</figcaption>
</figure>

실습 8은 고객 대면 시나리오로 전환됨. 주 에이전트가 특정 요청을 전문 하위 에이전트에 전달하며, 채팅과 음성 모두에서 테스트할 수 있음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab8-customer-assist-canvas.webp' | relative_url }}" alt="주 에이전트가 구독 취소 하위 에이전트로 요청을 라우팅하는 Customer Conversation 에이전트 캔버스" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 8: 취소 요청을 하위 에이전트로 라우팅하는 Customer Conversation 에이전트</figcaption>
</figure>

### 3일 차: 워크플로와 운영

3일 차에는 에이전트 구축에서 운영으로 넘어감. 자동화, 통합, 그리고 에이전트를 책임 있게 운영하는 데 필요한 모든 것을 다룸.

| 세션 | 수준 |
|---------|-------|
| [모듈 11: 워크플로](https://microsoft.github.io/mcs-labs/modules/workflows-latest/?event=architecture-bootcamp) + [실습 10](https://microsoft.github.io/mcs-labs/labs/workflows-autonomous/?event=architecture-bootcamp) | 300 |
| [모듈 12: 에이전트 통합(A2A 포함)](https://microsoft.github.io/mcs-labs/modules/agent-integration/?event=architecture-bootcamp) + [실습 11](https://microsoft.github.io/mcs-labs/labs/agent-integration-team/?event=architecture-bootcamp) | 200 |
| [모듈 13: ALM, 분석, 평가](https://microsoft.github.io/mcs-labs/modules/alm-and-analytics/?event=architecture-bootcamp) | 300 |
| [모듈 14: 코딩 에이전트: 플러그인, 마이그레이션, 생성](https://microsoft.github.io/mcs-labs/modules/coding-agents/?event=architecture-bootcamp) | 300 |
| [모듈 15: AI FinOps](https://microsoft.github.io/mcs-labs/modules/ai-finops/?event=architecture-bootcamp) | 200 |
| [모듈 16: 에이전트 ID](https://microsoft.github.io/mcs-labs/modules/agent-identity/?event=architecture-bootcamp) | 200 |
| [모듈 17: Copilot Agent Kit](https://microsoft.github.io/mcs-labs/modules/copilot-agent-kit/?event=architecture-bootcamp) | 200 |

실습 10에서는 워크플로가 수신 이메일을 분류하고 답장 초안을 작성한 뒤, 어떤 것도 발송하기 전에 사람의 검토를 기다림.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab10-workflow-run.webp' | relative_url }}" alt="답장을 보내기 전에 Copilot, Human review, If/Else 노드가 완료되는 워크플로 실행" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 10: 사람의 검토 단계를 포함해 성공적으로 완료된 워크플로 실행</figcaption>
</figure>

실습 11에서는 운영 에이전트를 전문 에이전트와 연결하고 정확히 어떤 작업이 위임되었는지 보여 줌.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-agents-bootcamp/lab11-specialist-trace.webp' | relative_url }}" alt="Zava Stock &amp; Policy Specialist에 전달한 작업을 보여 주는 Zava Operations Assistant 활동" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>실습 11: 재고 요청을 전문 에이전트에 위임하기</figcaption>
</figure>

운영 모듈은 최근 게시물 몇 편과 함께 보면 좋음. 통합에 관해서는 [MCP와 A2A로 다른 Copilot Studio 에이전트에서 Microsoft Copilot 하네스 에이전트 호출하기](https://microsoft.github.io/mcscatblog/posts/call-ghcp-harness-agents-mcp-a2a/)를, Copilot Agent Kit에 관해서는 [Model Assessment로 Copilot Studio 에이전트 평가하기](https://microsoft.github.io/mcscatblog/posts/model-assessment/)를 참고하면 됨.

## 조직에서 직접 부트캠프 운영하기

이 콘텐츠는 재사용을 염두에 두고 설계됨. 직접 진행하면서 얻은 몇 가지 제안은 다음과 같음.

- **실습 환경을 먼저 설정할 것.** 각 실습에 사전 요구 사항이 나열되어 있음. 참가자가 만드는 데 시간을 쓸 수 있도록 세션 전에 테넌트, 라이선스, 환경이 준비되어 있는지 확인해야 함.
- **전체 흐름을 강조할 것.** 업무 보조, 반복 가능, 프로덕션 준비 완료로 이어지는 이야기는 참가자가 새로운 아이디어를 어디에서 구현해야 할지 판단하는 사고의 틀을 제공함. 매일 시작할 때 되짚어 줄 가치가 있음.
- **질의응답 시간을 확보할 것.** 애틀랜타에서 나눈 가장 좋은 대화 중 일부는 질의응답 시간에 이루어졌음. 권장 질의응답 시간대가 공개된 일정에 포함되어 있음.
- **문제가 있으면 알려 줄 것.** 실습 단계가 실제 화면과 다르면 [이슈를 보고](https://github.com/microsoft/mcs-labs/issues)해 주기 바람. 그래야 모두를 위해 수정할 수 있음.

> 제품이 빠르게 발전하므로 부트캠프도 자주 갱신함. 특히 Power Platform Community Conference(PPCC), Microsoft Ignite, Microsoft Build 같은 주요 행사 이후에 많이 갱신함. 부트캠프 페이지에 마지막 갱신 시점이 표시되므로 세션을 진행하기 전에 그 날짜를 확인하고 공개된 슬라이드 자료로 자신의 자료를 갱신해야 함.

## CAT는 어떤 팀인가?

[Copilot Acceleration Team(CAT)](https://aka.ms/WhoIsCAT)은 Microsoft의 Copilot 엔지니어링 팀에 속해 있음. 우리의 사명은 Microsoft 365 Copilot과 Copilot Studio의 도입과 성공을 가속하는 것임. 이를 위해 실제 고객 경험을 바탕으로 개발한 리소스, 도구, 프로그램, 지침을 제공하며, 다음이 포함됨.

- **도구:** [Copilot Agent Kit](https://aka.ms/copilotagentkit), [Skills for Copilot Studio](https://github.com/microsoft/skills-for-copilot-studio), [Agent Skills & Plugins Gallery](https://aka.ms/catagentskills)
- **프로그램:** Copilot & Agents Bootcamp, [Agent In A Day](https://aka.ms/agiad), [Microsoft Copilot Agents Labs](https://microsoft.github.io/mcs-labs/)
- **지침:** [Power Platform Architecture Center](https://aka.ms/powerarchitecture), [Copilot Studio 지침](https://aka.ms/copilotstudioguidance), [Copilot Studio Samples](https://microsoft.github.io/CopilotStudioSamples/)
- **인사이트:** 이 블로그, [The Custom Engine](https://aka.ms/catblog)

## CAT와 Microsoft 고객 담당 팀의 협업 방식

CAT는 Microsoft 고객 담당 팀을 보완하며, 대체하지 않음. 고객 담당 팀은 여러분의 조직, 우선순위, Microsoft와의 전반적인 관계를 잘 알고 있음. CAT는 Copilot 엔지니어링 팀 및 비슷한 문제를 해결하는 고객들과 긴밀하게 협업하며 쌓은 깊이 있는 제품·아키텍처 전문성을 제공함.

실제로는 고객 담당 팀이 계속 주 연락 창구를 맡고, CAT는 아키텍처 및 설계 검토, 도입 및 활용 역량 강화, 제품 피드백을 엔지니어링 팀에 전달하는 일을 지원할 수 있다는 뜻임.

## CAT의 도움을 받는 방법

Copilot Chat, Cowork, Copilot Studio 프로젝트를 계획하면서 CAT의 참여를 원한다면 Microsoft 고객 담당 팀에 문의하거나 직접 [CAT 지원을 요청](https://aka.ms/GetCAT)하면 됨. 시나리오가 무엇인지, 업무 보조에서 반복 가능을 거쳐 프로덕션 준비 완료로 이어지는 여정 중 어느 단계에 있는지, 무엇이 진행을 가로막고 있는지 알려 주기 바람.

## 핵심 정리

- **Copilot Studio Architecture Bootcamp**가 이제 **Copilot & Agents Bootcamp**로 바뀌었으며, Copilot Chat, Copilot Cowork, Copilot Code, 최신 에이전트 하네스, FinOps, 거버넌스에 관한 새로운 콘텐츠가 포함됨.
- 17개 모듈과 11개 실습을 모두 [온라인](https://microsoft.github.io/mcs-labs/events/architecture-bootcamp/)에서 제공하므로 자기 주도 학습이나 조직 내부 교육에 활용할 수 있음.
- 핵심 흐름은 업무를 **업무 보조**(Copilot Chat)에서 **반복 가능**(Copilot Cowork)으로, 다시 **프로덕션 준비 완료**(Copilot Studio 에이전트)로 발전시키는 것임.
- CAT는 고객 담당 팀과 함께 일하며, 프로젝트에 관해 [도움을 요청](https://aka.ms/GetCAT)할 수 있음.

현재 대부분의 사용자는 어느 단계에 있으며, 그 업무가 다음 단계로 나아가는 것을 막는 요인은 무엇인가? 댓글로 의견을 들려주기 바람.
