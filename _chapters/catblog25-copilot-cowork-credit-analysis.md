---
layout: "chapter"
date: 2026-11-20
title: "Copilot Cowork로 Power Platform 크레딧 사용량을 자세히 분석하기"
short_title: "Cowork 크레딧 분석"
description: "Copilot Cowork의 Power Platform Admin 플러그인으로 환경별 Copilot 크레딧 사용량을 살펴보고 차트를 만들며 정기 보고서를 계획하는 방법을 안내함."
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

어떤 환경에서 Copilot 크레딧을 소비하고 있을까? 어떤 환경을 더 자세히 살펴봐야 할까? Power Platform 관리자라면 매번 보고서 프로젝트를 시작하지 않고도 동료들과 공유할 수 있는 답을 알아야 함.

새로운 [Copilot 크레딧 사용량 보고서 API(미리 보기)](https://learn.microsoft.com/en-us/power-platform/admin/programmability-tutorial-download-copilot-credit-usage-reports?tabs=power-automate)는 Power Platform 관리 센터에서 자격 및 사용량 데이터를 프로그래밍 방식으로 다운로드할 수 있게 해 줌. 통합을 구축하거나 자체 보고 기록을 보관하려는 경우 유용한 출발점임.

하지만 조직에서 이미 **Copilot Cowork**를 사용하고 있다면 데이터를 대화형으로 살펴보는 더 간단한 방법이 있음. **Power Platform Admin (Preview)** 플러그인을 활성화하고 영어로 질문하면 됨.

## Power Platform Admin 활성화하기

[Power Platform Admin 플러그인](https://learn.microsoft.com/en-us/power-platform/admin/power-platform-admin-cowork)은 인벤토리, 사용량, 거버넌스, 용량, 라이선스 등 다양한 관리 인사이트를 Cowork에 제공함. 크레딧 사용량은 특히 유용한 시작점임.

> 이 플러그인은 현재 미리 보기 상태임. 읽기 전용 인사이트와 지침을 제공하며 Power Platform 관리 센터의 관리 변경을 직접 실행하지 않음.

조직에서 이미 플러그인을 사용할 수 있다면 설정은 간단함.

1. Cowork의 **Customize** 아래에 있는 플러그인 영역을 열고 **Power Platform Admin (Preview)**를 찾습니다.
2. 플러그인을 열어 활성화합니다.
3. 메시지가 표시되면 **Connect**를 선택하고 **OAuth Connection**을 사용해 **Power Platform for Admins V2** 연결을 완료합니다.

아래 스크린샷은 연결을 사용할 수 있도록 설정된 플러그인을 보여 줌. 플러그인 이름은 **Power Platform Admin (Preview)**이고 그 아래 연결 이름은 **Power Platform for Admins V2**임.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-cowork-credit-analysis/power-platform-admin-plugin.png' | relative_url }}" alt="Cowork에서 Power Platform for Admins V2 연결과 인벤토리, 사용량, 거버넌스 기술이 연결된 Power Platform Admin Preview" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>연결된 Power Platform 계정을 통해 관리 인사이트를 제공하는 활성화된 플러그인입니다.</figcaption>
</figure>

Cowork 액세스 권한과 **Power Platform Administrator**, **Dynamics 365 Administrator** 또는 **Global Administrator** 역할이 있는 연결된 계정이 필요함. 플러그인을 찾을 수 없다면 Microsoft 365 관리자에게 사용 가능하도록 요청하면 됨. [설치 및 연결 가이드](https://learn.microsoft.com/en-us/power-platform/admin/power-platform-admin-cowork)에서 설정 방법을 확인할 수 있음.

## 크레딧 요약을 요청하고 차트 만들기

데모 테넌트에서 다음과 같이 간단한 질문으로 시작했음.

> 지금까지 Power Platform에서 환경별로 몇 개의 크레딧을 사용했나요?

Cowork는 각 환경의 사용량, 할당된 크레딧, 스냅샷 날짜가 포함된 요약과 표를 반환했음. Cowork가 메시지를 표시하면 플러그인의 데이터 액세스 요청을 검토하고 승인하면 됨.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-cowork-credit-analysis/credit-consumption-summary.png' | relative_url }}" alt="요약과 환경별 표를 사용해 Power Platform 크레딧 사용량 질문에 답하는 Cowork" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>자연어 질문으로 크레딧 사용량을 분석할 수 있습니다. 표시된 모든 데이터는 데모 테넌트에서 가져왔습니다.</figcaption>
</figure>

그다음 이렇게 요청했음.

> 차트를 만들어 주세요.

Cowork는 대화에 이미 포함된 결과를 사용해 시각적 비교를 만들었음. 사용량이 어디에 집중되어 있는지 확인하거나 다른 사람과 결과를 공유하고 싶을 때 유용한 다음 단계임.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/copilot-cowork-credit-analysis/credit-consumption-chart.png' | relative_url }}" alt="차트를 만들어 달라는 프롬프트에 따라 데모 테넌트의 크레딧 사용량 표를 가로 막대 차트로 바꾸는 Cowork" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>후속 요청은 데이터를 수동으로 내보내고 재구성하지 않고도 같은 데이터를 차트로 보여 줍니다.</figcaption>
</figure>

이 두 가지 프롬프트만 사용할 수 있는 것은 아님. 특정 환경이나 다른 시각화를 요청하거나 보고 기간을 좁혀도 됨. 날짜를 명확히 지정해야 함. 위 예시는 주간 사용량 보고서가 아니라 **누적 스냅샷**임. "지금까지"라는 말이 이번 달을 의미한다고 가정하지 말고 Cowork에 보고 기간과 데이터 최신 시점을 확인해 달라고 요청해야 함.

조사할 환경을 찾았다면 [Copilot Studio 사용량 제어 가이드](https://microsoft.github.io/mcscatblog/posts/copilot-harness-cost-governance/)에서 할당량과 한도에 접근하는 방법을 확인하면 됨.

## 주간 습관으로 만들기

Cowork에 작업을 반복하도록 요청할 수도 있음. [예약 프롬프트](https://support.microsoft.com/en-us/microsoft-365-copilot/cowork-manage-tasks-schedule-prompts)는 반복 작업을 지원하며 일정이 활성화되기 전에 사용자의 승인을 받음. 예를 들면 다음과 같음.

> 매주 월요일 오전 9시에, 직전의 완전한 한 주를 대상으로 환경별 Power Platform Copilot 크레딧 사용량 보고서를 준비해 주세요. 차트, 보고 날짜, 데이터 최신 시점을 포함해 주세요. 이메일 전송을 사용할 수 있으면 제게 이메일로 보내고, 그렇지 않다면 어떤 연결이나 승인이 필요한지 알려 주세요.

승인 전에 제안된 일정, 시간대, 전송 설정을 검토해야 함. 이메일 전송은 Cowork 설정에서 사용할 수 있는 도구, 권한, 승인에 따라 달라짐. Power Platform Admin 플러그인이 제공하는 것은 관리 인사이트이지 이메일 기능이 아님.

팀의 Cowork 액세스를 설정한다면 [Work IQ 라이선스 및 제어 가이드](https://microsoft.github.io/mcscatblog/posts/work-iq-context-layer-you-already-have/)에서 Cowork 액세스 제어도 확인하면 됨.

먼저 무엇을 물어볼까? 크레딧 내역, 환경 인벤토리, 아니면 주간 거버넌스 브리핑인가?
