'use strict';
/* 直接对 cloud llm 数据面发一次真实 chat 调用，收集 SSE 文本。 */
const https = require('https');
const HOST = 'nova-covalent-chat.app.workbuddy.host';
const PK = 'wbpk_5MGwG5L2IUDThU8eMEe41n_gOvIzzb6ruX9piePsjurQuDZVKxCJ7v1';
const body = JSON.stringify({
  model: 'auto',
  messages: [
    { role: 'system', content: 'You are a helpful assistant. Reply with JSON only.' },
    { role: 'user', content: 'Return exactly: {"ok":true,"value":"pong"}' },
  ],
  stream: true,
  response_format: { type: 'json_object' },
});
const r = https.request({
  host: HOST, path: '/.cloud/llm/chat/completions', method: 'POST', rejectUnauthorized: false,
  headers: {
    Origin: 'https://' + HOST,
    'x-wb-webapp-access-key': PK,
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
    'Content-Length': Buffer.byteLength(body),
  },
}, (res) => {
  let raw = '';
  res.on('data', (c) => { raw += c; });
  res.on('end', () => {
    let text = '';
    raw.split('\n').forEach((line) => {
      if (line.indexOf('data:') !== 0) return;
      const d = line.slice(5).trim();
      if (d === '[DONE]' || !d) return;
      try {
        const j = JSON.parse(d);
        const delta = j.choices && j.choices[0] && j.choices[0].delta;
        if (delta && delta.content) text += delta.content;
      } catch (e) {}
    });
    console.log(JSON.stringify({ status: res.statusCode, text: text.slice(0, 300), rawHead: raw.slice(0, 120).replace(/\n/g, ' ') }, null, 2));
  });
});
r.on('error', (e) => console.log('ERR ' + e.message));
r.end(body);
