---
layout: chapter
date: 2026-05-30
title: "Cowork Collective — Copilot Cowork 핸즈온 미션"
short_title: "Cowork Collective 개요"
description: "Microsoft 365 Copilot Cowork에게 실제 업무를 위임해보는 실습 미션 모음 (한국어판)"
order: 1
category: cowork
parent: "cowork"
is_parent: true
---

## 🤝 Cowork Collective란?

Cowork Collective는 **Microsoft 365 Copilot Cowork**를 직접 다뤄보는 핸즈온 실습 미션 모음입니다. Copilot Cowork는 작업을 위임하면 Microsoft 365 환경 전반(메일, 일정, 문서, Teams 등)에서 **여러 단계를 스스로 계획하고 실행**하는 새로운 방식의 에이전트입니다.

사용 흐름은 단순합니다.

1. 원하는 결과를 자연어로 설명합니다.
2. Copilot Cowork가 작업을 단계로 분해해 계획을 세웁니다.
3. 메일 발송, 회의 예약, 문서 생성, Teams 게시 등 **실제 행동을 하기 전에 사용자 승인**을 받습니다.

> **참고 (전제 조건)**
> Copilot Cowork는 현재 **Microsoft 365 Frontier 프리뷰 프로그램**을 통해 제공됩니다. 실습을 완료하려면 사용자 계정과 테넌트 모두 Frontier 액세스가 필요하며, Cowork는 **Anthropic 모델**에 의존하므로 관리자가 [Microsoft 365 관리 센터](https://admin.microsoft.com/)에서 해당 모델을 활성화해야 합니다.

---

## 🧩 Copilot Cowork 기본 기능

Copilot Cowork는 다음과 같은 **내장 스킬**을 제공합니다.

- **커뮤니케이션**: 메일 작성·발송, Teams 채널 게시, 받은 편지함 정리
- **문서**: Word 문서, Excel 스프레드시트, PowerPoint, PDF 생성
- **일정**: 자연어 기반 회의 예약, 일정 충돌 관리, 일일 브리핑
- **검색**: 조직 내 정보·사람 검색, 심층 리서치
- **자동화**: 반복 작업을 스케줄에 맞춰 실행

OneDrive에 저장한 **커스텀 스킬**(`SKILL.md`)을 추가로 등록할 수도 있으며, 대부분의 작업은 실행 전에 사용자 승인을 요청합니다.

---

## 🎯 미션 목록

| 미션 | 주제 | 난이도 | 소요 시간 |
|------|------|--------|-----------|
| 🏢 [Badge Check]({{ '/chapters/cowork1-badge-check/' | relative_url }}) | CSV 분석 + 커스텀 스킬로 HTML 리포트 생성 | ⭐ | 약 25분 |
| 🔒 [The Compliance Packet]({{ '/chapters/cowork2-compliance-packet/' | relative_url }}) | 다중 문서 기반 감사 패키지(Word/Excel) 생성 | ⭐⭐ | 약 25분 |
| 🏖️ [Out of Office Vacation Handoff]({{ '/chapters/cowork3-out-of-office/' | relative_url }}) | 휴가 전 업무 인수인계 자동화 + 스케줄 자동화 | ⭐ | 약 20분 |

각 미션은 독립적으로 진행할 수 있습니다. 왼쪽 사이드바 또는 위 표에서 원하는 미션을 선택해 시작하세요.

---

## 📚 참고 자료

- 📖 [Copilot Cowork 개요 — Microsoft Learn](https://learn.microsoft.com/copilot/microsoft-365/cowork/)
- 📖 [Copilot Cowork 시작하기](https://learn.microsoft.com/copilot/microsoft-365/cowork/get-started)
- 🚀 [Microsoft 365 Copilot Frontier 프로그램 참여](https://adoption.microsoft.com/copilot/frontier-program/)

---

> **출처 안내**
> 이 콘텐츠는 Microsoft **Agent Academy**의 [Cowork Collective](https://microsoft.github.io/agent-academy/cowork-collective/) 실습을 한국어로 현지화한 것입니다. 원문 및 최신 내용·랩 에셋은 원본 사이트를 참고하세요.
> 원문 출처: <https://microsoft.github.io/agent-academy/cowork-collective/>
