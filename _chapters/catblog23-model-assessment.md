---
layout: "chapter"
title: "모델을 바꾸기 전에: Model Assessment로 Copilot Studio 에이전트 평가하기"
short_title: "Model Assessment"
description: "모델별 에이전트 평가 결과와 회귀를 살펴보고 보고된 Copilot Credits를 고려하여 모델을 선택합니다."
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
  <img src="{{ '/assets/catblog/model-assessment/header.png' | relative_url }}" alt="Model Assessment: 모델을 바꾸기 전에. 모델 기록, 품질 및 크레딧 비교, 개별 테스트 결과를 활용해 평가하고 비교하고 조사합니다." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
</figure>

에이전트의 모델을 변경하는 데는 몇 번의 클릭이면 됩니다. 하지만 그 변경을 유지할 가치가 있는지 알아내려면 더 많은 노력이 필요합니다.

에이전트의 모델 수명 주기 관리는 한 번 설정하고 잊어버릴 수 있는 일이 아닙니다. 선도적인 연구소들이 새로운 모델을 내놓으면서 Copilot Studio에서 선택할 수 있는 모델도 계속 달라집니다. [Copilot Studio 에이전트의 AI 모델 수명 주기 관리](https://learn.microsoft.com/en-us/microsoft-copilot-studio/guidance/plan-agent-model-lifecycle)의 지침에 따라 이러한 변화를 정기적으로 검토하고 에이전트의 모델 마이그레이션이 필요한지 판단하세요. Model Assessment는 다른 모델에서 에이전트가 어떻게 동작하는지 테스트하고 그 결과를 현재 모델과 비교함으로써 마이그레이션을 준비하도록 돕습니다.

다른 모델은 더 나은 설명을 작성하면서도 도구를 활용한 답변의 세부 사항을 놓칠 수 있습니다. 같은 테스트를 통과하더라도 더 많은 크레딧을 소비할 수도 있습니다. 좋은 대화 몇 번만으로는 어떤 절충이 발생하는지 알 수 없습니다.

[Copilot Agent Kit](https://learn.microsoft.com/en-us/microsoft-copilot-studio/guidance/kit-overview)의 일부인 **Model Assessment**는 메이커가 에이전트 테스트를 활용해 이 결정을 평가하도록 돕습니다. 평가 기록, 나란히 표시되는 결과, 모델 추천, 보고된 Copilot Credits를 하나의 작업 공간에 모아줍니다.

질문은 일반적으로 어떤 모델이 가장 좋은가가 아닙니다. **이 에이전트가 사용자에게 필요한 작업을 수행할 때 어떤 모델이 더 잘 작동하는가**입니다.

메이커가 테스트 세트와 결과를 다루도록 돕는 데모 에이전트 **Zava Kit Test Automation**을 살펴보겠습니다. 이 에이전트의 평가 결과는 모델을 결정할 때 통과율 이상의 정보가 필요한 이유를 보여줍니다.

## 좋은 대화만으로 모델을 선택할 수는 없습니다

사용자가 의존하는 작업을 테스트하세요. 지원 에이전트라면 올바른 문제 해결 지침을 찾는 일일 수 있고, 온보딩 에이전트라면 정책 질문에 정확하게 답하는 일일 수 있습니다. 모델 변경이 유용하려면 다른 작업을 망가뜨리지 않으면서 해당 작업을 개선해야 합니다.

Model Assessment는 **Microsoft Copilot harness**와 **Standard harness** 에이전트를 모두 지원하며, [두 가지 테스트 경로](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#33-make-an-agent-eligible)가 있습니다.

**Copilot Studio evaluations**는 두 harness를 모두 지원합니다. 평가 테스트 세트를 만들고 이름에 `MODELCHECK`를 포함한 뒤 활성 상태로 유지하세요. 이 평가는 저장된 초안을 평가합니다.

**Copilot Agent Kit 테스트 자동화**는 Copilot Studio evaluations의 대안으로, 현재 Standard harness 에이전트만 지원합니다. 파이프라인이 활성화된 **Agent Configuration**과 Kit 테스트 세트를 구성하세요. Kit 테스트는 게시된 에이전트를 평가합니다.

[설정 가이드](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#2-prerequisites)에는 필요한 역할, 연결, 흐름, 용량이 설명되어 있습니다.

출발점은 [기준선 평가](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#43-capture-a-baseline)입니다. 이후 평가를 통해 메이커는 기억이나 자주 사용하는 몇 가지 프롬프트에 의존하는 대신, 모델 변경 후 비교할 구체적인 근거를 얻습니다.

Model Assessment는 **Copilot Agent Kit**의 **Advanced Testing** 아래에서 사용할 수 있습니다. 개요 화면에는 각 에이전트의 최신 평가 상태와 함께 이전 모델과 현재 모델이 표시되어, 조사가 필요한 에이전트를 더 쉽게 찾을 수 있습니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/01-zava-agents.png' | relative_url }}" alt="Zava Kit Test Automation으로 필터링된 Model Assessment에 GPT-6 Luna와 GPT-6.1 Sol, 평가 상태 및 최신 결과가 표시된 화면" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>개요 화면에서 모델 변경과 에이전트의 최신 평가 결과를 연결해 볼 수 있습니다.</figcaption>
</figure>

개별 에이전트의 **Model history**에는 실행 날짜와 결과, 가능한 경우 보고된 크레딧을 포함해 이전 평가가 보존됩니다. 최신 실행뿐 아니라 이전 평가도 다시 살펴볼 수 있습니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/02-model-history.png' | relative_url }}" alt="Zava Kit Test Automation의 모델 선택기에 GPT-6.1 Sol이, 최신 모델 기록 항목에 이전 모델 GPT-6 Luna가 표시된 화면" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>평가 기록을 통해 에이전트가 발전하는 동안 이전 모델 결과도 계속 확인할 수 있습니다.</figcaption>
</figure>

### 평가 중에는 어떤 일이 일어날까요?

통제된 비교를 위해 지침, 지식, 도구, 테스트 사례, 채점기(grader)를 일정하게 유지하세요. 다른 것이 변경된다면 결과와 함께 기록하세요. 그렇지 않으면 겉보기에 모델이 개선된 것처럼 보여도 테스트가 바뀐 것일 수 있고, 회귀처럼 보이는 현상에도 다른 설명이 있을 수 있습니다.

> Model Assessment를 통해 모델을 변경하면 그 선택이 원본 에이전트에 저장됩니다. Kit 테스트 경로는 에이전트도 게시합니다. 사용자가 의존하는 에이전트를 변경하지 않도록 개발 또는 테스트 환경의 에이전트에서 모델 변경을 시도하세요.

평가는 즉시 완료되지 않습니다. 진행 패널에는 **Initializing**, **Running evaluations**(또는 **Running Kit tests**), **Scoring results**, **Generating AI analysis** 단계를 거치는 작업이 표시됩니다. 따라서 에이전트가 아직 테스트 사례에 답하고 있는지, 아니면 평가가 분석을 준비하고 있는지 알 수 있습니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/08-assessment-progress.png' | relative_url }}" alt="Zava Kit Test Automation의 평가 진행 화면에 초기화, 평가 실행, 결과 채점, AI 분석 생성 및 완료 단계가 표시된 모습" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>진행 패널에 현재 평가 단계가 표시됩니다. 패널을 닫아도 평가는 계속 실행됩니다.</figcaption>
</figure>

## 품질과 소비량을 함께 논의해야 합니다

이 예제에서는 2026년 11월 16일에 완료된 Copilot Studio evaluation 실행을 사용하여 **GPT-6 Luna**와 **GPT-6.1 Sol**을 비교합니다. 두 모델 모두 [Microsoft Copilot harness 모델 가이드](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/authoring-agent-model-availability#model-lifecycle-summary)에 일반 공급으로 명시된 OpenAI 모델입니다. 이는 하나의 에이전트를 해당 테스트로 평가하는 예시이지 벤치마크나 모델의 일반적인 순위가 아닙니다.

비교 작업 공간에는 결과가 나란히 표시됩니다. 동일한 테스트 엔진을 사용해 완료된 실행이 정확히 두 개일 때 모델 추천을 사용할 수 있습니다.

두 실행의 결과는 다음과 같습니다.

| 관찰된 결과 | GPT-6 Luna | GPT-6.1 Sol |
| --- | --- | --- |
| 실행 날짜 | 2026년 11월 16일 | 2026년 11월 16일 |
| 통과한 검사 | 14 | 12 |
| 실패한 검사 | 4 | 6 |
| 오류 / 제외 | 0 / 0 | 0 / 0 |
| 실행 평가 배지 | Critical | Critical |
| 공통 검사 통과율 | 77.8% | 66.7% |
| 보고된 평가 크레딧(추정) | 77.68 | 71.13 (부분) |
| 답변 / 채점 크레딧 | 64.87 / 12.81 | 58.29 / 12.84 |

이 실행에서 GPT-6 Luna는 검사를 두 개 더 통과했습니다. 앱은 공통 검사의 품질 차이에 근거하여 **GPT-6 Luna, Medium 신뢰도**를 추천합니다. 두 검사는 Luna에서 통과하고 Sol에서 실패했으며, 반대인 검사는 없었습니다.

크레딧 수치는 별도로 해석해야 합니다. Sol의 보고된 총량은 **부분적(partial)**이라고 표시되어 있으므로, 수치가 더 작다고 해서 전체적으로 비용이 더 적게 들었다는 뜻은 아닙니다. 불완전한 소비 데이터를 비용 절감 주장으로 바꾸어서는 안 됩니다. 여기서 유용한 다음 단계는 달라진 두 검사를 조사하는 것입니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/03-model-comparison.png' | relative_url }}" alt="GPT-6 Luna와 GPT-6.1 Sol을 나란히 비교한 결과. Luna 추천, Medium 신뢰도, 공통 검사 18개, Sol의 부분 크레딧 표시가 보입니다." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>추천은 이 비교에서 선호하는 모델을 제시하고 신뢰도와 절충점을 설명합니다. 두 실행 모두 여전히 Critical 평가 배지를 표시합니다.</figcaption>
</figure>

이 비교에는 별도의 대화 18개가 아니라 **공통 검사 18개**가 사용됩니다. 하나의 평가 테스트 사례에 여러 채점 지표가 있을 수 있습니다. 공통 검사는 두 실행 모두에서 Pass 또는 Fail 결과가 있는 검사이며, 누락, 오류 및 제외 결과는 비교 가능한 통과로 취급하지 않습니다.

공통 검사 18개라는 점은 Medium 신뢰도를 설명해 줍니다. 이 작업들에 유용한 근거이지만, 프로덕션 결정을 내리기 전에 중요한 차이를 재현하는 단계를 생략할 만큼 충분하지는 않습니다.

이 추천은 단순히 또 다른 모델의 의견이 아닙니다. [앱이 코드에서 판정과 신뢰도를 계산합니다](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#63-recommend-model-from-assessment-comparison). AI 프롬프트는 이유와 절충점을 설명합니다. [근거 기반 LLM 채점 패턴](https://microsoft.github.io/mcscatblog/posts/better-llm-scoring/)에서처럼 이 설명은 규칙을 확인할 수 있는 의사결정을 뒷받침합니다.

### 평가 소비량과 평가 분석을 구분하기

표의 수치는 보고된 평가 소비량의 두 구성 요소를 합한 것입니다. 에이전트가 테스트 사례에 응답하는 **답변(answering)**과 그 답변을 평가하는 **채점(scoring)**입니다. 부분적이라는 표시에서 알 수 있듯이 Sol의 수치는 불완전합니다. 어느 열도 평가 워크플로 전체의 총비용은 아닙니다.

[실행별 크레딧 보고](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#52-copilot-credits)는 Microsoft Copilot harness 기반 에이전트에 대해 Copilot Studio evaluations가 반환한 소비량을 사용합니다. Kit 테스트는 Copilot Credits를 보고하지 않으며, 부분적인 소비량은 표시됩니다.

평가는 결과를 분석하는 데에도 AI 프롬프트를 사용합니다. 제가 관찰한 AI 분석 실행에서는 이 처리에 **평가당 약 120~150 Copilot Credits**가 소비되었으며, 에이전트가 테스트 사례를 실행할 때 소비한 양은 제외됩니다. 이는 관찰에 기반한 계획용 추정치입니다. 보고된 답변 및 채점 수치와는 별개입니다.

이 수치 중 어느 것도 프로덕션 비용 절감을 예측하지는 않습니다. 더 폭넓은 통제 방법은 [소비량 거버넌스 글](https://microsoft.github.io/mcscatblog/posts/copilot-harness-cost-governance/)에서 다룹니다.

## AI 요약으로 결과의 맥락 파악하기

숫자는 통과한 검사 수를 알려줍니다. **AI summary**는 그 결과가 에이전트의 작업에 어떤 의미인지 설명하는 데 도움이 됩니다.

실행 카드 아래의 **AI summary**는 모델 추천과 각 실행에 대한 별도의 분석을 함께 보여줍니다. [실행별 요약](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#46-compare-model-runs)은 단순 합계를 넘어섭니다. **Works well**은 강점을 설명하고, **Needs attention**은 우려 사항을 강조하며, **What changed**는 개선 또는 회귀를 짚어줍니다. **Overall** 평가와 해당하는 경우의 **Evidence limits**는 이러한 결과를 적절한 관점에서 이해하도록 돕습니다.

Zava Kit Test Automation의 요약은 유용한 대비를 보여줍니다. Dataverse 도구 사용 작업은 강점인 반면, 테스트와 에이전트의 기능에 관한 여러 설명은 계속해서 분류 검사에 실패합니다. GPT-6.1 Sol 요약은 특정 테스트 세트의 테스트를 나열할 때 발생한 응답 품질 회귀와 테스트 실행을 시작하는 작업에서 실패한 키워드 검사도 강조합니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/07-ai-summary.png' | relative_url }}" alt="GPT-6 Luna와 GPT-6.1 Sol의 실행별 AI 요약에 Zava Kit Test Automation의 강점, 분류 관련 우려 및 회귀한 두 검사가 표시된 화면" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>생성된 요약은 지속적인 분류 실패와 달라진 두 검사를 비롯해 조사할 강점과 우려 사항을 드러냅니다.</figcaption>
</figure>

이는 단순히 “검사 여섯 개가 실패했다”는 것보다 더 유용한 출발점입니다. 메이커는 에이전트가 여전히 신뢰할 만한 부분과 더 면밀히 살펴볼 답변 유형을 알 수 있습니다. 다만 생성된 문구는 기록된 결과와 대조해 확인해야 합니다. 이 예에서는 Luna의 요약에 **Warning**이라고 쓰여 있지만 실행 카드에는 **Critical**로 기록되어 있습니다. 생성된 설명이 실행 상태보다 우선하지는 않습니다.

한 가지 구분을 기억할 필요가 있습니다. 추천은 선택한 두 실행을 비교하지만, 각 실행의 요약은 해당 실행 자체의 평가와 기록된 기준선 비교를 설명합니다. 선택한 실행 쌍을 바꾼다고 해서 **What changed**가 그 두 실행의 새로운 비교로 바뀌지는 않습니다.

요약은 어디를 살펴볼지 결정하는 데 도움이 되지만 근본 원인을 밝혀주지는 않습니다. 그러려면 개별 검사를 살펴봐야 합니다.

## 가장 유용한 결과는 실패한 검사 하나일 수 있습니다

요약의 응답 품질 우려는 구체적인 예로 이어집니다. **Test runs**에서는 결과가 테스트 세트별로 그룹화되고 각 지표가 나란히 표시됩니다. **Regressed** 보기에는 달라진 검사 두 개가 표시됩니다. 다음 요청부터 살펴보겠습니다.

> Customer Support Case Agent 테스트 세트의 테스트를 보여주세요.

이 요청의 **Response Quality** 검사는 GPT-6 Luna에서 통과하고 GPT-6.1 Sol에서 실패했습니다. 전체 비교를 보면 **Tool and Capability Use**는 두 실행 모두에서 통과했습니다. 이 차이에 따라 조사 방향이 달라집니다. 근거가 가리키는 것은 응답 품질 문제이지, 도구 사용 실패가 입증되었다는 것이 아닙니다.

다른 하나는 “테스트 실행을 시작하세요”에 대한 **Required Information Coverage** 검사입니다. 키워드 검사 실패만으로 에이전트가 실행을 시작하지 못했다고 입증할 수는 없습니다. 그렇게 진단하기 전에 기대되는 문구와 응답을 확인하세요.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/05-regressed-check.png' | relative_url }}" alt="Regressed 보기에서 Response Quality와 Required Information Coverage가 GPT-6 Luna의 Pass에서 GPT-6.1 Sol의 Fail로 바뀐 모습" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>선택한 실행 간 차이 두 가지가 추가 실패를 설명합니다. 각 행에는 테스트 사례별로 보고된 크레딧도 유지됩니다.</figcaption>
</figure>

실패한 검사는 조사할 지점을 알려줍니다. 테스트의 기대 결과와 평가 기준을 검토한 다음, 통제된 조건에서 시나리오를 다시 실행하여 실패를 이해하세요.

이제 한 모델이 덜 신뢰할 만하다는 막연한 인상 대신 재현해 볼 만한 결과를 얻었습니다.

### 해당 작업의 소비량 확인하기

**Test runs** 보기에는 채점 결과 및 테스트 세트별 소계와 함께 보고된 **테스트 사례당 Copilot Credits**도 표시됩니다.

테스트 목록을 요청한 사례에서 보고된 소비량은 GPT-6 Luna가 **10.85 크레딧**, GPT-6.1 Sol이 **13.46 크레딧**입니다. 이 수치는 각 지표 행마다 별도로 부과된 비용이 아니라 테스트 사례에 해당합니다. Response Quality 결과와 함께 해석하되 Sol의 실행 단위 소비량이 부분적이라는 경고를 계속 고려하세요. 이 수치만으로 완전한 비용 비교를 할 수는 없습니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/04-test-results.png' | relative_url }}" alt="Zava Kit Test Automation의 평가 결과가 나란히 표시되고 테스트 사례당 보고된 Copilot Credits와 테스트 세트별 소계가 포함된 화면" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>테스트 사례별 소비량은 실행 총량에 세부 정보를 더합니다. 메이커는 작업에 사용된 크레딧과 결과의 품질을 비교할 수 있습니다.</figcaption>
</figure>

## 추천 모델에도 해결되지 않은 문제가 있을 수 있습니다

비교에서 중요한 세부 사항이 하나 더 있습니다. **두 실행 모두 Critical입니다.**

**Needs attention** 보기는 선호하는 모델을 찾았다고 해서 조사가 끝나는 것은 아닌 이유를 설명합니다. 달라진 두 검사 외에도 Business Classification 검사 네 개가 두 실행 모두에서 실패합니다. 이 검사들은 테스트 실행 결과 해석, 테스트 세트 실행, 에이전트 기능 설명, 테스트 유형 설명과 관련됩니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/06-needs-attention.png' | relative_url }}" alt="GPT-6 Luna와 GPT-6.1 Sol의 Needs attention 필터에 회귀한 검사와 두 실행 모두에서 실패한 Business Classification 검사가 표시된 화면" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>Needs attention은 더 넓은 실패 패턴을 보여줍니다. Pass에서 Fail로 바뀐 결과와 Fail에서 Fail로 유지된 결과는 서로 다른 조사가 필요합니다.</figcaption>
</figure>

**Recommended**는 상대적인 질문, 즉 두 실행 중 어느 쪽이 선호되는지에 답합니다. **Critical**은 실행의 실패 상태를 설명합니다. 두 실행 모두 문서화된 [실행 상태 규칙](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#51-regression-status)의 실패 검사 임계값을 초과합니다.

GPT-6 Luna를 선택해도 그 네 가지 실패가 해결되지는 않습니다. 분류 기준과 기대 레이블을 저장된 근거와 대조해 확인해야 합니다. 에이전트를 수정해야 할 수도 있고, 평가를 수정해야 할 수도 있으며, 둘 다 손봐야 할 수도 있습니다.

이 지점에서 Model Assessment는 [Agent Review Tool](https://microsoft.github.io/mcscatblog/posts/agent-review-tool/)을 보완합니다. Model Assessment는 모델별로 에이전트가 테스트에서 어떻게 수행했는지 보여줍니다. Agent Review Tool은 지침, 스킬, 도구, 평가 범위의 구성 위험을 조사하도록 돕습니다. 런타임 실패는 이러한 구성 검토의 유용한 출발점이 될 수 있습니다.

## 모델 결정에 근거를 가져오세요

이 예에서 저는 GPT-6 Luna를 이 작업들을 위해 더 조사할 후보로 유지하고, 달라진 두 검사를 재현하며, 지속적으로 실패하는 분류 검사를 검토하겠습니다. 비용에 근거한 결정을 내리기 전에 부분적인 소비량 보고도 해결하겠습니다. 추천은 이 작업의 우선순위를 정하는 데 도움이 될 뿐, 문제가 없다는 보증서는 아닙니다.

[PDF 내보내기](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#48-review-test-results-and-export)를 이용하면 변경을 검토하는 사람들과 비교 결과를 공유할 수 있습니다. 이들은 추천과 그 신뢰도를 여전히 주의가 필요한 결과와 함께 살펴볼 수 있습니다.

Model Assessment는 [Microsoft Marketplace의 Copilot Agent Kit](https://marketplace.microsoft.com/en-us/product/dynamics-365/microsoftpowercatarch.copilotstudiokit2)를 통해 사용할 수 있습니다.

다음에 모델을 변경하기 전에 후보 모델이 무엇을 더 잘해야 하고 무엇을 망가뜨려서는 안 되는지 결정하세요. 그런 다음 평가를 통해 그 기대를 검증하세요.

**새 모델을 에이전트에 믿고 맡기기 전에, 어떤 작업을 반드시 제대로 수행해야 할까요?**
