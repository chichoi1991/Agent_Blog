---
layout: "chapter"
date: 2026-11-20
title: "Copilot Cowork로 Power Platform 크레딧 소비 데이터 깊이 분석하기"
short_title: "Cowork 크레딧 분석"
description: "Copilot Cowork의 Power Platform Admin 플러그인으로 환경별 Copilot Credit 소비를 살펴보고 차트를 만들며 정기 보고서를 계획하는 방법을 알아봄."
order: 25
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/copilot-cowork-credit-analysis/"
source_author: "giorgioughini"
source_published: "2026-11-20"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/copilot-cowork-credit-analysis/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/)(Microsoft Copilot Studio CAT)의 giorgioughini(@giorgioughini) 원문 [Use Copilot Cowork to dig deep into your Power Platform credit consumption data](https://microsoft.github.io/mcscatblog/posts/copilot-cowork-credit-analysis/)(2026-11-20)을 한글로 옮긴 것입니다. 원문 표현이 우선합니다.
</div>

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-cowork-credit-analysis/header.png' | relative_url }}" alt="관리 센터, Cowork, Power Platform 로고와 함께 보여 주는 Copilot Cowork를 활용한 Power Platform 소비량 탐색" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
</figure>

어떤 환경에서 Copilot Credits를 소비하고 있는가? 그중 어디를 더 자세히 살펴봐야 하는가? Power Platform 관리를 담당하고 있다면, 질문이 나올 때마다 보고서 작성 프로젝트를 벌이지 않고도 동료들과 공유할 수 있는 답이 필요함.

새로운 [Copilot Credit 사용량 보고서 API(미리 보기)](https://learn.microsoft.com/en-us/power-platform/admin/programmability-tutorial-download-copilot-credit-usage-reports?tabs=power-automate)를 사용하면 Power Platform 관리 센터에서 부여된 사용 권한과 소비 데이터를 프로그래밍 방식으로 다운로드할 수 있음. 다른 시스템과 통합하거나 자체 보고 이력을 보관하려 할 때 유용한 출발점임.

하지만 조직에서 이미 **Copilot Cowork**를 사용하고 있다면, 데이터를 대화형으로 탐색하는 더 간단한 방법이 있음. **Power Platform Admin (Preview)** 플러그인을 활성화하고 일상적인 영어로 질문하면 됨.

## Power Platform Admin 활성화하기

[Power Platform Admin 플러그인](https://learn.microsoft.com/en-us/power-platform/admin/power-platform-admin-cowork)은 인벤토리, 사용량, 거버넌스, 용량, 라이선스에 이르는 폭넓은 관리 인사이트를 Cowork에 제공함. 특히 크레딧 소비량부터 살펴보면 유용함.

> 이 플러그인은 현재 미리 보기 상태임. 읽기 전용 인사이트와 안내를 제공하며, Power Platform 관리 센터에서 관리 변경 작업을 독자적으로 실행하지는 않음.

조직에서 이미 이 플러그인을 사용할 수 있다면 설정은 간단함.

1. Cowork의 **Customize** 아래에 있는 플러그인 영역을 열고 **Power Platform Admin (Preview)**를 찾음.
2. 플러그인을 열어 활성화함.
3. 메시지가 표시되면 **Connect**를 선택하고 **OAuth Connection**을 사용해 **Power Platform for Admins V2** 연결을 완료함.

아래 스크린샷은 연결 준비가 완료된 활성화된 플러그인을 보여 줌. 플러그인 이름은 **Power Platform Admin (Preview)**이지만 그 아래 연결 이름은 **Power Platform for Admins V2**라는 점에 주목할 필요가 있음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-cowork-credit-analysis/power-platform-admin-plugin.png' | relative_url }}" alt="Cowork에서 활성화된 Power Platform Admin Preview와 연결된 Power Platform for Admins V2, 인벤토리·사용량·거버넌스 Skill" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>활성화된 플러그인이 연결된 Power Platform 계정을 통해 관리 인사이트를 제공함.</figcaption>
</figure>

Cowork 액세스 권한과 **Power Platform Administrator**, **Dynamics 365 Administrator**, **Global Administrator** 중 하나의 역할이 있는 연결 계정이 필요함. 플러그인을 찾을 수 없다면 Microsoft 365 관리자에게 사용할 수 있도록 설정해 달라고 요청하면 됨. 해당 설정은 [설치 및 연결 가이드](https://learn.microsoft.com/en-us/power-platform/admin/power-platform-admin-cowork)에서 다룸.

## 크레딧 요약을 요청한 뒤 차트 요청하기

필자는 데모 테넌트에서 다음과 같은 간단한 질문으로 시작함.

> 지금까지 Power Platform에서 환경별로 크레딧을 얼마나 소비했나요?

Cowork는 요약과 함께 각 환경의 소비량, 할당된 크레딧, 스냅샷 날짜가 담긴 표를 반환함. Cowork가 요청하면 플러그인의 데이터 액세스 요청을 검토하고 승인하면 됨.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-cowork-credit-analysis/credit-consumption-summary.png' | relative_url }}" alt="Power Platform 크레딧 소비량 질문에 요약과 환경별 표로 답하는 Cowork" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>일상적인 언어로 질문하면 크레딧 소비 내역이 제공됨. 표시된 모든 데이터는 데모 테넌트의 데이터임.</figcaption>
</figure>

이어서 다음과 같이 요청함.

> 차트를 만들어 주세요.

Cowork는 대화에 이미 포함된 결과를 사용해 시각적으로 비교할 수 있는 차트를 만듦. 소비가 어디에 집중되어 있는지 확인하거나 다른 사람에게 분석 결과를 공유하려 할 때 유용한 다음 단계인 경우가 많음.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-cowork-credit-analysis/credit-consumption-chart.png' | relative_url }}" alt="차트를 만들어 달라는 프롬프트에 따라 데모 테넌트의 크레딧 소비량 표를 가로 막대형 차트로 변환하는 Cowork" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>후속 요청으로 같은 데모 데이터를 차트로 바꿀 수 있으며, 직접 내보내고 재구성할 필요가 없음.</figcaption>
</figure>

이 두 가지 프롬프트만 사용할 수 있는 것은 아님. 특정 환경에 대해 묻거나, 다른 시각화를 요청하거나, 보고 기간을 좁힐 수도 있음. 날짜는 명확하게 지정해야 함. 위 예시는 주간 소비량 보고서가 아니라 **누적 스냅샷**임. “지금까지”가 이번 달을 의미한다고 가정하지 말고 Cowork에 보고 기간과 데이터의 최신성을 확인해 달라고 요청해야 함.

조사할 환경을 파악했다면 [Copilot Studio 소비 제어 가이드](https://microsoft.github.io/mcscatblog/posts/copilot-harness-cost-governance/)에서 할당량과 한도에 어떻게 접근해야 하는지 확인할 수 있음.

## 매주 반복하는 습관으로 만들기

Cowork에 작업을 반복해 달라고 요청할 수도 있음. [예약 프롬프트](https://support.microsoft.com/en-us/microsoft-365-copilot/cowork-manage-tasks-schedule-prompts)는 반복 작업을 지원하며, 일정이 활성화되기 전에 사용자의 승인을 받음. 예를 들면 다음과 같음.

> 매주 월요일 오전 9시에 직전 한 주 전체에 대한 Power Platform Copilot Credit 소비량 보고서를 환경별로 작성해 주세요. 차트, 보고 대상 날짜, 데이터의 최신성을 포함해 주세요. 이메일 전송이 가능하면 저에게 이메일로 보내고, 그렇지 않으면 어떤 연결이나 승인이 필요한지 알려 주세요.

승인하기 전에 제안된 일정, 표준 시간대, 전달 설정을 검토해야 함. 이메일 전송은 Cowork 설정에서 사용할 수 있는 도구, 권한, 승인에 따라 달라짐. Power Platform Admin 플러그인은 관리 인사이트를 제공하는 것이지 이메일 기능을 제공하는 것은 아님.

팀의 Cowork 액세스를 설정하고 있다면 [Work IQ 라이선스 및 제어 가이드](https://microsoft.github.io/mcscatblog/posts/work-iq-context-layer-you-already-have/)에서도 Cowork 액세스 제어를 다루고 있음.

가장 먼저 무엇을 질문하겠는가? 크레딧 내역, 환경 인벤토리, 아니면 주간 거버넌스 브리핑인가?
