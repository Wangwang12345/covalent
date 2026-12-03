'use strict';
/* Seeds finished, published projects (real directories on disk) for the demo. */
const path = require('path');
const fs = require('fs');
const store = require('../lib/store');
const content = require('../lib/content');
const pipeline = require('../lib/pipeline');

const SEEDS = [
  { idea: '给一家独立咖啡店做个官网，能在线预约座位、卖挂耳咖啡，还要有门店地址和常见问题', style: 'paper', views: 47 },
  { idea: '做一个面向自由设计师的作品集网站，展示案例、接洽流程和报价档位', style: 'dark', views: 128 },
  { idea: '宠物用品电商站，卖猫粮狗粮和玩具，要有会员和七天无理由退换', style: 'light', views: 63 },
  { idea: '一个帮中小团队做客服自动化的 AI SaaS 落地页，强调私有化和数据安全', style: 'bold', views: 211 },
  { idea: '帮我做一个在线的瑜伽课程平台，有老师直播、学员打卡和作业批改', style: 'light', views: 89 },
  { idea: '一个周末露营的民宿预订站，能看实拍照片、查空房和雨天备选', style: 'paper', views: 156 },
];

const db = store.get();
db.projects = [];
db.workspaces = {};
db.counters = { builds: SEEDS.length, sites: 0, tweaks: 0 };

// start from a clean workspace root
const WS = path.join(store.DATA_DIR, 'workspaces');
try { fs.rmSync(WS, { recursive: true, force: true }); } catch (e) { /* ignore */ }
fs.mkdirSync(WS, { recursive: true });

SEEDS.forEach((s, n) => {
  const site = content.build(s.idea, { style: s.style });
  site.accent = content.accentFor(site.seed);
  const id = 'pj_seed' + (n + 1) + Math.random().toString(36).slice(2, 6);
  const dir = path.join(WS, id);
  fs.mkdirSync(dir, { recursive: true });

  const project = {
    id,
    slug: site.slug,
    idea: s.idea,
    site,
    run: pipeline.createRun(site),
    term: [],
    notes: [],
    history: [],
    published: Date.now() - 3600e3 * (24 - n * 3),
    views: s.views,
    createdAt: Date.now() - 3600e3 * (24 - n * 3),
    ws: null,
  };
  pipeline.term(project, 'note', '会话开始 · ' + site.brand + ' / ' + site.domainLabel);
  // fast-forward the run: every command really executes against the directory
  pipeline.advance(project, dir, Date.now() + 3600e3);
  project.run.startedAt = project.createdAt;
  db.projects.push(project);
  db.counters.sites++;
});

store.save();
console.log('seeded', db.projects.length, 'projects at', WS);
