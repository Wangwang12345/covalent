'use strict';
/* 根据用户输入编译出真正可运行的静态应用。 */

const crypto = require('crypto');
const parser = require('./parser');
const implementations = require('./implementations');

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function hash(str) {
  return crypto.createHash('sha256').update(String(str)).digest('hex');
}

function slugify(text) {
  const raw = String(text || '').toLowerCase();
  const latin = raw.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
  return latin || 'brief-' + hash(raw).slice(0, 8);
}

const ALLOWED_KINDS = new Set(['hello', 'checkin', 'blog', 'booking', 'shop', 'qa', 'task']);
const HEX = /^#[0-9a-fA-F]{6}$/;

/* 模型输出是不可信输入：只接受白名单字段，做类型/格式校验，绝不拼接进可执行代码。 */
function sanitizeLLMSpec(llm) {
  if (!llm || typeof llm !== 'object') return null;
  const out = {};
  if (ALLOWED_KINDS.has(llm.kind)) out.kind = llm.kind;
  if (typeof llm.title === 'string' && llm.title.trim()) out.title = llm.title.trim().slice(0, 80);
  if (typeof llm.accent === 'string' && HEX.test(llm.accent)) out.accent = llm.accent;
  if (typeof llm.summary === 'string' && llm.summary.trim()) out.summary = llm.summary.trim().slice(0, 300);
  if (typeof llm.model === 'string' && llm.model.trim()) out.model = llm.model.trim().slice(0, 60);
  if (Array.isArray(llm.fields)) {
    out.fields = llm.fields.filter((f) => typeof f === 'string' && f.trim()).slice(0, 12).map((f) => f.trim().slice(0, 40));
  }
  return Object.keys(out).length ? out : null;
}

/* 模型直接产出的代码文件：路径白名单 + 大小上限，防路径穿越与超大输出。 */
const ALLOWED_FILES = new Set(['index.html', 'assets/styles.css', 'assets/main.js']);
const MAX_FILE_BYTES = 160 * 1024;

function sanitizeCodegen(cg) {
  if (!cg || typeof cg !== 'object' || !cg.files || typeof cg.files !== 'object') return null;
  const files = {};
  for (const key of Object.keys(cg.files)) {
    if (!ALLOWED_FILES.has(key)) continue;
    const val = cg.files[key];
    if (typeof val !== 'string' || !val.trim()) continue;
    if (Buffer.byteLength(val, 'utf8') > MAX_FILE_BYTES) continue;
    files[key] = val;
  }
  if (!files['index.html']) return null;
  return {
    files,
    title: typeof cg.title === 'string' && cg.title.trim() ? cg.title.trim().slice(0, 80) : '',
    description: typeof cg.description === 'string' && cg.description.trim() ? cg.description.trim().slice(0, 300) : '',
    model: typeof cg.model === 'string' ? cg.model.trim().slice(0, 60) : '',
  };
}

function build(idea, overrides) {
  overrides = overrides || {};
  const raw = String(idea || '').trim();
  if (!raw) return null;
  const parsed = parser.analyze(raw);
  const reqs = parsed.requirements.length ? parsed.requirements : [raw];
  const codegen = sanitizeCodegen(overrides.codegen);
  const llm = sanitizeLLMSpec(overrides.llm);
  const renderInput = { raw, requirements: reqs, title: llm && llm.title ? llm.title : '' };
  if (llm && llm.fields) renderInput.fields = llm.fields;
  const impl = codegen ? null : implementations.render(renderInput);
  const chosenKind = codegen ? 'generated' : (llm && llm.kind ? llm.kind : impl.kind);
  const minimal = !codegen && chosenKind === 'hello';
  const title = codegen && codegen.title
    ? codegen.title
    : (minimal ? 'Hello, world.' : (llm && llm.title ? llm.title : String(reqs[0] || raw).slice(0, 80)));
  const spec = {
    raw,
    requirements: reqs,
    constraints: parsed.constraints,
    minimal,
    generated: !!codegen,
    kind: chosenKind,
    kindLabel: codegen ? '模型生成' : (implementations.LABELS[chosenKind] || impl.label),
    title,
    slug: overrides.slug || slugify(reqs[0] || raw),
    style: overrides.style || (minimal ? 'paper' : 'app'),
    accent: overrides.accent || (llm && llm.accent) || '#5b5bd6',
    createdAt: Date.now(),
    sourceHash: hash(raw).slice(0, 12),
    llm: llm || null,
    codegen: codegen ? { used: true, model: codegen.model, description: codegen.description } : { used: false },
  };

  let html, css, js;
  if (codegen) {
    // 模型生成模式：使用模型写出的真实代码，仅在 HTML 头部注入来源标记（不触碰 body 逻辑）。
    html = codegen.files['index.html'];
    const meta = '<!-- nova:generated-by ' + esc(codegen.model || 'llm') + ' | idea: ' + esc(raw).slice(0, 200) + ' -->\n';
    html = /<head[^>]*>/i.test(html) ? html.replace(/(<head[^>]*>)/i, '$1\n' + meta) : meta + html;
    css = codegen.files['assets/styles.css'] || '/* 模型未产出样式 */\n';
    js = codegen.files['assets/main.js'] || '/* 模型未产出脚本 */\n';
  } else {
    const icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#5b5bd6"/><path d="M18 44V20h6l16 16V20h6v24h-6L24 28v16z" fill="#fff"/></svg>';
    html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(spec.title)}</title>
<meta name="description" content="${esc(raw)}">
<meta name="nova:idea" content="${esc(raw)}">
<meta name="nova:requirements" content="${esc(reqs.join(' | '))}">
<meta name="nova:implementation" content="${esc(spec.kind)}">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon)}">
<link rel="stylesheet" href="./assets/styles.css">
</head>
<body>
${impl.body}
<script src="./assets/main.js" defer></script>
</body>
</html>
`;
    const accentRule = ':root{--ac:' + spec.accent + '}\n/* 主题色来源：' + (llm && llm.model ? 'LLM ' + llm.model : '默认') + ' */\n';
    css = accentRule + impl.css + '\n/* source: ' + raw.replace(/\*\//g, '* /').replace(/[\r\n]+/g, ' ') + ' */\n';
    js = impl.js + '\n/* source: ' + raw.replace(/\*\//g, '* /').replace(/[\r\n]+/g, ' ') + ' */\n';
  }

  const files = {
    'index.html': html,
    'assets/styles.css': css,
    'assets/main.js': js,
    'content/brief.json': JSON.stringify({
      idea: raw,
      charCount: parsed.charCount,
      requirements: reqs,
      constraints: parsed.constraints,
      implementation: spec.kind,
      implementationLabel: spec.kindLabel,
      generated: !!codegen,
      sourceHash: spec.sourceHash,
      codegen: codegen ? {
        used: true,
        model: codegen.model || null,
        description: codegen.description || null,
        files: Object.keys(codegen.files),
      } : { used: false },
      llm: llm ? {
        used: true,
        model: llm.model || null,
        understoodKind: llm.kind || null,
        title: llm.title || null,
        accent: llm.accent || null,
        summary: llm.summary || null,
      } : { used: false },
      generatedAt: new Date().toISOString(),
    }, null, 2) + '\n',
    'README.md': `# ${spec.title}\n\n本次输入：\n\n\`\`\`text\n${raw}\n\`\`\`\n\n需求条目：\n\n${reqs.map((r, i) => `${i + 1}. ${r}`).join('\n')}\n\n实现类型：${spec.kindLabel}（${spec.kind}）\n\n${codegen ? `由 ${codegen.model || '大模型'} 直接生成的应用代码。${codegen.description ? '\n\n' + codegen.description + '\n' : ''}\n\n目录结构：index.html / assets/styles.css / assets/main.js。直接打开 index.html 即可运行，按需修改即可扩展。\n` : '页面是真实可运行的静态应用，数据保存在浏览器 localStorage，不依赖外部服务。\n'}\n`,
    'package.json': JSON.stringify({ name: spec.slug, private: true, scripts: { dev: 'npx serve .' } }, null, 2) + '\n',
  };
  return { spec, files };
}

module.exports = { build, hash, esc };
