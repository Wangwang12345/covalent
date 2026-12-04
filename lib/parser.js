'use strict';
/* 逐字解析用户输入：只切分，不改写、不补文案。 */

const LEAD = /^(?:请|麻烦|请你|麻烦你|帮我|给我|我想|我要|我需要|要|想|来|开发|搭建|生成|制作|做|建|写|搞|弄)\s*(?:一个|一款|个|张|套|份|家|间)?\s*/;
const LINK = /(?:还要有|还需要|还要|并且|另外|同时|以及|加上|包含|包括|支持|可以)/;
const NEG = /(?:不需要|不要|无需|不加|别加)(?:其他|别的|多余|额外)?(?:功能|东西|内容|模块|页面)/g;

function clean(s) {
  let x = String(s || '').trim();
  x = x.replace(LEAD, '');
  x = x.replace(/^(?:给|为|把|让)(?:一家|一间|一个)?/, '');
  x = x.replace(LEAD, '');
  return x.replace(/[。！!？?，,、；;\s]+$/g, '').trim();
}

function requirements(idea) {
  const out = [];
  const seen = new Set();
  const source = String(idea || '').replace(NEG, '，');
  for (const chunk of source.split(/[，,、；;。!！?？\n]+/)) {
    const parts = LINK.test(chunk) ? chunk.split(LINK).filter(Boolean) : [chunk];
    for (const part of parts) {
      const p = clean(part);
      if (!p || p.length < 2 || p.length > 60 || seen.has(p)) continue;
      seen.add(p);
      out.push(p);
    }
  }
  return out.slice(0, 12);
}

function analyze(idea) {
  const raw = String(idea || '');
  const reqs = requirements(raw);
  const constraints = [];
  const m = raw.match(/(?:不需要|不要|无需|不加|别加)(?:其他|别的|多余|额外)?(?:功能|东西|内容|模块|页面)/);
  if (m) constraints.push(m[0]);
  return {
    raw,
    charCount: Array.from(raw).length,
    requirements: reqs,
    constraints,
    isMinimal: /hello[\s_-]*world|helloworld|极简|最简|简洁(的)?(页面|单页|小站)|不需要其他功能/i.test(raw),
  };
}

module.exports = { analyze, requirements, clean };
