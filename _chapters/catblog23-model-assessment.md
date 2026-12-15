---
layout: "chapter"
title: "모델을 바꾸기 전에: Model Assessment로 Copilot Studio 에이전트 평가하기"
short_title: "Model Assessment"
description: "Model Assessment로 Copilot Studio 에이전트를 여러 모델에서 비교하고, 공통 평가 항목과 회귀를 살펴보며, 보고된 Copilot Credits를 검토해 모델을 선택한다."
order: 23
date: 2026-11-12
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/model-assessment/"
source_author: "patilravikiran"
source_published: "2026-11-12"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/model-assessment/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/)(Microsoft Copilot Studio CAT)의 patilravikiran(@patilravikiran)이 2026-11-12에 게시한 원문 [Before you switch models: Assess your Copilot Studio agent with Model Assessment](https://microsoft.github.io/mcscatblog/posts/model-assessment/)의 한글 번역임. 원문 표현이 우선함.
</div>

에이전트의 모델을 바꾸는 데는 몇 번의 클릭이면 충분하다. 하지만 변경을 유지할 가치가 있는지 판단하려면 더 많은 노력이 필요하다.

에이전트의 모델 수명 주기를 관리하는 일은 "설정하고 잊어버리는" 작업이 아니다. 프런티어 연구소에서 새 모델을 내놓으면서 Copilot Studio에서 선택할 수 있는 모델은 계속 바뀐다. [Copilot Studio 에이전트의 AI 모델 수명 주기 관리](https://learn.microsoft.com/en-us/microsoft-copilot-studio/guidance/plan-agent-model-lifecycle) 지침에 따라 이러한 변경 사항을 정기적으로 검토하고 에이전트를 마이그레이션해야 하는지 판단한다. Model Assessment는 다른 모델에서 에이전트의 성능을 테스트하고 현재 모델의 결과와 비교해 마이그레이션을 준비하도록 돕는다.

다른 모델은 더 나은 설명을 작성하면서도 도구를 사용하는 답변의 세부 사항을 놓칠 수 있다. 같은 테스트를 통과하면서 크레딧은 더 많이 사용할 수도 있다. 대화 몇 건만으로는 어떤 절충을 하고 있는지 알기 어렵다.

[Copilot Agent Kit](https://learn.microsoft.com/en-us/microsoft-copilot-studio/guidance/kit-overview)의 일부인 **Model Assessment**는 에이전트의 테스트를 사용해 이러한 결정을 평가하도록 돕는다. 평가 기록, 나란히 비교하는 결과, 모델 추천, 보고된 Copilot Credits를 하나의 작업 공간에 모은다.

중요한 질문은 전반적으로 어떤 모델이 가장 좋은지가 아닙니다. **사용자가 수행해야 하는 작업에서 이 에이전트에 더 잘 맞는 모델은 무엇인가?**

테스트 세트와 결과를 다루도록 메이커를 돕는 데모 에이전트 **Zava Kit Test Automation**을 살펴본다. 이 에이전트의 평가는 모델을 결정할 때 통과율 이상을 고려해야 하는 이유를 보여 준다.

## 좋은 대화만으로 모델을 선택할 수 없는 이유

사용자가 의존하는 작업을 테스트한다. 지원 에이전트라면 올바른 문제 해결 지침을 찾는 것일 수 있고, 온보딩 에이전트라면 정책 질문에 정확히 답하는 것일 수 있다. 모델 변경은 다른 작업을 깨뜨리지 않으면서 그러한 작업을 개선할 때만 유용하다.

Model Assessment는 **Microsoft Copilot harness**와 **Standard harness** 에이전트 모두를 지원하며, [두 가지 테스트 경로](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#33-make-an-agent-eligible)를 제공한다.

**Copilot Studio 평가**는 두 하네스를 모두 지원한다. 평가 테스트 세트를 만들고 이름에 `MODELCHECK`를 포함한 뒤 활성 상태로 유지한다. 이러한 평가는 저장된 초안을 평가한다.

**Copilot Agent Kit 테스트 자동화**는 현재 Standard harness 에이전트만 지원하며 Copilot Studio 평가의 대안으로 사용할 수 있다. 파이프라인이 활성화된 **Agent Configuration**과 Kit 테스트 세트를 구성한다. Kit 테스트는 게시된 에이전트를 평가한다.

[설정 가이드](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#2-prerequisites)에는 필요한 역할, 연결, 흐름 및 용량이 안내되어 있다.

시작점은 [기준선 평가](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#43-capture-a-baseline)다. 이후 평가를 진행하면 메이커는 모델을 변경한 후 기억이나 자주 사용하는 프롬프트 몇 개에 의존하는 대신 구체적인 비교 자료를 얻을 수 있다.

Model Assessment는 **Copilot Agent Kit**의 **Advanced Testing** 아래에 있다. 개요 화면에서 이전 모델과 현재 모델을 함께 보여 주고 각 에이전트의 최신 평가 상태를 표시하므로 조사가 필요한 에이전트를 더 쉽게 찾을 수 있다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/01-zava-agents.png' | relative_url }}" alt="Zava Kit Test Automation으로 필터링된 Model Assessment 화면. GPT-6 Luna와 GPT-6.1 Sol, 평가 상태, 최신 결과를 보여준다." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>개요 화면에서 모델 변경을 에이전트의 최신 평가 결과와 연결해 살펴볼 수 있다.</figcaption>
</figure>

개별 에이전트의 **Model history**에는 실행 날짜, 결과, 확인 가능한 경우 보고된 크레딧 등 이전 평가가 보존된다. 최신 실행뿐 아니라 이전 평가도 다시 확인할 수 있다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/02-model-history.png' | relative_url }}" alt="모델 선택기에서 GPT-6.1 Sol이 선택되고 GPT-6 Luna를 사용한 최신 모델 기록 항목이 표시된 Zava Kit Test Automation." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>평가 기록을 통해 에이전트가 발전하는 동안 이전 모델 결과도 계속 확인할 수 있다.</figcaption>
</figure>

### 평가 중에는 어떤 일이 일어나는가

통제된 비교를 위해 지침, 지식, 도구, 테스트 사례, 평가 기준을 동일하게 유지한다. 다른 항목을 변경한다면 결과와 함께 기록한다. 그렇지 않으면 모델이 개선된 것처럼 보이는 이유가 테스트 변경일 수 있고, 회귀처럼 보이는 현상에는 다른 원인이 있을 수 있다.

> Model Assessment를 통해 모델을 바꾸면 해당 선택이 원본 에이전트에 저장된다. Kit 테스트 경로에서는 에이전트도 게시된다. 사용자가 의존하는 에이전트를 변경하지 않도록 개발 또는 테스트 환경의 에이전트에서 모델 변경을 시도한다.

평가는 즉시 끝나지 않는다. 진행 패널에서 **Initializing**, **Running evaluations**(또는 **Running Kit tests**), **Scoring results**, **Generating AI analysis** 단계가 진행되는 것을 확인할 수 있다. 따라서 에이전트가 아직 테스트 사례에 답하는 중인지, 평가 결과를 분석하는 중인지 파악할 수 있다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/08-assessment-progress.png' | relative_url }}" alt="초기화, 평가 실행, 결과 채점, AI 분석 생성, 완료 단계를 보여 주는 Zava Kit Test Automation 평가 진행 화면." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>진행 패널에서 현재 평가 단계를 확인할 수 있다. 패널을 닫아도 평가는 계속 실행된다.</figcaption>
</figure>

## 품질과 사용량은 함께 논의해야 함

이 예제에서는 2026년 11월 16일에 완료된 Copilot Studio 평가 실행을 사용해 **GPT-6 Luna**와 **GPT-6.1 Sol**을 비교한다. 두 모델 모두 [Microsoft Copilot harness 모델 가이드](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/authoring-agent-model-availability#model-lifecycle-summary)에 일반 공급으로 등재된 OpenAI 모델이다. 이는 하나의 에이전트를 해당 테스트로 평가하는 예시이지, 모델 벤치마크나 일반적인 순위가 아니다.

비교 작업 공간에서는 결과를 나란히 보여 준다. 동일한 테스트 엔진을 사용한 완료된 실행 두 건이 있을 때 모델 추천이 제공된다.

두 실행의 결과는 다음과 같다.

| 관찰 결과 | GPT-6 Luna | GPT-6.1 Sol |
| --- | --- | --- |
| 실행 날짜 | 2026년 11월 16일 | 2026년 11월 16일 |
| 통과한 검사 | 14 | 12 |
| 실패한 검사 | 4 | 6 |
| 오류 / 제외 | 0 / 0 | 0 / 0 |
| 실행 평가 배지 | Critical | Critical |
| 공통 검사 통과율 | 77.8% | 66.7% |
| 보고된 평가 크레딧(추정치) | 77.68 | 71.13 (부분) |
| 답변 생성 / 채점 크레딧 | 64.87 / 12.81 | 58.29 / 12.84 |

이 실행에서 GPT-6 Luna는 검사를 두 개 더 통과했다. 앱은 공통 검사에서의 품질 차이를 근거로 **GPT-6 Luna, Medium confidence**를 추천한다. Luna는 두 검사를 통과했고 Sol은 같은 검사를 통과하지 못했으며, 반대 결과를 보인 검사는 없었다.

크레딧 수치는 별도로 해석해야 한다. Sol의 보고된 합계에는 **부분** 표시가 있으므로 더 낮은 숫자가 전체적으로 더 저렴했다는 뜻은 아니다. 불완전한 사용량 데이터를 절감 주장으로 바꾸지 않는다. 이 경우 다음으로 할 일은 변경된 두 검사를 조사하는 것이다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/03-model-comparison.png' | relative_url }}" alt="GPT-6 Luna 추천, Medium confidence, 공통 검사 18개, Sol의 부분 크레딧 표시가 있는 GPT-6 Luna와 GPT-6.1 Sol 나란히 비교 결과." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>추천은 이 비교에서 선호하는 모델과 신뢰도, 절충점을 설명한다. 두 실행 모두 Critical 평가 배지를 표시한다.</figcaption>
</figure>

비교에는 서로 다른 대화 18건이 아니라 **공통 검사 18개**가 사용된다. 하나의 평가 테스트 사례에는 여러 채점 지표가 포함될 수 있다. 공통 검사는 두 실행 모두 Pass 또는 Fail인 검사이며, 누락·오류·제외 결과는 비교 가능한 통과로 취급하지 않는다.

공통 검사 18개는 신뢰도가 Medium인 이유를 설명한다. 해당 작업에 유용한 근거이지만, 프로덕션 결정을 내리기 전에 중요한 차이를 재현하는 절차를 생략할 만큼 충분하지는 않다.

이 추천은 단순히 다른 모델이 제시한 의견이 아니다. [앱은 코드에서 판정과 신뢰도를 계산한다](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#63-recommend-model-from-assessment-comparison). AI 프롬프트가 이유와 절충점을 설명한다. [근거를 바탕으로 LLM 점수를 매기는 패턴](https://microsoft.github.io/mcscatblog/posts/better-llm-scoring/)과 마찬가지로, 이 설명은 규칙을 살펴볼 수 있는 결정을 뒷받침한다.

### 평가 사용량과 평가 분석을 구분하기

표의 수치에는 보고된 평가 구성 요소 두 가지, 즉 에이전트가 테스트 사례에 답하는 **답변 생성**과 답변을 평가하는 **채점**이 함께 표시된다. 부분 표시가 알려 주듯 Sol 수치는 불완전하다. 어느 열도 평가 워크플로 전체의 총량이 아니다.

[실행별 크레딧 보고](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#52-copilot-credits)는 Microsoft Copilot harness를 사용하는 에이전트의 Copilot Studio 평가가 반환한 사용량을 활용한다. Kit 테스트는 Copilot Credits를 보고하지 않으며, 부분 사용량에는 표시가 붙는다.

평가에서는 결과 분석을 위한 AI 프롬프트도 사용한다. 관찰한 AI 분석 실행에서는 에이전트가 테스트 사례를 실행하며 사용한 양을 제외하고 평가당 약 **120–150 Copilot Credits**가 소비됐다. 이는 계획 수립을 위한 관찰 기반 추정치이며, 보고된 답변 생성 및 채점 수치와는 별개다.

이러한 수치 중 어느 것도 프로덕션에서 절감될 비용을 예측하지 않는다. 더 폭넓은 제어 방법은 [소비량 거버넌스 관련 글](https://microsoft.github.io/mcscatblog/posts/copilot-harness-cost-governance/)에서 다룬다.

## AI 요약으로 결과의 맥락 파악하기

검사 수는 몇 개가 통과했는지 알려 준다. **AI summary**는 그러한 결과가 에이전트의 작업에 어떤 의미인지 설명하는 데 도움을 준다.

실행 카드 아래의 **AI summary**에는 모델 추천과 각 실행에 대한 별도의 분석이 함께 표시된다. [실행별 요약](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#46-compare-model-runs)은 합계를 넘어 **Works well**에서 강점을, **Needs attention**에서 우려 사항을, **What changed**에서 개선 또는 회귀를 알려 준다. 적용 가능한 경우 **Overall** 평가와 **Evidence limits**를 통해 결과를 맥락에 맞게 해석할 수 있다.

Zava Kit Test Automation의 요약은 유용한 대비를 짚는다. Dataverse 도구 사용 작업은 강점인 반면, 테스트와 에이전트의 기능에 관한 여러 설명은 계속 분류 검사에 실패한다. GPT-6.1 Sol 요약은 특정 테스트 세트의 테스트를 나열할 때 응답 품질이 저하된 점과 테스트 실행을 시작하는 키워드 검사가 실패한 점도 강조한다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/07-ai-summary.png' | relative_url }}" alt="Zava Kit Test Automation의 GPT-6 Luna와 GPT-6.1 Sol 실행별 AI 요약. 강점, 분류 관련 우려, 회귀한 두 검사 등을 보여준다." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>생성된 요약은 지속적인 분류 실패와 변경된 두 검사 등 조사할 강점과 우려 사항을 드러낸다.</figcaption>
</figure>

이는 "검사 6개가 실패했다"는 말보다 유용한 출발점이다. 메이커는 에이전트가 계속 안정적으로 처리하는 영역과 더 자세히 살펴볼 답변 유형을 파악할 수 있다. 생성된 표현은 기록된 결과와 대조해 검증한다. 여기서 Luna의 요약에는 **Warning**이라고 표시되어 있지만 실행 카드에는 **Critical**이라고 기록되어 있다. 생성된 문구가 실행 상태를 덮어쓰지는 않는다.

추천은 선택한 모델 쌍을 비교하는 반면, 각 실행의 요약은 해당 실행의 평가와 기록된 기준선 비교를 설명한다는 점에 유의한다. 선택한 쌍을 바꿔도 **What changed**가 그 두 실행의 새로운 비교로 바뀌지는 않는다.

요약은 어디를 살펴볼지 결정하는 데 도움을 주지만 근본 원인을 확정하지는 않는다. 이를 위해 개별 검사를 살펴본다.

## 가장 유용한 결과는 실패한 검사 하나일 수 있음

요약에 나온 응답 품질 문제는 구체적인 사례로 이어진다. **Test runs**에서는 결과를 테스트 세트별로 묶고 각 지표를 나란히 보여 준다. **Regressed** 보기에는 변경된 검사 두 개가 표시된다. 다음 요청부터 살펴본다.

> Customer Support Case Agent 테스트 세트의 테스트를 보여 줘.

이 요청의 **Response Quality** 검사는 GPT-6 Luna에서 통과하고 GPT-6.1 Sol에서 실패했다. 전체 비교를 보면 **Tool and Capability Use**는 두 실행 모두 통과했다. 이 차이는 조사의 방향을 바꾼다. 근거가 가리키는 것은 응답 품질 문제이지, 도구 사용 실패가 입증된 것은 아니다.

변경된 다른 검사는 "Start a test run"의 **Required Information Coverage**다. 키워드 검사 실패만으로 에이전트가 실행을 시작하지 못했다고 단정할 수는 없다. 그런 진단을 내리기 전에 기대 문구와 응답을 살펴본다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/05-regressed-check.png' | relative_url }}" alt="GPT-6 Luna에서는 Pass였지만 GPT-6.1 Sol에서는 Fail로 바뀐 Response Quality 및 Required Information Coverage 검사 두 개를 보여 주는 Regressed 화면." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>선택한 두 실행의 차이로 추가 실패가 설명된다. 각 행에는 테스트 사례별 보고 크레딧이 유지된다.</figcaption>
</figure>

실패한 검사는 조사할 지점을 알려 준다. 테스트의 기대 결과와 평가 기준을 검토한 뒤 통제된 조건에서 시나리오를 다시 실행해 실패 이유를 파악한다.

이제 한 모델이 덜 안정적이라는 막연한 인상 대신 재현해 볼 가치가 있는 결과를 얻었다.

### 해당 작업에서 사용한 크레딧 확인하기

**Test runs** 보기에서는 채점 결과와 테스트 세트 소계 옆에 테스트 사례별 보고 **Copilot Credits**도 표시된다.

테스트 나열 요청의 보고 사용량은 GPT-6 Luna에서 **10.85 크레딧**, GPT-6.1 Sol에서 **13.46 크레딧**이다. 이 수치는 각 지표 행에 따로 부과된 크레딧이 아니라 테스트 사례에 해당한다. Response Quality 결과와 함께 확인하고 Sol 실행의 사용량이 부분적이라는 경고도 고려한다. 이 수치만으로 완전한 비용 비교를 할 수는 없다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/04-test-results.png' | relative_url }}" alt="Zava Kit Test Automation의 나란히 비교한 평가 결과. 테스트 사례별 보고 Copilot Credits와 테스트 세트 소계를 포함한다." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>테스트 사례별 사용량을 보면 실행 합계에 세부 정보가 더해진다. 메이커는 작업에 사용된 크레딧과 결과 품질을 비교할 수 있다.</figcaption>
</figure>

## 추천 모델에도 해결되지 않은 문제가 남을 수 있음

비교 결과에는 또 다른 중요한 세부 사항이 있다. **두 실행 모두 Critical**이다.

**Needs attention** 보기에서는 선호 모델이 추천되더라도 조사를 끝낼 수 없는 이유를 보여 준다. 변경된 두 검사와 함께, 두 실행에서 모두 실패한 Business Classification 검사 네 개가 표시된다. 이 검사들은 테스트 실행 결과 해석, 테스트 세트 실행, 에이전트 기능 설명, 테스트 유형 설명과 관련되어 있다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/model-assessment/06-needs-attention.png' | relative_url }}" alt="GPT-6 Luna와 GPT-6.1 Sol의 Needs attention 필터. 회귀한 검사와 두 실행에서 모두 실패한 Business Classification 검사를 보여 준다." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>Needs attention은 더 광범위한 실패 양상을 드러낸다. Pass에서 Fail로 바뀐 결과와 Fail에서 그대로인 결과는 서로 다른 조사가 필요하다.</figcaption>
</figure>

**Recommended**는 상대적인 질문, 즉 두 실행 중 어느 쪽이 더 나은지를 답한다. **Critical**은 실행의 실패 상태를 설명한다. 두 실행 모두 문서화된 [실행 상태 규칙](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#51-regression-status)의 실패 검사 임계값을 초과했다.

GPT-6 Luna를 선택해도 지속적으로 실패하는 네 검사가 해결되지는 않는다. 저장된 근거와 비교해 분류 기준 및 예상 레이블을 확인해야 한다. 에이전트를 수정해야 할 수도 있고 평가를 수정해야 할 수도 있으며, 둘 다 손봐야 할 수도 있다.

이 지점에서 Model Assessment는 [Agent Review Tool](https://microsoft.github.io/mcscatblog/posts/agent-review-tool/)을 보완한다. Model Assessment는 여러 모델에서 에이전트가 테스트에 어떻게 응답했는지 보여 준다. Agent Review Tool은 지침, 스킬, 도구, 평가 범위의 구성 위험을 조사하도록 돕는다. 런타임 실패가 구성 검토의 유용한 출발점이 될 수 있다.

## 모델 결정에 근거 활용하기

이 예제에서는 해당 작업에서 GPT-6 Luna를 추가 조사할 후보로 유지하고, 변경된 두 검사를 재현하며, 지속적으로 실패한 분류 검사도 검토한다. 비용을 근거로 결정하기 전에 부분 사용량 보고도 해결한다. 추천은 이 작업의 우선순위를 정하는 데 도움이 되지만, 문제가 없다는 보증은 아니다.

[PDF 내보내기](https://github.com/microsoft/Power-CAT-Copilot-Studio-Kit/blob/db22736e71bf6acb813e2e9dd2491e489a8c0f92/MODEL_ASSESSMENT.md#48-review-test-results-and-export)를 사용하면 변경 사항을 검토하는 사람들과 비교 결과를 공유할 수 있다. 검토자는 추천과 신뢰도를 아직 주의가 필요한 결과와 함께 살펴볼 수 있다.

Model Assessment는 [Microsoft Marketplace의 Copilot Agent Kit](https://marketplace.microsoft.com/en-us/product/dynamics-365/microsoftpowercatarch.copilotstudiokit2)을 통해 사용할 수 있다.

다음 모델을 바꾸기 전에 후보 모델이 무엇을 더 잘해야 하며 무엇을 깨뜨려서는 안 되는지 정한다. 그런 다음 평가를 통해 기대한 결과를 확인한다.

**에이전트에 새 모델을 신뢰하기 전에 어떤 작업을 반드시 제대로 수행해야 할까?**
