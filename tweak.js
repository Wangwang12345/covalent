'use strict';
/* tweak 语义测试：多意图、未识别、幂等 */
const BASE = 'http://127.0.0.1:3101';
const fs = require('fs');
const log = [];

function cookieFrom(res) {
  const sc = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  return sc.map((c) => c.split(';')[0]).join('; ');
}

(async () => {
  const j = (r) => r.json();
  let r = await fetch(BASE + '/api/projects');
  const jar = cookieFrom(r);
  let d = await j(r);
  const proj = (d.projects || []).find((p) => p.done) || (d.projects || [])[0];
  log.push('project=' + proj.id + ' brand=' + proj.brand + ' headline=' + proj.headline);

  const post = (body) => fetch(BASE + '/api/project/' + proj.id + '/tweak', {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: jar },
    body: JSON.stringify(body),
  });

  let t = await post({ text: '换成青色，标题再短一点' });
  let td = await j(t);
  log.push('tweak1 status=' + t.status + ' applied=' + JSON.stringify(td.applied));
  log.push('tweak1 headline=' + (td.project && td.project.headline));

  t = await post({ text: '今天天气不错' });
  td = await j(t);
  log.push('tweak2 status=' + t.status + ' error=' + (td.error || ''));

  t = await post({ text: '标题再短一点' });
  td = await j(t);
  log.push('tweak3 status=' + t.status + ' applied=' + JSON.stringify(td.applied) + ' credits=' + td.credits);

  const rr = await fetch(BASE + '/api/project/' + proj.id + '/file?path=index.html', { headers: { cookie: jar } });
  const fd = await j(rr);
  const m = (fd.body || '').match(/<h1[^>]*>([\s\S]{0,160}?)<\/h1>/);
  log.push('disk h1=' + (m ? m[1].replace(/\s+/g, ' ').slice(0, 90) : 'n/a'));

  fs.writeFileSync('D:\\softs\\WorkBuddydata\\2026-12-03-22-07-33\\tweak.json', JSON.stringify(log, null, 2));
})().catch((e) => fs.writeFileSync('D:\\softs\\WorkBuddydata\\2026-12-03-22-07-33\\tweak.err', e.stack, 'utf8'));
