// catblog-sync/lib/trust.mjs — 봇이 읽는 이슈·댓글의 작성자 신뢰 판정 (의존성 없음)
//
// 저장소는 공개라 누구나 PR·이슈에 댓글을 달 수 있고 `<!-- catblog-... -->` 마커 문자열도 누구나 쓸 수 있다. 마커를 세거나(수정 요청 대기·수정 라운드 수·병합 실패 수·24시간 세션 예산)
// 마커 댓글의 내용을 읽는(이전 시도의 실패 사유 → 다음 이슈 본문) 모든 곳은 먼저 이 모듈로 작성자를 거른다. 거르지 않으면 타인이 정상 PR 을 닫게 하거나
// 세션 예산을 소진시키거나 다음 시도 이슈(Copilot 지시문)에 문장을 심을 수 있다.
//
// 신뢰 작성자 = 저장소 소유자(또는 CATBLOG_ISSUE_AUTHOR). 이 파이프라인의 쓰기 호출은 전부 PAT(CATBLOG_AGENT_TOKEN = 소유자 신원)로만 하므로(PAT 가 없으면 쓰기 중단 — GITHUB_TOKEN 쓰기 폴백이 없다)
// 봇이 남기는 마커 댓글·마커 이슈의 user.login 은 소유자다. GITHUB_TOKEN(github-actions[bot])은 마커 댓글을 쓰지 않으므로 신뢰 목록에 넣지 않는다.
// author_association 이 OWNER 인 작성자(= 저장소 소유자 본인)도 신뢰한다.
//
// 마커는 댓글 본문의 '한 줄 전체'일 때만 인정한다 — 봇 댓글에 섞여 들어간 PR·업스트림 유래 문자열이 마커 흉내를 내도 걸러지도록(safeText 가 `<!--`·`-->` 도 무력화한다).
export const trustedLogin = (repo, env = process.env) => String(env.CATBLOG_ISSUE_AUTHOR || String(repo).split("/")[0]).toLowerCase();
export const isTrusted = (item, login) => String(item?.user?.login ?? "").toLowerCase() === String(login).toLowerCase() || item?.author_association === "OWNER";
export const hasMarker = (body, mark) => String(body ?? "").split(/\r?\n/).some((l) => l.trim() === mark);
// 신뢰 작성자가 쓴, 마커 줄이 있는 댓글만 (원래 순서 유지)
export const trustedMarked = (items, mark, login) => (items || []).filter((c) => isTrusted(c, login) && hasMarker(c.body, mark));
