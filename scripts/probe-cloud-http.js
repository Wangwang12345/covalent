'use strict';
/* 直接 HTTP 探测 .cloud 数据面：带/不带 sharecode、带 Origin，观察状态码。 */
const https = require('https');
const HOST = 'nova-covalent-chat.app.workbuddy.host';
const PK = 'wbpk_5MGwG5L2IUDThU8eMEe41n_gOvIzzb6ruX9piePsjurQuDZVKxCJ7v1';

function req(path, headers) {
  return new Promise((resolve) => {
    const r = https.request({ host: HOST, path, method: 'GET', rejectUnauthorized: false, headers }, (res) => {
      let b = ''; res.on('data', (c) => { if (b.length < 400) b += c; });
      res.on('end', () => resolve({ status: res.statusCode, body: b.replace(/\n/g, ' ').slice(0, 220) }));
    });
    r.on('error', (e) => resolve({ status: 'ERR', body: e.message }));
    r.end();
  });
}

(async () => {
  const H = { Origin: 'https://' + HOST, 'x-wb-webapp-access-key': PK };
  const cases = [
    ['models correct-header', '/.cloud/llm/models', H],
    ['models + sharecode', '/.cloud/llm/models?sharecode=4U6747RZCZ', H],
    ['css no sharecode', '/css/app.css', {}],
    ['css with sharecode', '/css/app.css?sharecode=4U6747RZCZ', {}],
  ];
  const out = [];
  for (const [name, path, headers] of cases) out.push({ case: name, ...(await req(path, headers)) });
  console.log(JSON.stringify(out, null, 2));
})();
