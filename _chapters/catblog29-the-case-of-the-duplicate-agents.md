---
layout: "chapter"
title: "중복된 에이전트의 미스터리"
short_title: "중복된 에이전트의 미스터리"
description: "Copilot의 중복 에이전트 목록을 계기로 제작자 공유와 조직 게시, 배포 관리 주체를 살펴봅니다."
date: 2026-12-01
order: 29
category: "catblog"
source_url: "https://microsoft.github.io/mcscatblog/posts/the-case-of-the-duplicate-agents/"
source_author: "Microsoft Copilot Studio CAT"
source_published: "2026-12-01"
source_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"
canonical_url: "https://microsoft.github.io/mcscatblog/posts/the-case-of-the-duplicate-agents/"
---

<div class="info-box note" markdown="1">
**원문 번역 게시물** — 이 글은 [The Custom Engine](https://microsoft.github.io/mcscatblog/)(Microsoft Copilot Studio CAT)의 ericsche와 maxime-vignal이 작성한 [The Case of the Duplicate Agents](https://microsoft.github.io/mcscatblog/posts/the-case-of-the-duplicate-agents/)(2026-12-01)을 한글로 옮긴 것입니다. 원문 표현이 우선합니다.
</div>

<style>
article > header .preview-img {
  aspect-ratio: auto;
  height: auto;
}
article > header .preview-img img {
  height: auto;
}
.content > p.text-center {
  margin-inline: auto;
}
#publishing-comparison li + li {
  border-top: 1px solid var(--main-border-color, #e1dfdd);
  padding-top: 0.75rem;
}
@supports (grid-template-rows: subgrid) {
  #publishing-comparison > section {
    display: grid;
    grid-template-rows: subgrid;
    grid-row: span 8;
  }
  #publishing-comparison ul {
    display: grid;
    grid-template-rows: subgrid;
    grid-row: span 7;
  }
}
</style>

한 고객과 함께 일하던 중 사용자들이 Copilot에서 같은 에이전트를 두 번 보게 되었습니다. 이름도 아이콘도 같은 카드가 두 개였고, 당연한 질문이 나왔습니다. **어느 쪽을 사용해야 할까요?** 고객은 에이전트를 배포하고 싶었지, 모두에게 틀린 그림 찾기를 시키고 싶었던 게 아닙니다.

너무 열정적으로 눌린 **Publish** 버튼을 탓하기 전에, Microsoft Copilot Studio(MCS)에서 만들고 [**Microsoft Copilot harness**](https://learn.microsoft.com/en-us/microsoft-copilot-studio/harnesses-overview#microsoft-copilot-harness)로 구동되는 작은 날씨 에이전트의 여정을 되짚어 보기로 했습니다. **Teams + Microsoft 365** 채널을 거쳐 Microsoft 365 관리 센터까지, 중간에는 ZIP 파일도 등장합니다. *자, 안내를 따라가 보시죠(suivez le guide).*

두 개의 카드가 나타난 이유와 공유, 조직 게시, 업데이트가 어떻게 맞물리는지, 그 이면에서 실제로 무슨 일이 일어나는지 함께 살펴봅시다. 첫 번째 질문은 어떤 게시 버튼을 누르느냐가 아닙니다. **어떤 경험을 원하는가, 즉 제작자가 배포하는 팀 에이전트인가, 아니면 Agent 365와 Microsoft 365 관리 센터를 통해 배포하는 엔터프라이즈 에이전트인가?** 먼저 이를 결정한 다음 그에 맞는 게시 경로와 공유 제어를 선택하세요.

## 1부: 전체 상황 이해하기

**Studio에서 게시하면 구성된 채널에서 에이전트를 실행할 수 있게 됩니다. 하지만 조직 스토어에 에이전트가 등록되는 것은 아닙니다.** 에이전트를 게시하고 Teams 및 Microsoft 365 Copilot에 연결한 후 사용자에게 제공하는 방법은 두 가지입니다. 제작자가 공유하거나 조직에서 게시하도록 제출하는 것입니다.

### 제작자가 공유하기

Microsoft Copilot harness는 [개별 사용자, 보안 그룹 또는 조직과의 공유](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/authoring-share-agent)를 지원합니다. 공유 링크를 사용하면 이미 액세스 권한이 있는 사람이 게시된 에이전트를 열고 추가할 수 있지만, **링크를 보내는 것만으로는 액세스 권한이 부여되지 않습니다**. 테넌트 정책에 따라 제작자가 Studio에서 에이전트를 사용할 수 있는 사람을 관리합니다.

> **조직 전체 사용 권한은 조직 전체 검색 가능성과 다릅니다.** **Org-wide sharing for use access**를 활성화하면 조직 전반의 사람들이 에이전트를 사용할 수 있지만, **Shared with you**에 표시되지는 않습니다.

그곳에서 검색할 수 있게 하려면 Copilot Studio에서 에이전트를 열고 기본 도구 모음의 **Publish** 옆에 있는 [**Share**](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/authoring-share-agent#share-an-agent-for-viewing-and-testing)를 선택합니다. 대상 사용자나 보안 그룹을 추가한 다음 **Share**를 눌러 확인합니다. 이렇게 명시적으로 공유받은 사용자는 **Shared with you**에서 에이전트를 찾을 수 있습니다. 이 작업으로 **Built by your org**에 게시되는 것은 아니며, 그러려면 조직 게시 워크플로가 필요합니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/the-case-of-the-duplicate-agents/copilot-shared-with-you-card.png' | relative_url }}" alt="Copilot에서 EricWeatherAgent 카드 위에 표시된 Shared with you 제목" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>Copilot에 표시된 제작자 공유 목록. 제목과 에이전트 카드만 보이도록 잘랐습니다.</figcaption>
</figure>

여기서 다루는 Microsoft Copilot harness 환경에서는 채널에 게시하면 제작자 공유 에이전트와 공유 링크가 생성됩니다. Agent 365가 에이전트를 거버넌스 관리하기 위해 누군가 그 링크를 받거나 클릭할 필요는 없습니다. Microsoft Learn에는 [생성 시 자동 등록](https://learn.microsoft.com/microsoft-agent-365/builder/agent-registry)도 설명되어 있습니다. 거버넌스 인벤토리와 스토어 배포는 구분해야 합니다. Microsoft 365 관리 센터(MAC)에 에이전트가 있다는 사실이 조직 스토어에 등록되었다는 증거는 아닙니다.

### 조직에 게시하기

[Microsoft Copilot harness 게시 흐름](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/publication-publish-agent#publish-your-agent-for-the-first-time)에서는 게시가 성공한 후 에이전트를 공유하거나 조직 카탈로그에 추가하는 옵션을 제공합니다. 이 테스트에서 사용한 채널 환경의 조직 스토어 경로는 **Availability options → Show to everyone in my org → Submit to org catalog**였습니다. 관리자는 [**Agents → All agents → Requests**](https://learn.microsoft.com/microsoft-agent-365/admin/agent-requests)에서 제출을 검토하고 **Publish to store**를 선택할 수 있습니다. Studio의 표현과 달리 관리자는 설치 대상을 전체 사용자 또는 선택한 사용자나 그룹으로 제한할 수 있습니다. **사전 설치는 선택 사항입니다.**

이 통합 워크플로는 중요합니다. 여기서 설명하는 환경에서는 공유 에이전트와 조직 게시 에이전트를 하나로 통합하기 때문입니다. 다운로드한 ZIP을 별도로 업로드하면 다른 경로를 따르며, 이는 2부에서 살펴보겠습니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/the-case-of-the-duplicate-agents/copilot-built-by-your-org.png' | relative_url }}" alt="Copilot에서 EricWeatherAgent 카드 위에 표시된 Built by your org 제목" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>Copilot에 표시된 조직 게시 목록. 두 스크린샷의 일부를 합성했습니다.</figcaption>
</figure>

> **Teams와 Copilot: 테넌트의 통합 관리 상태를 확인하세요.** 관리 환경은 테넌트가 [**통합 에이전트 및 앱 관리**](https://learn.microsoft.com/en-us/microsoftteams/uam-tac-mac)로 전환되었는지에 따라 달라집니다.
>
> **통합 전**에는 두 포털에서 관리 작업을 계획하세요. Copilot 배포는 MAC에서 관리하고, [설치](https://learn.microsoft.com/en-us/microsoftteams/install-teams-apps)와 [고정](https://learn.microsoft.com/en-us/microsoftteams/teams-app-setup-policies#pin-apps)은 **Teams 관리 센터(TAC)**에서 관리합니다. 두 채널에 게시하는 것만으로 두 클라이언트 모두에 에이전트가 사전 설치되거나 고정되지는 않습니다.
>
> **통합 후**에는 에이전트/앱 상태, 가용성 및 사용자 할당 설정이 MAC과 TAC 사이에 동기화되어 중복 관리가 줄어듭니다. 대상 클라이언트마다 설치와 고정을 확인하세요. 통합되었다고 해서 모든 배포나 고정 작업이 두 클라이언트에 동일하게 적용되는 것은 아닙니다. 특히 Teams 앱 모음 고정에는 Teams 앱 설정 정책을 확인하세요.

### 제작자 공유와 조직 게시 비교

<div id="publishing-comparison" class="gap-3 mb-4" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));">
  <section class="border rounded-3" style="min-width: 0; padding: 1rem;">
    <h4 class="mt-0" data-toc-skip>제작자 공유</h4>
    <ul class="list-unstyled mb-0">
      <li class="mb-3"><strong>검색:</strong> 사용자에게 액세스 권한이 있으면 직접 링크로 찾을 수 있고, 제작자가 에이전트의 <strong>Share</strong> 버튼으로 사용자나 그 보안 그룹에 명시적으로 공유하면 <strong>Shared with you</strong>에 표시됩니다. 조직 전체 사용 권한 토글만으로는 표시되지 않습니다.</li>
      <li class="mb-3"><strong>가용성:</strong> 테넌트 정책에 따라 제작자가 Studio에서 액세스 권한을 부여합니다.</li>
      <li class="mb-3"><strong>사전 설치:</strong> <strong>아니요.</strong> 공유는 액세스 권한을 제공하지만 사용자를 위해 에이전트를 설치하지는 않습니다.</li>
      <li class="mb-3"><strong>고정:</strong> <strong>아니요.</strong> 제작자 공유는 사용자를 대신해 에이전트를 고정하지 않습니다.</li>
      <li class="mb-3"><strong>Teams 모바일 온보딩:</strong> <strong>공유 링크로는 불가능합니다.</strong> 이 링크로 Teams 모바일 클라이언트에 에이전트를 설치할 수 없습니다.</li>
      <li class="mb-3"><strong>MAC의 게시자 레코드:</strong> <strong>Shared by creator.</strong></li>
      <li><strong>관리자 제어:</strong> <strong>Assign new owner</strong>는 있지만 <strong>Install</strong> 버튼은 없습니다.</li>
    </ul>
  </section>
  <section class="border rounded-3" style="min-width: 0; padding: 1rem;">
    <h4 class="mt-0" data-toc-skip>조직 게시</h4>
    <ul class="list-unstyled mb-0">
      <li class="mb-3"><strong>검색:</strong> 배포 대상에 포함된 경우 Copilot의 <strong>Built by your org</strong> 또는 Teams의 <strong>Built for your org</strong>에서 찾을 수 있습니다.</li>
      <li class="mb-3"><strong>가용성:</strong> 관리자가 목록을 승인하고 <a href="https://learn.microsoft.com/en-us/microsoft-agent-365/admin/agent-details#agent-availability-and-installation"><strong>Available to</strong></a>를 사용해 검색 및 설치 대상을 선택합니다.</li>
      <li class="mb-3"><strong>사전 설치:</strong> <strong>예.</strong> 관리자는 <a href="https://learn.microsoft.com/en-us/microsoft-agent-365/admin/agent-details#agent-availability-and-installation"><strong>Installed for</strong></a>를 사용해 전체 사용자 또는 선택한 사용자나 그룹에 설치할 수 있습니다. Teams 배포는 위에서 설명한 테넌트의 통합 관리 구성에도 영향을 받습니다.</li>
      <li class="mb-3"><strong>고정:</strong> <strong>예.</strong> 지원되는 채널에서 관리자가 <a href="https://learn.microsoft.com/en-us/microsoft-agent-365/admin/agent-details#view-agent-details"><strong>Pin for users</strong></a>를 사용할 수 있습니다. Teams 앱 모음 고정에는 <a href="https://learn.microsoft.com/en-us/microsoftteams/teams-app-setup-policies#pin-apps">Teams 앱 설정 정책</a>을 별도로 확인하세요.</li>
      <li class="mb-3"><strong>Teams 모바일 온보딩:</strong> <strong>관리자 관리 배포.</strong> 클라이언트 지원 여부에 따라 조직 스토어를 통해 에이전트를 제공하거나 <a href="https://learn.microsoft.com/en-us/microsoft-agent-365/admin/agent-details#agent-availability-and-installation">대상 사용자에게 사전 설치</a>합니다. 사용자가 제작자의 공유 링크를 열 필요는 없습니다.</li>
      <li class="mb-3"><strong>MAC의 게시자 레코드:</strong> <strong>Published by your org.</strong></li>
      <li><strong>관리자 제어:</strong> <strong>Available to</strong>는 설치 대상을 제어하며, <strong>Install</strong>은 별도의 관리자 작업입니다.</li>
    </ul>
  </section>
</div>

> **Teams 모바일: 설치에 공유 링크를 사용하지 마세요.** 지원되는 경우 조직 스토어 배포 또는 관리자가 관리하는 사전 설치를 사용하세요. 이 제한은 [**Teams 모바일에서 공유 링크를 통한 설치**](https://learn.microsoft.com/en-us/microsoft-copilot-studio/publication-add-bot-to-microsoft-teams)에 관한 것이며, 지원되는 모바일 클라이언트에서 이미 설치된 에이전트를 사용할 수 있는지에 관한 것은 아닙니다. 다른 모바일 호스트는 별도로 검증하세요.

### 에이전트 버전: 실제로 무엇이 바뀔까요?

관리 센터에서 두 `EricWeatherAgent` 항목은 처음에 모두 `1.0.0`으로 표시되었습니다. 숫자는 같았지만 업데이트 프로세스는 같지 않았습니다. 차이는 Studio에서 게시한 **라이브 에이전트 버전**과 조직 목록에 대해 승인된 **매니페스트/패키지 버전**에 있습니다.

**제작자 공유 에이전트는 Copilot Studio에서 게시가 성공할 때마다 관리 센터 레코드에 표시된 버전이 올라갔습니다.** 편집 내용을 저장하면 초안만 업데이트됩니다. **Publish**는 [Microsoft Copilot harness의 라이브 버전](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/publication-fundamentals-publish-channels#versioning)을 생성하고 자동으로 증가시킵니다. 이 예에서는 공유 항목이 `1.0.0`에서 `1.0.4`로 바뀌었습니다. 이를 통해 제작자는 사용자가 공유 링크로 받는 내용을 확인할 때 최신 게시 릴리스를 추적할 수 있습니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/the-case-of-the-duplicate-agents/shared-agent-version.png' | relative_url }}" alt="Microsoft 365 관리 센터에서 버전 1.0.4를 표시하는 EricWeatherAgent의 Shared Agent 레코드" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>Studio에서 다시 게시한 후 제작자 공유 항목에 버전 <code>1.0.4</code>가 표시됩니다.</figcaption>
</figure>

**조직 게시 목록의 버전은 에이전트의 라이브 기능이 아니라 승인된 앱 패키지를 식별합니다.** Studio에서 에이전트를 다시 게시하는 것만으로는 해당 매니페스트/패키지 버전이 올라가지 않습니다. 조직 목록의 매니페스트와 패키지에 포함된 자산을 업데이트하려면 관리자가 새 패키지를 승인하거나 기존 목록에 적용해야 합니다. 두 가지 경로가 있습니다.

- **Copilot Studio에서 제출합니다.** 채널에 내장된 조직 게시 흐름을 사용해 업데이트된 매니페스트/패키지의 승인을 요청합니다. 관리자는 [**Agents → All agents → Requests**](https://learn.microsoft.com/en-us/microsoft-agent-365/admin/agent-requests#requested-agents-pending-update)를 열고 대기 중인 업데이트를 찾아 **Update in store**를 선택합니다. 승인 전까지 목록에는 이전에 승인된 패키지와 메타데이터가 유지됩니다. 그렇다고 기반 에이전트의 기능이 해당 패키지 승인 당시 상태로 고정되는 것은 아닙니다.
- **업데이트된 ZIP을 관리자에게 보냅니다.** 수동으로 업로드한 목록이라면 [`manifest.json`의 최상위 `version`을 높이고 앱 `id`는 그대로 유지](https://learn.microsoft.com/en-us/microsoftteams/platform/concepts/deploy-and-publish/appsource/post-publish/overview#publish-updates-to-your-app)합니다. `manifestVersion`은 앱 릴리스 번호가 아니라 [스키마 버전](https://learn.microsoft.com/en-us/microsoft-365/extensibility/schema/root)입니다. 관리자는 **Add agent**가 아니라 [기존 앱에서 **Update in store**](https://learn.microsoft.com/en-us/microsoft-agent-365/admin/agent-details#view-agent-details)를 사용합니다.

#### Copilot Studio에서 Publish를 누를 때마다 조직 매니페스트를 업데이트해야 하나요?

**아니요.** 여기서 말하는 것은 에이전트의 기능이 아니라 **앱 매니페스트와 패키지에 포함된 자산**입니다. 패키지에는 `manifest.json`과 로고 같은 자산이 포함됩니다. 매니페스트는 앱의 ID, 표시 방식, 채널 구성을 설명하며 **이름, 설명, 패키지 버전, 시작 프롬프트** 등의 세부 정보를 포함합니다. 에이전트의 라이브 지침, 지식, 스킬 또는 도구의 스냅샷이 아닙니다.

이러한 매니페스트 세부 정보와 패키지 자산이 바뀌지 않았다면 Studio에서 에이전트를 업데이트했다는 이유만으로 관리자 승인을 위한 새 패키지를 제출할 필요는 없습니다. 목록의 이름, 설명, 로고, 시작 프롬프트 또는 다른 매니페스트 설정을 변경했다면 업데이트된 패키지를 제출하세요.

에이전트 업데이트는 별도의 경로를 따릅니다. [**Publish**는 이전 라이브 에이전트 버전을 대체합니다](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/publication-publish-agent#publish-updates-to-your-agent). 이미 액세스 권한이 있는 사용자는 스토어의 매니페스트/패키지 버전이 여전히 `1.0.0`이어도 기존 목록을 통해 업데이트된 에이전트를 사용할 수 있습니다. 에이전트의 동작을 확인하려면 새 대화를 시작하고 변경 사항 자체를 테스트하세요. 스토어 버전은 기능을 나타내는 지표가 아닙니다.

에이전트를 개발, 테스트 및 프로덕션 환경 사이로 승격하는 별도의 작업에 대해서는 [ALM for Copilot Studio Agents: The Foundation](https://microsoft.github.io/mcscatblog/posts/alm-copilot-studio-agents-foundation/)을 참조하세요. 환경 승격과 스토어 배포는 별개의 결정입니다.

## 2부: 하나의 날씨 에이전트, 두 개의 레지스트리 항목

혼란이 가장 중요한 곳, 즉 사용자 화면에서 시작해 보겠습니다. Copilot의 **Plugins** 페이지에서 `EricWeatherAgent`를 검색하면 이름, 아이콘, 게시자가 같은 카드 두 개가 나타납니다. 검색 결과 어디에도 어느 목록이 제작자에게서 왔고 어느 목록이 조직에서 게시되었는지 알려 주는 정보는 없습니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/the-case-of-the-duplicate-agents/copilot-search-duplicate-results.png' | relative_url }}" alt="Copilot Plugins에서 ericweatherAgent를 검색하자 아이콘과 게시자가 같은 EricWeatherAgent 카드 두 개가 나란히 표시된 화면" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>사용자의 딜레마: 어떤 것을 추가해야 할지 눈에 보이는 단서 없이 똑같은 카드가 두 개입니다.</figcaption>
</figure>

사용자에게 사전 설치하기보다 **스토어에서 에이전트를 사용할 수 있도록 제공**하는 배포 방식이라면 이 문제가 중요합니다. 사용자가 직접 에이전트를 찾아 추가해야 하기 때문입니다. “EricWeatherAgent를 검색해서 추가하세요”라는 안내는 갑자기 사용자가 판단할 정보도 없는 선택지가 됩니다. 우리가 두 번 보고 싶었던 것은 일기 예보의 비 소식뿐이었습니다.

작은 날씨 에이전트로 이 시나리오를 재현했습니다. **Teams + Microsoft 365** 채널에 게시한 후 앱 패키지 ZIP을 다운로드하여 MAC에 업로드했습니다. 또한 Studio에서 에이전트의 기본 도구 모음에 있는 **Share**를 사용해 지정된 사용자 또는 보안 그룹에 명시적으로 공유했습니다. 이 조합으로 같은 사용자들에게 **Shared with you**에는 제작자 공유 목록이, **Built by your org**에는 ZIP 업로드 목록이 표시되었습니다. **사용자에게 보이는 중복은 ZIP 파일만이 아니라 배포 경로가 겹치면서 발생했습니다.**

### Agent 365에서도 두 개로 보이다

관리자 화면으로 전환해도 상황이 바로 명확해지지는 않았습니다. MAC의 **Agent 365** 레지스트리, **Agents → All agents → Registry** 아래에 `EricWeatherAgent` 행이 두 개 있었습니다. 둘 다 **Available**로 표시되었고 이름, 아이콘, 게시자, 버전이 같았으며 채널로 Copilot과 Teams가 나열되어 있었습니다. *어디가 다른지 찾아보세요(Cherchez l'erreur).*

<figure class="screenshot">
  <img src="{{ '/assets/catblog/the-case-of-the-duplicate-agents/admin-center-agent.png' | relative_url }}" alt="Microsoft 365 관리 센터의 Agent 365 레지스트리에 같은 EricWeatherAgent 행 두 개가 모두 Available로 표시된 화면" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>관리자에게도 두 개로 보입니다. 테넌트 전체 개수와 환경 ID는 생략했습니다.</figcaption>
</figure>

언뜻 보면 관리자도 사용자와 같은 문제를 겪습니다. 이름이 같아 각 항목이 무엇을 나타내는지 알 수 없습니다. 이 ZIP 기반 시나리오에서 하나는 **Studio에서 게시하여 생성된 제작자 공유 에이전트**이고, 다른 하나는 **ZIP을 업로드하여 별도로 생성된 조직 게시 ID**였습니다. 이들은 서로 다른 배포 ID이지 Studio의 독립된 프로젝트 두 개가 아닙니다.

통합 워크플로와의 차이가 중요합니다. **여기서 설명한 Microsoft Copilot harness 환경에서는 Studio의 통합 조직 카탈로그 워크플로를 통해 게시하면 공유 에이전트와 조직 게시 에이전트가 하나의 레지스트리 항목으로 통합되었습니다. ZIP을 별도로 업로드하면 관리해야 할 항목이 두 개 남았습니다.**

> **이 관찰의 범위:** 단일 항목 결과는 여기서 다룬 Microsoft Copilot harness 환경을 설명합니다. [Microsoft Learn의 더 폭넓은 레지스트리 지침](https://learn.microsoft.com/microsoft-agent-365/admin/agent-registry-overview#agent-types)에서는 승인 후를 포함해 여러 게시자 레코드가 생기는 것도 예상되는 동작으로 설명합니다. 모든 에이전트 유형이나 테넌트 수명 주기에서 같은 수의 레지스트리 항목이 생긴다고 가정하지 마세요.

### 두 레코드 구별하기

각 항목을 열어 **게시자 유형**과 사용 가능한 제어 기능을 확인하세요. 지금 구분하는 것은 같은 기반 에이전트에 대한 두 게시 레코드이지, 서로 다른 날씨 전문 지식 두 세트가 아닙니다.

<figure class="screenshot">
  <img src="{{ '/assets/catblog/the-case-of-the-duplicate-agents/admin-controls-side-by-side.png' | relative_url }}" alt="나란히 놓인 두 관리 센터 화면: 왼쪽 제작자 공유 항목에는 Install 버튼 없이 Assign new owner가 표시되고 오른쪽 조직 관리 항목에는 Install과 Available to에서 선택된 All users가 표시됨" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')">
  <figcaption>이 예에서는 왼쪽이 제작자 공유 항목이고 오른쪽이 조직 게시 항목입니다.</figcaption>
</figure>

**Shared by creator** 항목에는 **Assign new owner**가 있었지만 **Install** 버튼은 없었습니다. 해당 **Available to** 창에는 **Shared agents don't have availability settings**라고 표시되었습니다. 관리자가 스토어 가용성을 구성하는 레코드가 아니었습니다.

**Published by your org** 항목에는 **Install**과 **Available to** 대상 선택기가 있었습니다. 조직 배포를 관리하는 레코드였습니다. **Available to** 아래의 **All users**는 사용자가 직접 검색하고 설치할 수 있다는 뜻이지, 이미 모든 사용자에게 에이전트가 사전 설치되었다는 뜻은 아닙니다.

조직 배포 링크와 Studio에서 복사한 링크도 비교했습니다. 두 링크의 **`titleId` 값은 서로 달랐습니다**. 바로 이것입니다. 기반 에이전트는 같지만 배포 레코드 두 개, 링크 두 개, 그리고 서로 다른 관리자 제어 기능이 있습니다.

## 3부: 게시하기 전에 경험을 선택하세요

**패키지 형식이 아니라 사용자 경험과 배포 주체부터 시작하세요.** **팀 에이전트**는 제작자가 필요한 사용자나 그룹과의 공유를 관리합니다. **엔터프라이즈 에이전트**는 조직이 Agent 365 워크플로와 Microsoft 365 관리 센터를 통해 배포를 관리합니다. 이는 서로 다른 harness가 아니라 배포 전략입니다.

아래 다이어그램은 이러한 선택과 이 Microsoft Copilot harness 시나리오에서 관찰된 레지스트리 동작을 보여 줍니다.

- **팀 에이전트:** 게시한 다음 Studio 기본 도구 모음의 Share로 사용자나 보안 그룹을 추가합니다. 명시적으로 공유받은 사용자는 Shared with you에서 에이전트를 볼 수 있습니다.
- **엔터프라이즈 에이전트:** 조직 게시 경로를 선택합니다. Studio 제출과 Agent 365 승인을 통합한 워크플로는 하나의 통합 레지스트리 항목을 만들고, 별도의 ZIP 업로드는 제작자 공유와 조직 게시라는 두 ID와 두 레지스트리 항목을 만듭니다.
- 두 경로 모두 Microsoft 365 관리 센터와 필요한 경우 Teams 관리 센터에서 관리하며, Built by your org에서 엔터프라이즈 검색과 설치를 제공합니다.
- ZIP을 별도로 업로드할 때 같은 최종 사용자가 명시적으로 공유된 제작자 목록도 본다면 Shared with you와 Built by your org에 카드 두 개가 나타나 혼란이 생깁니다. 그렇지 않으면 조직 사용자는 하나의 검색 경로를 사용하고 관리자는 태그로 두 레코드를 구별합니다.

```mermaid
flowchart TD
    strategy{"Choose the user experience<br/>Who owns distribution?"}
    strategy -->|Team agent| maker["Publish, then use Share in Studio's main toolbar<br/>Add people or security groups"]
    maker --> shared["Shared with you<br/>Visible to explicitly shared users"]

    strategy -->|Enterprise agent| route{"Choose the org-publishing route"}
    route -->|Integrated workflow| integrated["Studio submission + Agent 365 approval<br/>Unified agent: one registry entry"]
    route -->|Separate ZIP upload| zip["Maker-shared + org-published identities<br/>Two registry entries"]

    integrated --> admin["Microsoft 365 admin center<br/>Plus Teams admin center where required"]
    zip -->|Org-published entry| admin
    admin --> org["Built by your org<br/>Enterprise discovery and installation"]

    zip -.-> overlap{"Same end users also see<br/>the explicitly shared maker listing?"}
    overlap -->|Yes| duplicate["Shared with you + Built by your org<br/>Two cards and user confusion"]
    overlap -->|No| clear["One discovery route for org users<br/>Admin distinguishes the two records with tags"]
```

**엔터프라이즈 배포에서는 가능한 한 Studio에서 Agent 365 승인으로 이어지는 통합 워크플로를 사용한 다음, 테넌트의 Teams/Copilot 통합 상태를 고려하여 MAC에서 배포를 관리하세요.** 검색과 사전 설치에는 [**Available to** 및 **Installed for**](https://learn.microsoft.com/en-us/microsoft-agent-365/admin/agent-details#agent-availability-and-installation)를, 지원되는 경우 [**Pin for users**](https://learn.microsoft.com/en-us/microsoft-agent-365/admin/agent-details#view-agent-details)를 사용합니다. 1부에서 설명한 필요한 Teams 관리자 작업도 포함하세요.

스토어 배포 이외의 관련 Microsoft Copilot harness 거버넌스에 대해서는 제작자 개발과 비용이 지원되는 프로덕션 사용을 구분하는 [비용 제어 및 거버넌스 안내](https://microsoft.github.io/mcscatblog/posts/copilot-harness-cost-governance/)를 참조하세요.

별도의 ZIP 경로를 사용하더라도 두 관리자 레코드가 사용자에게 두 개의 선택지가 될 필요는 없습니다. Studio에서 지정된 사용자나 그룹을 통해 엔터프라이즈 대상에게 제작자 공유 에이전트를 추가로 명시적 공유하지 마세요. 이들의 검색과 설치는 조직 게시 목록으로 유지하면 추가 레코드는 사용자에게 보이는 딜레마가 아니라 관리상의 문제로 남습니다.

> **Studio에서 필요한 사용 권한은 유지하세요.** 이 시나리오에서는 **Org-wide sharing for use access**를 활성 상태로 유지해야 하며, 이 설정만으로는 **Shared with you**에 표시되지 않습니다. 명시적인 제작자 공유를 피하는 것은 사용자가 에이전트와 대화하는 데 필요한 권한을 제거하는 것과 다릅니다.

### 태그로 관리자 관점의 복잡성을 명확히 표시하기

ZIP 기반 경로에서는 두 레코드를 쉽게 알아볼 수 있게 하세요. 레지스트리에서 각 항목을 열고 [**Add tag**](https://learn.microsoft.com/en-us/microsoft-agent-365/admin/agent-details#tag-an-agent)를 사용하여 조직에서 사용할 수 있는 태그 중 **Maker-shared**와 **Enterprise** 같은 레이블을 선택합니다. 필요한 경우 관리자가 **Agent settings**에서 해당 레이블을 구성할 수 있습니다.

태그는 에이전트 페이지와 레지스트리의 **Tags** 열에 표시되며, 관리자는 태그로 필터링할 수도 있습니다. 태그는 시각적 레이블이지 병합 작업이나 액세스 제어가 아닙니다. **태그는 관리자가 레코드를 구별하도록 돕고, 게시 및 공유 전략은 사용자에게 중복이 보이지 않도록 합니다.**

### 이미 두 개로 보이나요?

먼저 제작자가 배포하는 팀 에이전트인지, 관리자가 배포하는 엔터프라이즈 에이전트인지 합의하세요. ZIP 기반 엔터프라이즈 배포라면 겹치는 명시적 공유가 있는지 확인하고, 병행 중인 제작자 공유 배포를 철회하기 전에 사용자의 사용 권한이 유지되는지 확인한 다음, 관리자를 위해 레코드에 레이블을 지정하세요.

> **중복 목록을 제거하려고 공유 에이전트를 차단하지 마세요.** 이 시나리오에서 **Shared by creator** 레코드의 [**Block**](https://learn.microsoft.com/en-us/microsoft-agent-365/admin/agent-actions#block-or-unblock-agents)을 선택하면 공유 게시만이 아니라 기반 Copilot Studio 에이전트가 차단됩니다. 두 게시 경로가 같은 에이전트를 사용하므로 **사용자는 Published by your org 목록을 통한 액세스도 잃습니다**. 에이전트를 차단하는 대신 명시적 공유와 조직 배포를 조정해 검색 경로의 중복을 해결하세요.

후속 글에서는 사용자 액세스를 유지하면서 배포를 관리자가 관리하는 목록으로 옮기는 데 초점을 맞춰 제작자 공유에서 조직 게시로 전환하는 과정을 살펴보겠습니다.

그런 다음 제작자가 아닌 계정으로 테스트하세요. 원하는 목록을 찾아 추가하고 실제 프롬프트를 보내 보세요. **먼저 경험을 선택하세요. 게시 워크플로와 배포 주체는 그 선택에 맞추면 됩니다.** 일기 예보는 게시 전략보다 읽기 쉬워야 하니까요.
