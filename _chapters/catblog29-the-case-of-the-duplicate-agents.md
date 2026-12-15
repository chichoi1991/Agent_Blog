---
layout: "chapter"
date: 2026-12-01
title: "중복 에이전트의 정체"
short_title: "중복 에이전트"
description: "Copilot에 같은 에이전트가 중복 표시되는 원인, 메이커 공유와 조직 게시의 차이, 적합한 배포 경로를 살펴봄."
order: 29
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/the-case-of-the-duplicate-agents/"
source_author: "Microsoft Copilot Studio CAT"
source_published: "2026-12-01"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/the-case-of-the-duplicate-agents/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/)(Microsoft Copilot Studio CAT)의 Microsoft Copilot Studio CAT(@Microsoft Copilot Studio CAT) 원문 [The Case of the Duplicate Agents](https://microsoft.github.io/mcscatblog/posts/the-case-of-the-duplicate-agents/)(2026-12-01)을 한글로 옮긴 글이다. 원문 표현을 우선한다.
</div>

한 고객사의 사용자들이 Copilot에서 같은 에이전트를 두 번씩 보고 있었다. 이름과 아이콘이 똑같은 카드가 두 개였고, 사용자에게는 지극히 당연한 질문이 하나 생겼다. **어느 쪽을 써야 하나?** 고객이 원한 것은 에이전트 배포였지, 모두에게 다른 그림 찾기를 시키는 일이 아니었다.

성급한 **게시** 버튼을 탓하기 전에, Microsoft Copilot Studio(MCS)에서 만든 간단한 날씨 에이전트로 여정을 되짚어 보기로 했다. [**Microsoft Copilot 하네스**](https://learn.microsoft.com/en-us/microsoft-copilot-studio/harnesses-overview#microsoft-copilot-harness)를 사용해 **Teams + Microsoft 365** 채널을 거쳐 Microsoft 365 관리 센터로 이동한다. 중간에 ZIP 파일도 등장한다. *자, 함께 살펴보자.*

두 개의 카드가 왜 나타났는지, 공유와 조직 게시 및 업데이트가 어떻게 맞물리는지 살펴본다. 첫 질문은 어떤 게시 버튼을 누르느냐가 아니다. **원하는 경험은 무엇인가? 메이커가 배포하는 팀 에이전트인가, 아니면 Agent 365와 Microsoft 365 관리 센터를 통해 배포하는 엔터프라이즈 에이전트인가?** 우선 이 점을 정하고, 목적에 맞는 게시 경로와 공유 제어를 선택하면 된다.

## 1부: 전체 상황 이해하기

**Studio에서 게시하면 구성된 채널에서 에이전트를 실행할 수 있다. 하지만 조직 스토어에 등록되지는 않는다.** 에이전트를 게시하고 Teams 및 Microsoft 365 Copilot에 연결한 뒤, 사용자에게 제공하는 방법은 두 가지다. 메이커가 직접 공유하거나 조직 게시를 요청하면 된다.

### 메이커로서 공유하기

Microsoft Copilot 하네스는 [개별 사용자, 보안 그룹 또는 조직과의 공유](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/authoring-share-agent)를 지원한다. 공유 링크를 받은 사용자는 이미 액세스 권한이 있어야 에이전트를 열고 추가할 수 있다. **링크를 보내는 것만으로는 액세스 권한이 생기지 않는다.** 메이커는 테넌트 정책에 따라 Studio에서 에이전트 사용 권한을 관리한다.

> **조직 전체 사용 권한이 조직 전체 검색 가능성을 뜻하지는 않는다.** **조직 전체 사용 액세스 공유**를 켜면 조직 내 사용자가 에이전트를 쓸 수 있지만, **나와 공유됨**에는 표시되지 않는다.

Copilot에서 검색할 수 있게 하려면 Copilot Studio에서 에이전트를 열고 **게시** 옆 기본 도구 모음의 [**공유**](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/authoring-share-agent#share-an-agent-for-viewing-and-testing)를 선택한다. 대상 사용자나 보안 그룹을 추가한 다음 **공유**를 확정한다. 명시적으로 공유받은 사용자는 **나와 공유됨**에서 에이전트를 찾을 수 있다. 이 작업으로 **조직에서 만든 항목**에 게시되는 것은 아니다. 그곳에 표시하려면 조직 게시 워크플로를 거쳐야 한다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/the-case-of-the-duplicate-agents/copilot-shared-with-you-card.png' | relative_url }}" alt="Copilot의 나와 공유됨 제목 아래 표시된 EricWeatherAgent 카드" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>메이커가 공유한 Copilot 목록. 제목과 에이전트 카드만 보이도록 자른 화면.</figcaption>
</figure>

여기서 다루는 Microsoft Copilot 하네스 환경에서는 채널에 게시하면 메이커 공유 에이전트와 공유 링크가 생성된다. Agent 365의 에이전트 관리를 위해 누군가 링크를 받거나 클릭할 필요는 없다. Microsoft Learn에는 [에이전트 생성 시 자동 등록](https://learn.microsoft.com/microsoft-agent-365/builder/agent-registry)도 설명되어 있다. 거버넌스 인벤토리와 스토어 배포는 구분해야 한다. Microsoft 365 관리 센터(MAC)에 에이전트가 있다고 해서 조직 스토어에도 등록되었다는 뜻은 아니다.

### 조직에 게시하기

[Microsoft Copilot 하네스 게시 흐름](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/publication-publish-agent#publish-your-agent-for-the-first-time)에서는 게시 성공 후 에이전트를 공유하거나 조직 카탈로그에 추가할 수 있다. 이 테스트의 채널 환경에서 조직 스토어로 보내는 경로는 **가용성 옵션 → 조직의 모든 사용자에게 표시 → 조직 카탈로그에 제출**이었다. 관리자는 [**에이전트 → 모든 에이전트 → 요청**](https://learn.microsoft.com/microsoft-agent-365/admin/agent-requests)에서 제출을 검토한 뒤 **스토어에 게시**를 선택할 수 있다. Studio의 문구와 달리 설치 대상을 모든 사용자 또는 선택한 사용자나 그룹으로 제한할 수 있다. **사전 설치는 선택 사항이다.**

이 통합 워크플로가 중요하다. 여기서 설명하는 환경에서는 공유 에이전트와 조직 게시 에이전트가 하나로 통합된다. 다운로드한 ZIP을 별도로 업로드하면 다른 경로를 따른다. 2부에서 자세히 살펴본다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/the-case-of-the-duplicate-agents/copilot-built-by-your-org.png' | relative_url }}" alt="Copilot의 조직에서 만든 항목 제목 아래 표시된 EricWeatherAgent 카드" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>조직 게시 Copilot 목록. 스크린샷 두 장을 합성한 이미지.</figcaption>
</figure>

> **Teams와 Copilot: 테넌트의 통합 관리 상태를 확인해야 한다.** 관리자 환경은 테넌트가 [**통합 에이전트 및 앱 관리**](https://learn.microsoft.com/en-us/microsoftteams/uam-tac-mac)로 전환했는지에 따라 달라진다.
>
> **통합 전에는** 두 포털에서 관리 작업을 계획해야 한다. MAC에서 Copilot 배포를 관리하고, **Teams 관리 센터(TAC)**에서 [설치](https://learn.microsoft.com/en-us/microsoftteams/install-teams-apps)와 [고정](https://learn.microsoft.com/en-us/microsoftteams/teams-app-setup-policies#pin-apps)을 관리한다. 두 채널에 게시해도 에이전트가 양쪽 클라이언트에 자동으로 사전 설치되거나 고정되지는 않는다.
>
> **통합 후에는** 에이전트 및 앱 상태, 가용성, 사용자 할당 설정이 MAC과 TAC 사이에 동기화되어 중복 관리가 줄어든다. 대상 클라이언트별로 설치와 고정 상태를 확인해야 한다. 통합이 모든 배포나 고정 작업을 양쪽 클라이언트에서 동일하게 적용해 준다는 보장은 없다. 특히 Teams 앱 바에 고정하려면 Teams 앱 설정 정책을 확인해야 한다.

### 메이커 공유와 조직 게시 비교

| 항목 | 메이커 공유 | 조직 게시 |
|---|---|---|
| 검색 | 사용자가 액세스 권한이 있으면 직접 링크로 찾을 수 있다. 메이커가 에이전트의 **공유** 버튼으로 사용자나 보안 그룹에 명시적으로 공유하면 **나와 공유됨**에 표시된다. 조직 전체 사용 액세스 토글만으로는 목록에 나타나지 않는다. | 배포에 포함된 경우 Copilot의 **조직에서 만든 항목** 또는 Teams의 **조직을 위해 만든 항목**에서 찾는다. |
| 가용성 | 메이커가 Studio에서 액세스 권한을 부여하며 테넌트 정책이 적용된다. | 관리자가 목록을 승인하고 [**사용 가능 대상**](https://learn.microsoft.com/en-us/microsoft-agent-365/admin/agent-details#agent-availability-and-installation)으로 검색 및 설치 대상자를 선택한다. |
| 사전 설치 | **아니요.** 공유는 사용자에게 액세스 권한을 주지만 에이전트를 설치하지는 않는다. | **예.** 관리자는 [**설치 대상**](https://learn.microsoft.com/en-us/microsoft-agent-365/admin/agent-details#agent-availability-and-installation)을 사용해 모든 사용자 또는 특정 사용자나 그룹에 설치할 수 있다. Teams 배포는 앞서 설명한 테넌트의 통합 관리 구성에도 영향을 받는다. |
| 고정 | **아니요.** 메이커 공유는 관리자를 대신해 에이전트를 고정하지 않는다. | **예.** 관리자는 지원 채널에서 [**사용자에게 고정**](https://learn.microsoft.com/en-us/microsoft-agent-365/admin/agent-details#view-agent-details)을 사용할 수 있다. Teams 앱 바 고정은 [Teams 앱 설정 정책](https://learn.microsoft.com/en-us/microsoftteams/teams-app-setup-policies#pin-apps)에서 별도로 확인해야 한다. |
| Teams 모바일 온보딩 | **공유 링크로는 불가하다.** 이 링크로 Teams 모바일 클라이언트에 에이전트를 설치할 수 없다. | **관리형 배포다.** 클라이언트 지원 범위 내에서 조직 스토어에 에이전트를 제공하거나 [대상 사용자에게 사전 설치](https://learn.microsoft.com/en-us/microsoft-agent-365/admin/agent-details#agent-availability-and-installation)한다. 사용자가 메이커 공유 링크를 열 필요는 없다. |
| MAC의 게시자 기록 | **작성자가 공유함** | **조직에서 게시함** |
| 관리자 제어 | **새 소유자 지정**은 가능하지만 **설치** 버튼은 없다. | **사용 가능 대상**은 설치 가능한 사용자를 제어하고, **설치**는 별도의 관리자 작업이다. |

> **Teams 모바일: 설치에 공유 링크를 기대하면 안 된다.** 지원되는 경우 조직 스토어 배포 또는 관리형 사전 설치를 사용한다. 이 제한은 [**Teams 모바일에서 공유 링크를 통한 설치**](https://learn.microsoft.com/en-us/microsoft-copilot-studio/publication-add-bot-to-microsoft-teams)에 관한 것이며, 이미 설치된 에이전트를 지원되는 모바일 클라이언트에서 사용할 수 있는지와는 별개의 문제다. 다른 모바일 호스트는 별도로 확인해야 한다.

### 에이전트 버전: 실제로 무엇이 달라지나요?

처음에는 관리 센터의 두 `EricWeatherAgent` 항목 모두 `1.0.0`으로 표시됐다. 숫자는 같았지만 업데이트 과정은 달랐다. 핵심은 Studio에서 게시한 **실행 중인 에이전트 버전**과 조직 목록에 승인된 **매니페스트/패키지 버전**의 차이다.

**메이커 공유 에이전트는 Copilot Studio에서 게시가 성공할 때마다 관리 센터 기록의 버전이 올라갔다.** 편집 내용을 저장하는 것만으로는 초안만 업데이트된다. **게시**는 [Microsoft Copilot 하네스의 실행 버전](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/publication-fundamentals-publish-channels#versioning)을 만들고 버전을 자동으로 올린다. 예시에서 공유 항목은 `1.0.0`에서 `1.0.4`로 바뀌었다. 메이커는 이를 통해 공유 링크 사용자에게 최신 게시 버전이 제공되는지 확인할 수 있다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/the-case-of-the-duplicate-agents/shared-agent-version.png' | relative_url }}" alt="Microsoft 365 관리 센터의 EricWeatherAgent 공유 에이전트 기록에 버전 1.0.4가 표시된 화면" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>Studio에서 다시 게시한 뒤 메이커 공유 항목의 버전은 <code>1.0.4</code>로 표시된다.</figcaption>
</figure>

**조직 게시 목록의 버전은 에이전트의 현재 기능이 아니라 승인된 앱 패키지를 나타낸다.** Studio에서 에이전트를 다시 게시해도 매니페스트/패키지 버전은 올라가지 않는다. 조직 목록의 매니페스트와 패키지 리소스를 업데이트하려면 관리자가 기존 목록에 새 패키지를 승인하거나 적용해야 한다. 방법은 두 가지다.

- **Copilot Studio에서 제출한다.** 채널의 기본 제공 조직 게시 흐름으로 업데이트된 매니페스트/패키지를 승인 요청으로 제출한다. 관리자는 [**에이전트 → 모든 에이전트 → 요청**](https://learn.microsoft.com/en-us/microsoft-agent-365/admin/agent-requests#requested-agents-pending-update)을 열고 보류 중인 업데이트를 찾아 **스토어에서 업데이트**를 선택한다. 승인 전까지 목록에는 이전에 승인된 패키지와 메타데이터가 유지된다. 그렇다고 기반 에이전트의 기능이 패키지 승인 시점에 고정되는 것은 아니다.
- **업데이트된 ZIP을 관리자에게 보낸다.** 수동 업로드 목록이라면 `manifest.json`의 최상위 `version`을 높이고 앱 `id`는 그대로 둔다([안내](https://learn.microsoft.com/en-us/microsoftteams/platform/concepts/deploy-and-publish/appsource/post-publish/overview#publish-updates-to-your-app)). `manifestVersion`은 앱 릴리스 번호가 아니라 [스키마 버전](https://learn.microsoft.com/en-us/microsoft-365/extensibility/schema/root)이다. 관리자는 **에이전트 추가**가 아니라 기존 앱에서 [**스토어에서 업데이트**](https://learn.microsoft.com/en-us/microsoft-agent-365/admin/agent-details#view-agent-details)를 선택한다.

#### Copilot Studio에서 게시를 누를 때마다 조직 매니페스트도 업데이트해야 하나요?

**아니다.** 여기서 말하는 것은 에이전트 기능이 아니라 **앱 매니페스트와 패키지 리소스**다. 패키지에는 `manifest.json`과 로고 같은 리소스가 포함된다. 매니페스트는 앱의 ID, 표시 방식, 채널 구성과 함께 이름, 설명, 패키지 버전, 시작 프롬프트 등을 설명한다. 에이전트의 실행 중인 지침, 지식, 스킬 또는 도구를 담은 스냅샷은 아니다.

매니페스트 세부 정보와 패키지 리소스가 바뀌지 않았다면 Studio에서 에이전트를 업데이트했다는 이유만으로 관리자 승인을 위한 새 패키지를 제출할 필요는 없다. 목록의 이름, 설명, 로고, 시작 프롬프트 또는 다른 매니페스트 설정을 바꾸면 업데이트된 패키지를 제출해야 한다.

에이전트 업데이트는 별도 경로를 따른다. [**게시**는 이전 실행 에이전트 버전을 대체한다](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/publication-publish-agent#publish-updates-to-your-agent). 이미 액세스 권한이 있는 사용자는 스토어의 매니페스트/패키지 버전이 여전히 `1.0.0`이어도 기존 목록을 통해 업데이트된 에이전트를 사용할 수 있다. 에이전트 동작을 확인하려면 새 대화를 시작해 변경 사항 자체를 테스트해야 한다. 스토어 버전은 기능을 나타내는 지표가 아니다.

개발, 테스트, 프로덕션 환경 사이에서 에이전트를 승격하는 별도 작업은 [Copilot Studio 에이전트 ALM: 기초](https://microsoft.github.io/mcscatblog/posts/alm-copilot-studio-agents-foundation/)를 참고하면 된다. 환경 승격과 스토어 배포는 별개의 결정이다.

## 2부: 하나의 날씨 에이전트, 두 개의 레지스트리 항목

혼란이 가장 크게 드러나는 사용자 화면부터 살펴보자. Copilot의 **플러그인** 페이지에서 `EricWeatherAgent`를 검색하면 이름, 아이콘, 게시자가 같은 카드 두 개가 나타난다. 검색 결과만으로는 어느 목록이 메이커가 공유한 것이고 어느 목록이 조직에서 게시한 것인지 알 수 없다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/the-case-of-the-duplicate-agents/copilot-search-duplicate-results.png' | relative_url }}" alt="Copilot 플러그인에서 ericweatherAgent를 검색한 결과 아이콘과 게시자가 같은 EricWeatherAgent 카드 두 개가 나란히 표시된 화면" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>사용자의 딜레마: 어떤 카드를 추가해야 할지 알려 주는 단서 없이 똑같은 카드가 두 개 보인다.</figcaption>
</figure>

배포 과정에서 에이전트를 **스토어에서 사용할 수 있게만** 하고 사용자별로 사전 설치하지 않는다면 이는 중요한 문제다. 사용자가 직접 에이전트를 찾아 추가해야 하기 때문이다. “EricWeatherAgent를 검색해 추가”하라는 안내는 정보가 전혀 없는 사용자에게 선택을 맡기는 셈이다. 두 번 보고 싶었던 것은 일기예보의 비 소식뿐이었다.

간단한 날씨 에이전트로 이 상황을 재현했다. **Teams + Microsoft 365** 채널에 게시한 뒤 앱 패키지 ZIP을 다운로드해 MAC에 업로드했다. Studio의 에이전트 기본 도구 모음에서 **공유**를 사용해 지정된 사용자나 보안 그룹에도 에이전트를 명시적으로 공유했다. 이 조합으로 같은 사용자에게 메이커 공유 목록은 **나와 공유됨** 아래에, ZIP 업로드 목록은 **조직에서 만든 항목** 아래에 나타났다. **사용자에게 중복으로 보인 원인은 ZIP 파일 자체가 아니라 서로 겹치는 배포 경로였다.**

### Agent 365에서 중복 확인하기

관리자 화면으로 전환해도 처음에는 상황이 더 명확해지지 않았다. MAC의 **Agent 365** 레지스트리에서 **에이전트 → 모든 에이전트 → 레지스트리**로 이동하니 `EricWeatherAgent` 행이 두 개 있었다. 둘 다 **사용 가능**으로 표시되고 이름·아이콘·게시자·버전이 같았으며, 채널에는 Copilot과 Teams가 나열되어 있었다. *뭔가 이상하다.*

<figure class="screenshot">
  <img src="{{ '/assets/catblog/the-case-of-the-duplicate-agents/admin-center-agent.png' | relative_url }}" alt="사용 가능으로 표시된 EricWeatherAgent 행 두 개가 보이는 Microsoft 365 관리 센터의 Agent 365 레지스트리" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>관리자 화면에도 두 개가 보인다. 테넌트 전체 개수와 환경 ID는 제외했다.</figcaption>
</figure>

처음 보면 관리자도 사용자와 똑같은 문제를 겪는다. 이름이 같아서는 각 항목이 무엇을 나타내는지 알 수 없다. 이 ZIP 시나리오에서 하나는 **Studio 게시로 생성된 메이커 공유 에이전트**였고, 다른 하나는 **ZIP을 별도로 업로드해 생성된 조직 게시 ID**였다. Studio의 서로 다른 두 프로젝트가 아니라 별개의 배포 ID였다.

통합 워크플로와의 차이는 중요하다. **여기서 설명하는 Microsoft Copilot 하네스 환경에서는 Studio의 통합 조직 카탈로그 워크플로로 게시하면 공유 에이전트와 조직 게시 에이전트가 하나로 합쳐져 레지스트리 항목 하나가 된다. ZIP을 따로 업로드하면 관리할 항목이 두 개로 남는다.**

> **관찰 범위:** 단일 항목이라는 결과는 여기서 다룬 Microsoft Copilot 하네스 환경에 해당한다. [Microsoft Learn의 일반적인 레지스트리 지침](https://learn.microsoft.com/microsoft-agent-365/admin/agent-registry-overview#agent-types)에는 승인 후를 포함해 게시자 기록이 여러 개 존재할 수 있다고도 설명되어 있다. 모든 에이전트 유형이나 테넌트 수명 주기에서 레지스트리 항목 수가 같다고 가정하면 안 된다.

### 두 기록 구분하기

각 항목을 열어 **게시자 유형**과 사용할 수 있는 제어 기능을 확인한다. 서로 다른 날씨 에이전트 두 개가 아니라 동일한 기반 에이전트에 대한 게시 기록 두 개를 구분하는 것이다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/the-case-of-the-duplicate-agents/admin-controls-side-by-side.png' | relative_url }}" alt="나란히 놓인 관리 센터 화면 두 개. 왼쪽의 메이커 공유 항목에는 새 소유자 지정이 있고 설치 버튼은 없으며, 오른쪽의 조직 관리 항목에는 설치 버튼과 사용 가능 대상 아래 모든 사용자 선택이 표시됨" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>예시: 왼쪽은 메이커 공유 항목, 오른쪽은 조직 게시 항목.</figcaption>
</figure>

**작성자가 공유함** 항목에는 **새 소유자 지정**이 있었지만 **설치** 버튼은 없었다. **사용 가능 대상** 창에는 **공유 에이전트에는 가용성 설정이 없음**이라고 표시됐다. 즉, 관리자가 스토어 가용성을 구성하는 기록이 아니었다.

**조직에서 게시함** 항목에는 **설치**와 **사용 가능 대상** 선택기가 있었다. 조직 배포를 관리하는 기록은 이 항목이다. **사용 가능 대상**에서 **모든 사용자**를 선택하면 사용자가 직접 찾아 설치할 수 있다는 뜻이지, 모든 사용자에게 에이전트가 이미 사전 설치되었다는 뜻은 아니다.

조직 배포 링크와 Studio에서 복사한 링크도 비교했다. 두 링크의 `titleId` 값은 **서로 달랐다**. 기반 에이전트는 같지만 배포 기록과 링크가 각각 두 개이고, 관리자 제어 기능도 달랐다.

## 3부: 게시 전에 경험 선택하기

**패키지 형식이 아니라 사용자가 경험할 방식과 배포 책임자를 먼저 정해야 한다.** **팀 에이전트**라면 메이커가 필요한 사용자나 그룹과 공유를 관리한다. **엔터프라이즈 에이전트**라면 조직이 Agent 365 워크플로와 Microsoft 365 관리 센터를 통해 배포를 관리한다. 서로 다른 하네스가 아니라 배포 전략의 차이다.

아래 표는 이 선택지와 여기서 관찰한 Microsoft Copilot 하네스 시나리오의 레지스트리 동작을 보여 준다.

| 선택 경로 | 결과 |
|---|---|
| **팀 에이전트** → Studio 기본 도구 모음에서 게시한 뒤 **공유**를 사용해 사용자나 보안 그룹 추가 | **나와 공유됨**에 표시되며 명시적으로 공유된 사용자가 볼 수 있다. |
| **엔터프라이즈 에이전트** → 통합 워크플로: Studio 제출 + Agent 365 승인 | 에이전트가 통합되어 레지스트리 항목 하나가 된다. |
| **엔터프라이즈 에이전트** → 별도 ZIP 업로드 | 메이커 공유 ID와 조직 게시 ID가 각각 생겨 레지스트리 항목 두 개가 된다. |
| 조직 게시 항목 | MAC에서 관리하며 필요한 경우 Teams 관리 센터도 사용한다. 사용자는 Copilot의 **조직에서 만든 항목**에서 검색하고 설치할 수 있다. |
| ZIP 경로에서 같은 최종 사용자가 메이커 공유 목록도 명시적으로 볼 수 있음 | **나와 공유됨**과 **조직에서 만든 항목**에 카드가 하나씩 표시되어 사용자가 혼란을 겪는다. |
| ZIP 경로에서 조직 사용자가 조직 게시 항목만 검색함 | 조직 사용자의 검색 경로는 하나다. 관리자는 태그로 두 기록을 구분할 수 있다. |

**엔터프라이즈 배포라면 가능할 때 Studio에서 Agent 365 승인까지 이어지는 통합 워크플로를 사용하고, 테넌트의 Teams/Copilot 통합 상태를 고려해 MAC에서 배포를 관리해야 한다.** 검색 가능성과 사전 설치에는 [**사용 가능 대상** 및 **설치 대상**](https://learn.microsoft.com/en-us/microsoft-agent-365/admin/agent-details#agent-availability-and-installation)을 사용하고, 지원되는 경우 [**사용자에게 고정**](https://learn.microsoft.com/en-us/microsoft-agent-365/admin/agent-details#view-agent-details)을 활용한다. 1부에서 설명한 필요한 Teams 관리자 작업도 포함해야 한다.

스토어 배포 이외의 Microsoft Copilot 하네스 거버넌스는 [비용 통제 및 거버넌스 안내](https://microsoft.github.io/mcscatblog/posts/copilot-harness-cost-governance/)를 참고한다. 이 안내는 메이커 개발과 비용이 지원되는 프로덕션 사용을 구분한다.

별도의 ZIP 경로를 사용하더라도 두 관리자 기록이 사용자에게 선택지 두 개로 보일 필요는 없다. Studio에서 메이커 공유 에이전트를 지정된 사용자나 그룹, 즉 엔터프라이즈 사용자에게 명시적으로 공유하지 않으면 된다. 검색과 설치는 조직 게시 항목에서만 이뤄지게 한다. 그러면 추가 기록은 관리상의 문제로 남고 사용자에게 혼란을 주지 않는다.

> **Studio에서 필요한 사용 권한은 유지해야 한다.** 이 시나리오에서는 **조직 전체 사용 액세스 공유**를 켜 둬야 한다. 이 설정만으로 **나와 공유됨**이 채워지지는 않는다. 메이커의 명시적 공유를 피하는 것은 사용자가 에이전트와 대화하는 데 필요한 권한까지 없애는 것과 다르다.

### 태그로 관리자 복잡성을 관리하기

ZIP 경로에서는 두 기록을 쉽게 구분할 수 있게 해야 한다. 레지스트리에서 각 항목을 열고 조직에서 사용할 수 있는 태그 중 **메이커 공유**나 **엔터프라이즈** 같은 레이블을 골라 [**태그 추가**](https://learn.microsoft.com/en-us/microsoft-agent-365/admin/agent-details#tag-an-agent)를 선택한다. 필요한 경우 관리자가 **에이전트 설정**에서 해당 레이블을 구성할 수 있다.

태그는 에이전트 페이지와 레지스트리의 **태그** 열에 표시되며, 관리자는 태그로 필터링할 수 있다. 태그는 시각적 레이블이지 병합이나 액세스 제어가 아니다. **태그는 관리자가 기록을 구분하도록 돕고, 게시 및 공유 전략은 사용자가 중복해서 보지 않도록 한다.**

### 이미 중복으로 보이나요?

먼저 메이커가 배포하는 팀 에이전트인지 관리자가 배포하는 엔터프라이즈 에이전트인지 합의해야 한다. ZIP 기반 엔터프라이즈 배포라면 명시적 공유가 겹치는지 확인한다. 병행 중인 메이커 공유 배포를 철회하기 전에 사용자가 계속 액세스할 수 있는지 확인한 뒤 관리자용 태그를 붙인다.

> **중복 목록을 없애려고 공유 에이전트를 차단하면 안 된다.** 이 시나리오에서 **작성자가 공유함** 기록의 [**차단**](https://learn.microsoft.com/en-us/microsoft-agent-365/admin/agent-actions#block-or-unblock-agents)을 선택하면 공유 게시만 차단하는 것이 아니라 기반 Copilot Studio 에이전트를 차단한다. 두 게시 경로가 같은 에이전트를 사용하므로 **사용자는 조직 게시 목록을 통해서도 액세스할 수 없게 된다.** 에이전트를 차단하는 대신 명시적 공유와 조직 배포를 조정해 검색 경로가 겹치지 않게 해야 한다.

후속 글에서는 사용자 액세스를 유지하면서 배포를 관리자 관리 목록으로 옮기는 데 초점을 두고, 메이커 공유에서 조직 게시로 전환하는 과정을 안내한다.

마지막으로 메이커가 아닌 계정으로 테스트한다. 의도한 목록을 찾아 추가한 뒤 실제 프롬프트를 보내 본다. **먼저 경험을 선택한다. 게시 워크플로와 배포 책임자는 그 선택에 맞춰 정하면 된다.** 일기예보는 게시 전략보다 이해하기 쉬워야 하니까.
