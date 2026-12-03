---
layout: "chapter"
date: 2026-11-12
title: "모델을 바꾸기 전에: Model Assessment로 Copilot Studio 에이전트 평가하기"
short_title: "Model Assessment"
description: "Model Assessment로 Copilot Studio 에이전트의 모델별 공통 평가 항목을 비교하고 성능 저하와 보고된 Copilot Credits를 살펴본 뒤 모델을 선택하는 방법을 설명함."
order: 23
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/model-assessment/"
source_author: "patilravikiran"
source_published: "2026-11-12"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/model-assessment/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/)(Microsoft Copilot Studio CAT)의 patilravikiran(@patilravikiran) 원문 [Before you switch models: Assess your Copilot Studio agent with Model Assessment](https://microsoft.github.io/mcscatblog/posts/model-assessment/)(2026-11-12)을 한글로 옮긴 것입니다. 원문 표현이 우선합니다.
</div>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/header.png' | relative_url }}" alt="Model Assessment: 모델을 바꾸기 전에 모델 이력, 품질과 크레딧 비교, 개별 테스트 결과를 활용해 평가하고 비교하며 조사함." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
</figure>

에이전트의 모델을 바꾸는 데는 몇 번의 클릭이면 충분함. 하지만 그 변경을 유지할 가치가 있는지 판단하려면 더 많은 노력이 필요함.

에이전트의 모델 수명 주기 관리는 “한 번 설정하고 잊어버리는” 작업이 아님. 최첨단 AI 연구소에서 새 모델을 선보이면서 Copilot Studio에서 선택할 수 있는 모델도 계속 달라짐. [Copilot Studio 에이전트의 AI 모델 수명 주기 관리](https://learn.microsoft.com/en-us/microsoft-copilot-studio/guidance/plan-agent-model-lifecycle) 지침에 따라 이러한 변화를 정기적으로 검토하고 에이전트에 모델 마이그레이션이 필요한지 판단해야 함. Model Assessment는 다른 모델에서 에이전트가 어떻게 동작하는지 테스트하고 현재 모델의 결과와 비교하여 마이그레이션을 준비하도록 도움을 줌.

다른 모델이 더 나은 설명을 작성하면서도 도구를 활용한 답변에서는 세부 사항을 놓칠 수 있음. 같은 테스트를 통과하더라도 크레딧은 더 많이 사용할 수 있음. 몇 차례의 좋은 대화만으로는 어떤 절충을 하고 있는지 알 수 없음.

[Copilot Agent Kit](https://learn.microsoft.com/en-us/microsoft-copilot-studio/guidance/kit-overview)의 일부인 **Model Assessment**는 제작자가 에이전트의 테스트를 이용해 이러한 결정을 평가하도록 도움을 줌. 평가 이력, 나란히 배치된 결과, 모델 추천, 보고된 Copilot Credits를 하나의 작업 공간에 모아 제공함.

핵심 질문은 일반적으로 어느 모델이 가장 좋은지가 아님. **이 에이전트가 사용자가 필요로 하는 작업을 수행할 때 어느 모델이 더 잘 동작하는가?**가 핵심임.

제작자가 테스트 세트와 결과를 다루도록 돕는 데모 에이전트인 **Zava Kit Test Automation**을 살펴보겠음. 이 에이전트의 평가 결과는 모델을 결정할 때 통과율 이상이 필요한 이유를 보여 줌.

## 모델 선택에는 좋은 대화 이상의 근거가 필요함

사용자가 의존하는 작업을 테스트해야 함. 지원 에이전트라면 올바른 문제 해결 지침을 찾는 것일 수 있고, 온보딩 에이전트라면 정책 질문에 정확하게 답하는 것일 수 있음. 모델 변경은 다른 작업을 망가뜨리지 않으면서 해당 작업을 개선할 때만 유용함.

Model Assessment는 **Microsoft Copilot harness** 및 **Standard harness** 에이전트 모두에서 동작하며, [두 가지 테스트 경로](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#33-make-an-agent-eligible)를 제공함.

**Copilot Studio evaluations**는 두 하네스를 모두 지원함. 평가 테스트 세트를 만들고 이름에 `MODELCHECK`를 포함한 뒤 활성 상태를 유지해야 함. 이 평가는 저장된 초안을 평가함.

**Copilot Agent Kit test automation**은 현재 Standard harness 에이전트만 지원하며, Copilot Studio evaluations의 대안으로 사용할 수 있음. 파이프라인이 활성화된 **Agent Configuration**과 Kit 테스트 세트를 구성해야 함. Kit 테스트는 게시된 에이전트를 평가함.

[설정 가이드](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#2-prerequisites)에서는 필요한 역할, 연결, 흐름, 용량을 설명함.

출발점은 [기준선 평가](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#43-capture-a-baseline)임. 이후의 평가는 모델을 변경한 뒤 기억이나 자주 사용하는 몇 가지 프롬프트에 의존하는 대신 구체적인 비교 근거를 제공함.

Model Assessment는 **Copilot Agent Kit**의 **Advanced Testing**에서 사용할 수 있음. 개요 화면은 이전 모델과 현재 모델을 각 에이전트의 최신 평가 상태와 함께 보여 주므로, 조사가 필요한 에이전트를 쉽게 찾을 수 있음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/01-zava-agents.png' | relative_url }}" alt="Zava Kit Test Automation으로 필터링된 Model Assessment에서 GPT-6 Luna와 GPT-6.1 Sol, 평가 상태, 최신 결과를 보여 주는 화면." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>개요 화면은 모델 변경을 에이전트의 최신 평가 결과와 연결해 보여 줌.</figcaption>
</figure>

개별 에이전트의 **Model history**에는 실행 날짜, 결과, 제공되는 경우 보고된 크레딧을 포함한 이전 평가가 보존됨. 최신 실행뿐 아니라 과거 평가도 다시 살펴볼 수 있음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/02-model-history.png' | relative_url }}" alt="모델 선택기에 GPT-6.1 Sol이 표시되고 모델 이력에 GPT-6 Luna의 최신 항목이 표시된 Zava Kit Test Automation." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>평가 이력 덕분에 에이전트가 발전하는 동안에도 이전 모델의 결과를 계속 확인할 수 있음.</figcaption>
</figure>

### 평가 중에 일어나는 일

통제된 비교를 하려면 지침, 지식, 도구, 테스트 사례, 채점기를 동일하게 유지해야 함. 다른 사항이 바뀌면 결과와 함께 기록해야 함. 그렇지 않으면 모델이 개선된 것처럼 보여도 실제로는 테스트가 바뀐 것일 수 있고, 성능 저하처럼 보이는 현상에도 다른 설명이 있을 수 있음.

> Model Assessment에서 모델을 변경하면 해당 선택이 원본 에이전트에 저장됨. Kit 테스트 경로는 에이전트를 게시하기도 함. 사용자가 의존하는 에이전트를 변경하지 않도록 개발 또는 테스트 환경의 에이전트에서 모델 변경을 시도해야 함.

평가는 즉시 끝나지 않음. 진행 상황 패널에는 작업이 **Initializing**, **Running evaluations**(또는 **Running Kit tests**), **Scoring results**, **Generating AI analysis** 단계를 거치는 과정이 표시됨. 이를 통해 에이전트가 아직 테스트 사례에 답하고 있는지, 아니면 평가 분석을 준비하고 있는지 명확히 알 수 있음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/08-assessment-progress.png' | relative_url }}" alt="Zava Kit Test Automation 평가의 초기화, 평가 실행, 결과 채점, AI 분석 생성, 완료 단계를 보여 주는 진행 상황." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>진행 상황 패널에는 현재 평가 단계가 표시됨. 패널을 닫아도 평가는 계속 실행됨.</figcaption>
</figure>

## 품질과 사용량은 함께 논의해야 함

이 예제에서는 2026년 11월 16일에 완료된 Copilot Studio 평가 실행을 사용해 **GPT-6 Luna**와 **GPT-6.1 Sol**을 비교함. 두 모델 모두 [Microsoft Copilot harness 모델 지침](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/authoring-agent-model-availability#model-lifecycle-summary)에 일반 공급으로 등재된 OpenAI 모델임. 이는 한 에이전트를 해당 에이전트의 테스트로 평가하는 데모이며, 모델의 벤치마크나 일반적인 순위가 아님.

비교 작업 공간에는 결과가 나란히 배치됨. 모델 추천은 같은 테스트 엔진을 사용하는 완료된 실행을 정확히 두 개 선택했을 때 제공됨.

두 실행의 결과는 다음과 같음.

| 관찰된 결과 | GPT-6 Luna | GPT-6.1 Sol |
| --- | --- | --- |
| 실행 날짜 | 2026년 11월 16일 | 2026년 11월 16일 |
| 통과한 검사 | 14 | 12 |
| 실패한 검사 | 4 | 6 |
| 오류 / 제외 | 0 / 0 | 0 / 0 |
| 실행 평가 배지 | Critical | Critical |
| 공통 검사 통과율 | 77.8% | 66.7% |
| 보고된 평가 크레딧(추정치) | 77.68 | 71.13(일부만 집계됨) |
| 답변 / 채점 크레딧 | 64.87 / 12.81 | 58.29 / 12.84 |

이 실행에서는 GPT-6 Luna가 두 개의 검사를 더 통과함. 앱은 공통 검사의 품질 차이를 근거로 **GPT-6 Luna, Medium confidence**를 추천함. 두 검사는 Luna에서 통과하고 Sol에서 실패했으며, 반대 방향으로 바뀐 검사는 없었음.

크레딧 수치는 별도로 해석해야 함. Sol의 보고된 총량은 **partial**로 표시되어 있으므로, 수치가 작다고 해서 전체적으로 더 저렴했다고 단정할 수 없음. 불완전한 사용량 데이터를 비용 절감 주장으로 바꾸어서는 안 됨. 여기서 유용한 다음 단계는 결과가 바뀐 두 검사를 조사하는 것임.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/03-model-comparison.png' | relative_url }}" alt="Luna 추천, Medium confidence, 공통 검사 18개, Sol의 일부 크레딧 집계 표시와 함께 나란히 배치된 GPT-6 Luna 및 GPT-6.1 Sol 결과." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>추천은 이 비교에서 선호되는 모델을 제시하고 신뢰도와 절충점을 설명함. 두 실행 모두 여전히 Critical 평가 배지를 표시함.</figcaption>
</figure>

비교에는 서로 다른 대화 18개가 아니라 **공통 검사 18개**가 사용됨. 하나의 평가 테스트 사례에 여러 채점 지표가 포함될 수 있음. 공통 검사는 두 실행 모두에 Pass 또는 Fail이 존재하는 검사임. 누락, 오류, 제외 결과는 비교 가능한 통과 결과로 취급되지 않음.

공통 검사 18개라는 규모는 Medium confidence인 이유를 설명함. 해당 작업에 유용한 근거이지만, 프로덕션 결정을 내리기 전에 중요한 차이를 재현하는 과정을 생략할 만큼 충분하지는 않음.

이 추천은 단순히 다른 모델의 의견이 아님. [앱이 코드로 판정과 신뢰도를 계산함](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#63-recommend-model-from-assessment-comparison). AI 프롬프트는 이유와 절충점을 설명함. [근거 기반 LLM 채점 패턴](https://microsoft.github.io/mcscatblog/posts/better-llm-scoring/)에서와 마찬가지로, 이 설명은 규칙을 직접 검토할 수 있는 결정을 뒷받침함.

### 평가 사용량과 평가 분석을 구분하기

표의 수치는 보고된 두 평가 구성 요소를 합한 값임. **answering**은 에이전트가 테스트 사례에 답하는 과정이고, **scoring**은 그 답변을 평가하는 과정임. partial 표시가 나타내듯 Sol의 수치는 불완전함. 어느 열도 평가 워크플로 전체의 모든 사용량을 합한 총계는 아님.

[실행별 크레딧 보고](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#52-copilot-credits)는 Microsoft Copilot harness로 구동되는 에이전트에 대해 Copilot Studio evaluations가 반환한 사용량을 이용함. Kit 테스트는 Copilot Credits를 보고하지 않으며, 일부만 집계된 사용량에는 별도 표시가 붙음.

평가는 결과를 분석하기 위해 AI 프롬프트도 사용함. 저자가 관찰한 AI 분석 실행에서 이 처리에는 **평가당 약 120~150 Copilot Credits**가 사용되었으며, 에이전트가 테스트 사례를 실행할 때의 사용량은 제외된 수치임. 이는 관찰에 기반한 계획용 추정치임. 보고된 답변 및 채점 수치와는 별개임.

이 수치 중 어느 것도 프로덕션의 비용 절감을 예측하지 않음. 더 폭넓은 통제 방법은 [사용량 거버넌스 글](https://microsoft.github.io/mcscatblog/posts/copilot-harness-cost-governance/)에서 다룸.

## AI 요약으로 결과의 맥락 파악하기

개수는 몇 개의 검사가 통과했는지 알려 줌. **AI summary**는 그러한 결과가 에이전트의 작업에 어떤 의미인지 설명하는 데 도움을 줌.

실행 카드 아래의 **AI summary**에는 모델 추천과 실행별 분석이 함께 제공됨. [실행별 요약](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#46-compare-model-runs)은 총계 이상의 내용을 담음. **Works well**은 강점을 설명하고, **Needs attention**은 우려 사항을 강조하며, **What changed**는 개선 또는 성능 저하를 짚어 줌. **Overall** 평가와 해당하는 경우의 **Evidence limits**는 이러한 결과를 균형 있게 바라보도록 도움을 줌.

Zava Kit Test Automation의 요약에서는 유용한 대비가 드러남. Dataverse 도구 사용 작업은 강점인 반면, 테스트와 에이전트 기능에 관한 여러 설명은 분류 검사에서 계속 실패함. GPT-6.1 Sol 요약은 특정 테스트 세트의 테스트를 나열할 때의 응답 품질 저하와 테스트 실행 시작에 관한 키워드 검사 실패도 강조함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/07-ai-summary.png' | relative_url }}" alt="Zava Kit Test Automation의 강점, 분류 관련 우려 사항, 성능이 저하된 검사 두 개를 보여 주는 GPT-6 Luna와 GPT-6.1 Sol의 실행별 AI 요약." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>생성된 요약은 지속적인 분류 실패와 결과가 바뀐 두 검사를 비롯해 조사할 강점과 우려 사항을 드러냄.</figcaption>
</figure>

이는 “검사 여섯 개가 실패했다”보다 유용한 출발점임. 제작자는 에이전트를 여전히 신뢰할 수 있는 영역과 더 자세히 살펴봐야 할 답변 유형을 파악할 수 있음. 다만 생성된 문구는 기록된 결과와 대조해 검증해야 함. 여기서는 Luna의 요약에 **Warning**이라고 쓰여 있지만 실행 카드에는 **Critical**이 기록되어 있음. 생성된 설명이 실행 상태보다 우선하지는 않음.

기억할 만한 구분이 있음. 추천은 선택한 두 실행을 비교하지만, 각 실행의 요약은 해당 실행 자체의 평가와 기록된 기준선 비교를 설명함. 선택한 실행 쌍을 바꾸더라도 **What changed**가 그 두 실행의 새로운 비교로 바뀌는 것은 아님.

요약은 어디를 살펴볼지 결정하는 데 도움을 줄 뿐, 근본 원인을 확정하지 않음. 이를 위해서는 개별 검사가 필요함.

## 가장 유용한 결과는 실패한 검사 하나일 수 있음

요약의 응답 품질 우려 사항은 구체적인 예제로 이어짐. **Test runs**에서는 결과가 테스트 세트별로 묶이고 각 지표가 나란히 표시됨. **Regressed** 보기에는 결과가 바뀐 검사 두 개가 나타남. 다음 요청부터 살펴보겠음.

> Customer Support Case Agent 테스트 세트의 테스트를 보여 줘.

이 요청의 **Response Quality** 검사는 GPT-6 Luna에서 통과하고 GPT-6.1 Sol에서 실패함. 전체 비교를 보면 **Tool and Capability Use**는 두 실행 모두 통과함. 이 구분에 따라 조사 방향이 달라짐. 근거가 가리키는 것은 응답 품질 문제이지, 도구 사용 실패가 입증된 것은 아님.

결과가 바뀐 다른 검사는 “테스트 실행을 시작해 줘”에 대한 **Required Information Coverage**임. 키워드 검사 실패만으로 에이전트가 실행을 시작하지 못했다고 입증되지는 않음. 그렇게 진단하기 전에 기대 문구와 응답을 살펴봐야 함.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/05-regressed-check.png' | relative_url }}" alt="Response Quality와 Required Information Coverage가 GPT-6 Luna의 Pass에서 GPT-6.1 Sol의 Fail로 바뀐 것을 보여 주는 Regressed 보기." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>선택한 실행 간 차이 두 개가 추가 실패를 설명함. 각 행에는 테스트 사례별 보고 크레딧이 유지됨.</figcaption>
</figure>

실패한 검사는 조사할 지점을 알려 줌. 테스트의 기대 결과와 평가 기준을 검토한 뒤 통제된 조건에서 시나리오를 다시 실행해 실패를 이해해야 함.

어느 모델이 덜 믿음직하다는 막연한 인상 대신, 이제는 재현해 볼 가치가 있는 결과를 확보한 것임.

### 해당 작업의 사용량 확인하기

**Test runs** 보기에는 채점 결과와 테스트 세트 소계뿐 아니라 보고된 **테스트 사례별 Copilot Credits**도 표시됨.

테스트 목록 요청의 보고된 사용량은 GPT-6 Luna가 **10.85크레딧**, GPT-6.1 Sol이 **13.46크레딧**임. 이는 테스트 사례의 수치이며, 지표 행마다 별도로 부과되는 요금이 아님. Response Quality 결과와 함께 읽고, Sol의 실행 수준 사용량이 일부만 집계되었다는 경고도 유지해야 함. 이 수치만으로 완전한 비용 비교가 성립하지는 않음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/04-test-results.png' | relative_url }}" alt="테스트 사례별 보고 Copilot Credits와 테스트 세트 소계를 포함해 Zava Kit Test Automation의 평가 결과를 나란히 보여 주는 화면." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>테스트 사례별 사용량은 실행 총계를 더 자세히 보여 줌. 제작자는 작업에 사용된 크레딧과 결과 품질을 비교할 수 있음.</figcaption>
</figure>

## 추천 모델에도 미해결 문제가 남을 수 있음

이 비교에는 또 하나 중요한 세부 사항이 있음. **두 실행 모두 Critical임**.

**Needs attention** 보기는 선호 모델을 고르는 것으로 조사가 끝나지 않는 이유를 설명함. 결과가 바뀐 검사 두 개 외에도 Business Classification 검사 네 개가 두 실행 모두에서 실패함. 이들은 테스트 실행 결과 해석, 테스트 세트 실행, 에이전트 기능 설명, 테스트 유형 설명에 관한 검사임.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/06-needs-attention.png' | relative_url }}" alt="성능이 저하된 검사와 두 실행 모두에서 실패한 Business Classification 검사를 보여 주는 GPT-6 Luna 및 GPT-6.1 Sol의 Needs attention 필터." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>Needs attention은 더 넓은 실패 패턴을 드러냄. Pass에서 Fail로 바뀐 경우와 Fail이 계속되는 경우에는 서로 다른 조사가 필요함.</figcaption>
</figure>

**Recommended**는 두 실행 중 어느 쪽이 더 나은가라는 상대적인 질문에 답함. **Critical**은 해당 실행의 실패 상태를 설명함. 두 실행 모두 문서화된 [실행 상태 규칙](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#51-regression-status)의 실패 검사 임계값을 초과함.

GPT-6 Luna를 선택해도 이 네 가지 실패는 해결되지 않음. 분류 기준과 기대 레이블을 저장된 근거와 여전히 대조해야 함. 에이전트를 수정해야 할 수도 있고, 평가를 수정해야 할 수도 있으며, 둘 다 손봐야 할 수도 있음.

바로 이 지점에서 Model Assessment는 [Agent Review Tool](https://microsoft.github.io/mcscatblog/posts/agent-review-tool/)을 보완함. Model Assessment는 모델에 따라 에이전트의 테스트 수행 결과가 어떠했는지 보여 줌. Agent Review Tool은 지침, Skill, 도구, 평가 범위의 구성 위험을 조사하도록 도움을 줌. 런타임 실패는 이러한 구성 검토에 유용한 출발점이 될 수 있음.

## 근거를 바탕으로 모델 결정하기

이 예제라면 저자는 GPT-6 Luna를 해당 작업에 대해 추가로 조사할 후보로 유지하고, 결과가 바뀐 두 검사를 재현하며, 지속적인 분류 실패를 검토할 것임. 비용에 근거한 결정을 내리기 전에 일부만 집계된 사용량 보고도 해결할 것임. 추천은 이 작업의 우선순위를 정하도록 돕는 것이지, 문제가 없다는 보증서가 아님.

[PDF 내보내기](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#48-review-test-results-and-export)를 이용하면 변경을 검토하는 사람들과 비교 결과를 공유할 수 있음. 검토자는 아직 주의가 필요한 결과와 함께 추천 및 신뢰도를 고려할 수 있음.

Model Assessment는 [Microsoft Marketplace의 Copilot Agent Kit](https://marketplace.microsoft.com/en-us/product/dynamics-365/microsoftpowercatarch.copilotstudiokit2)를 통해 제공됨.

다음 모델 변경 전에는 후보 모델이 무엇을 더 잘해야 하고 무엇을 망가뜨려서는 안 되는지 결정해야 함. 그런 다음 평가로 그 기대를 검증하면 됨.

**새 모델에 에이전트를 맡기기 전에, 그 모델이 어떤 작업을 반드시 제대로 해내야 한다고 생각하는가?**
