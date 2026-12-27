// 형광펜: 받아 적은 글 안의 강조 구간을 눈에 안 보이는 글자 두 개로 감싸 저장함 (HS 강조 글 HE)
//  - 글자 자체는 그대로라서 백업·동기화·검색에 문제없음 (검색할 때는 stripMarks로 표시를 뺌)
//  - 화면에서는 노란 배경으로 보임 (받아 적는 칸 뒤에 같은 글을 깔고 강조 구간만 칠함)
export const HS = '\u2063';
export const HE = '\u2064';
export const stripMarks = (s) => String(s || '').replace(/[\u2063\u2064]/g, '');

// 글을 [{ text, hl }] 조각으로 나눔 (짝이 안 맞는 표시는 무시)
export function splitMarked(s) {
  const out = [];
  const re = /\u2063([^\u2063\u2064]*)\u2064/g;
  let last = 0;
  let m;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push({ text: s.slice(last, m.index), hl: false });
    out.push({ text: m[0], hl: true });
    last = re.lastIndex;
  }
  if (last < s.length) out.push({ text: s.slice(last), hl: false });
  return out;
}

function spansOf(s) {
  const spans = [];
  const re = /\u2063[^\u2063\u2064]*\u2064/g;
  let m;
  while ((m = re.exec(s))) spans.push({ s: m.index, e: m.index + m[0].length });
  return spans;
}

// 고른 글(a~b)을 강조하거나, 이미 강조된 곳이면 강조를 풂.
// 고른 글이 없으면(a === b) 커서가 있는 줄 전체를 대상으로 함.
// 돌려주는 값: { body, caret } 또는 null(강조할 글이 없음)
export function toggleHighlight(body, a, b) {
  if (a > b) [a, b] = [b, a];
  const spans = spansOf(body);

  // 이미 강조된 구간 안이면 → 강조 풀기
  const inside = spans.find((sp) => a >= sp.s && b <= sp.e);
  if (inside) {
    const next = body.slice(0, inside.s) + body.slice(inside.s + 1, inside.e - 1) + body.slice(inside.e);
    return { body: next, caret: Math.max(inside.s, Math.min(b, inside.e - 1) - 1) };
  }

  if (a === b) {
    const ls = body.lastIndexOf('\n', a - 1) + 1;
    const le = body.indexOf('\n', a);
    a = ls;
    b = le < 0 ? body.length : le;
  }
  // 걸쳐 있는 강조 구간은 합쳐서 하나로
  for (const sp of spans) {
    if (sp.s < b && sp.e > a) {
      a = Math.min(a, sp.s);
      b = Math.max(b, sp.e);
    }
  }
  const inner = stripMarks(body.slice(a, b));
  const lead = inner.match(/^\s*/)[0];
  const tail = inner.slice(lead.length).match(/\s*$/)[0];
  const core = inner.slice(lead.length, inner.length - tail.length);
  if (!core) return null;
  const mid = lead + HS + core + HE + tail;
  return { body: body.slice(0, a) + mid + body.slice(b), caret: a + lead.length + core.length + 2 };
}
