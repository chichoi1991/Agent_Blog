---
layout: "chapter"
title: "Copilot Cowork로 Power Platform 크레딧 소비 데이터 자세히 살펴보기"
short_title: "Cowork로 크레딧 소비 분석"
description: "Copilot Cowork의 Power Platform Admin 플러그인으로 환경별 Copilot Credit 소비량을 살펴보고, 차트를 만들고, 정기 보고서를 계획합니다."
date: 2026-11-20
order: 25
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/copilot-cowork-credit-analysis/"
source_author: "giorgioughini"
source_published: "2026-11-20"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/copilot-cowork-credit-analysis/"
image:
  path: "/assets/catblog/copilot-cowork-credit-analysis/header.png"
  alt: "관리 센터, Cowork 및 Power Platform 로고와 함께 Copilot Cowork로 Power Platform 소비량을 살펴보는 모습."
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/)
(Microsoft Copilot Studio CAT)의 giorgioughini(@giorgioughini) 원문
[Use Copilot Cowork to dig deep into your Power Platform credit consumption data](https://microsoft.github.io/mcscatblog/posts/copilot-cowork-credit-analysis/)(2026-11-20)을 한글로 옮긴 것입니다. 원문 표현이 우선합니다.
</div>

어떤 환경에서 Copilot Credit을 소비하고 있을까요? 어떤 환경을 자세히 살펴봐야 할까요? Power Platform 관리를 담당하고 있다면 모든 질문을 보고서 작성 프로젝트로 만들지 않고도 동료들과 공유할 수 있는 답이 필요합니다.

새로운 [Copilot Credit 사용량 보고서 API(미리 보기)](https://learn.microsoft.com/en-us/power-platform/admin/programmability-tutorial-download-copilot-credit-usage-reports?tabs=power-automate)를 사용하면 Power Platform 관리 센터에서 자격 및 소비 데이터를 프로그래밍 방식으로 다운로드할 수 있습니다. 통합을 구축하거나 자체 보고 기록을 보관하려는 경우 유용한 출발점입니다.

하지만 조직에서 이미 **Copilot Cowork**를 사용하고 있다면 이 데이터를 대화형으로 더 간단하게 살펴볼 수 있습니다. **Power Platform Admin (Preview)** 플러그인을 활성화하고 자연어로 질문하면 됩니다.

## Power Platform Admin 활성화

[Power Platform Admin 플러그인](https://learn.microsoft.com/en-us/power-platform/admin/power-platform-admin-cowork)은 인벤토리, 사용량, 거버넌스, 용량 및 라이선스에 걸친 폭넓은 관리 인사이트를 Cowork에 제공합니다. 그중에서도 크레딧 소비량은 특히 유용한 출발점입니다.

> 이 플러그인은 현재 미리 보기 상태입니다. 읽기 전용 인사이트와 지침을 제공하며, Power Platform 관리 센터에서 관리 변경 사항을 독자적으로 실행하지는 않습니다.

조직에서 이미 이 플러그인을 사용할 수 있다면 설정은 간단합니다.

1. Cowork의 **Customize** 아래에 있는 플러그인 영역을 열고 **Power Platform Admin (Preview)**를 찾습니다.
2. 플러그인을 열어 활성화합니다.
3. 메시지가 표시되면 **Connect**를 선택하고 **OAuth Connection**을 사용해 **Power Platform for Admins V2** 연결을 완료합니다.

아래 스크린샷은 연결을 마친 활성화된 플러그인을 보여줍니다. 플러그인 이름은 **Power Platform Admin (Preview)**이고 그 아래 연결 이름은 **Power Platform for Admins V2**라는 점에 주목하세요.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-cowork-credit-analysis/power-platform-admin-plugin.png' | relative_url }}" alt="Cowork에서 Power Platform Admin Preview가 활성화되어 있고 Power Platform for Admins V2 연결과 인벤토리, 사용량 및 거버넌스용 스킬이 표시된 모습." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>활성화된 플러그인은 연결된 Power Platform 계정을 통해 관리 인사이트를 제공합니다.</figcaption>
</figure>

Cowork 액세스와 **Power Platform Administrator**, **Dynamics 365 Administrator** 또는 **Global Administrator** 역할이 있는 연결된 계정이 필요합니다. 플러그인을 찾을 수 없다면 Microsoft 365 관리자에게 사용할 수 있도록 요청하세요. 설정 방법은 [설치 및 연결 가이드](https://learn.microsoft.com/en-us/power-platform/admin/power-platform-admin-cowork)에 나와 있습니다.

## 크레딧 요약을 요청한 다음 차트 만들기

제 데모 테넌트에서는 간단한 질문으로 시작했습니다.

> 지금까지 Power Platform에서 환경별로 크레딧을 얼마나 소비했나요?

Cowork는 각 환경의 소비량, 할당된 크레딧 및 스냅샷 날짜를 담은 요약과 표를 반환했습니다. Cowork가 플러그인의 데이터 액세스 요청을 표시하면 이를 검토하고 승인하세요.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-cowork-credit-analysis/credit-consumption-summary.png' | relative_url }}" alt="Cowork가 Power Platform 크레딧 소비량에 관한 질문에 요약과 환경별 표로 답변하는 모습." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>자연어 질문으로 크레딧 소비량 내역을 확인합니다. 표시된 모든 데이터는 데모 테넌트의 데이터입니다.</figcaption>
</figure>

그런 다음 이렇게 추가로 요청했습니다.

> 차트를 만들어 주세요.

Cowork는 대화에 이미 있는 결과를 사용해 시각적 비교 자료를 만들었습니다. 소비량이 어디에 집중되어 있는지 확인하거나 다른 사람과 결과를 공유하고 싶을 때 유용한 다음 단계인 경우가 많습니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-cowork-credit-analysis/credit-consumption-chart.png' | relative_url }}" alt="차트를 만들어 달라는 프롬프트에 따라 Cowork가 데모 테넌트의 크레딧 소비량 표를 가로 막대 차트로 바꾸는 모습." loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>추가 요청을 통해 데이터를 수동으로 내보내고 재구성하지 않고도 동일한 데모 데이터를 차트로 만듭니다.</figcaption>
</figure>

이 두 가지 프롬프트에만 국한되지 않습니다. 특정 환경에 관해 질문하거나, 다른 시각화를 요청하거나, 보고 기간을 좁혀 보세요. 날짜는 명확하게 지정해야 합니다. 위 예시는 주간 소비 보고서가 아니라 **누적 스냅샷**입니다. “지금까지”가 이번 달을 뜻한다고 가정하지 말고 Cowork에 보고 기간과 데이터의 최신성을 확인해 달라고 요청하세요.

조사할 환경을 찾았다면 [Copilot Studio 소비 제어 가이드](https://microsoft.github.io/mcscatblog/posts/copilot-harness-cost-governance/)에서 할당량과 한도에 접근하는 방법을 살펴보세요.

## 매주 반복하기

Cowork에 작업을 반복하도록 요청할 수도 있습니다. Cowork의 [예약된 프롬프트](https://support.microsoft.com/en-us/microsoft-365-copilot/cowork-manage-tasks-schedule-prompts)는 반복 작업을 지원하며, 일정이 활성화되기 전에 사용자의 승인을 받습니다. 예를 들면 다음과 같습니다.

> 매주 월요일 오전 9시에 직전 완료된 한 주의 환경별 Power Platform Copilot Credit 소비 보고서를 준비해 주세요. 차트, 보고 기간 및 데이터의 최신성을 포함해 주세요. 이메일 전송이 가능하면 제게 이메일로 보내고, 그렇지 않으면 어떤 연결이나 승인이 필요한지 알려 주세요.

승인하기 전에 제안된 일정, 표준 시간대 및 전송 설정을 검토하세요. 이메일 전송은 Cowork 설정에서 사용할 수 있는 도구, 권한 및 승인에 따라 달라집니다. Power Platform Admin 플러그인은 이메일 기능이 아니라 관리 인사이트를 제공합니다.

팀의 Cowork 액세스를 설정하고 있다면 [Work IQ 라이선스 및 제어 가이드](https://microsoft.github.io/mcscatblog/posts/work-iq-context-layer-you-already-have/)에서도 Cowork 액세스 제어를 다룹니다.

가장 먼저 무엇을 질문하시겠습니까? 크레딧 사용 내역, 환경 인벤토리, 아니면 주간 거버넌스 브리핑인가요?
