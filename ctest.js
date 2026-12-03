// quick contract test for the content engine
const content = require('D:/softs/WorkBuddydata/2026-12-03-22-07-33/covalent/lib/content.js');

const ideas = [
  '给一家独立咖啡店做个官网，能在线预约座位、卖挂耳咖啡，还要有门店地址和常见问题',
  '做一个面向自由设计师的作品集网站，展示案例、接洽流程和报价档位',
  '宠物用品电商站，卖猫粮狗粮和玩具，要有会员和七天无理由退换',
  '一个帮中小团队做客服自动化的 AI SaaS 落地页，强调私有化和数据安全',
  '帮我做一个在线的瑜伽课程平台，有老师直播、学员打卡和作业批改',
  '一个周末露营的民宿预订站，能看实拍照片、查空房和雨天备选',
];

const out = [];
for (const idea of ideas) {
  const s = content.build(idea, {});
  out.push('---');
  out.push('idea: ' + idea);
  out.push('domain: ' + s.domain + ' / ' + s.domainLabel + ' | brand: ' + s.brand);
  out.push('k1=' + s.topic + ' k2? | kw=' + s.keywords.join(','));
  out.push('headline: ' + s.headline);
  out.push('sub: ' + s.sub);
  out.push('feature0: ' + s.features[0].t + ' — ' + s.features[0].d);
}
require('fs').writeFileSync('D:/softs/WorkBuddydata/2026-12-03-22-07-33/ct.txt', out.join('\n'), 'utf8');
console.log('done');
