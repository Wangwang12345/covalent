'use strict';
/* 按输入意图生成真正可运行的前端实现，而不是只展示需求文本。 */

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function intent(idea) {
  const s = String(idea || '').toLowerCase();
  if (/hello[\s_-]*world|helloworld|不需要其他功能|极简单页/.test(s)) return 'hello';
  if (/(健身|打卡|运动|训练|跑步|瑜伽|体重|习惯)/.test(s)) return 'checkin';
  if (/(博客|blog|文章|写作|随笔|笔记)/.test(s)) return 'blog';
  if (/(咖啡|餐厅|餐饮|门店|预约|座位|订位)/.test(s)) return 'booking';
  if (/(电商|商城|商品|购物车|店铺|销售|下单)/.test(s)) return 'shop';
  if (/(知识库|客服|问答|检索|搜索|faq|ai)/.test(s)) return 'qa';
  return 'task';
}

const LABELS = {
  checkin: '打卡记录',
  blog: '文章管理',
  booking: '预约管理',
  shop: '商品与订单',
  qa: '知识条目',
  task: '任务清单',
};

const BASE_CSS = `
:root{--bg:#f7f8fb;--panel:#fff;--text:#172033;--muted:#6b7690;--line:#e3e8f0;--ac:#5b5bd6;--ok:#16a34a;--bad:#dc2626;--r:14px}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif;-webkit-font-smoothing:antialiased}
button,input,select,textarea{font:inherit}
button{cursor:pointer}
.shell{max-width:1040px;margin:0 auto;padding:34px 20px 70px}
.head{margin-bottom:22px}
.head .kicker{display:inline-block;font:600 10px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.16em;color:var(--ac);text-transform:uppercase;background:#eef0ff;padding:5px 10px;border-radius:999px}
.head h1{font-size:clamp(24px,4vw,38px);line-height:1.3;letter-spacing:-.025em;margin:14px 0 0}
.head p{color:var(--muted);font-size:13px;line-height:1.7;margin:9px 0 0}
.panel{background:var(--panel);border:1px solid var(--line);border-radius:var(--r);padding:18px;margin-bottom:16px;box-shadow:0 8px 28px rgba(15,23,42,.04)}
.panel h2{font-size:14px;margin:0 0 14px}
.form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.form label{display:flex;flex-direction:column;gap:6px;font-size:11px;color:var(--muted)}
.form input,.form select,.form textarea,.search-input{width:100%;border:1px solid var(--line);border-radius:9px;padding:9px 11px;background:#fff;color:var(--text);outline:none;font-size:13px}
.form input:focus,.form select:focus,.form textarea:focus,.search-input:focus{border-color:var(--ac)}
.form .full{grid-column:1/-1}
.btn{border:0;border-radius:9px;background:var(--ac);color:#fff;padding:10px 14px;font-size:12.5px;font-weight:600}
.btn:hover{background:#4b4bc0}
.btn.ghost{background:#f1f3f9;color:var(--text)}
.btn.ghost:hover{background:#e8ebf4}
.btn.small{padding:6px 10px;font-size:11px}
.btn.danger{background:#fee2e2;color:var(--bad)}
.row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.sp{flex:1}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:16px}
.stat{background:var(--panel);border:1px solid var(--line);border-radius:var(--r);padding:15px}
.stat b{display:block;font-size:25px;letter-spacing:-.03em}
.stat span{font-size:11px;color:var(--muted)}
.list{display:flex;flex-direction:column;gap:9px}
.item{border:1px solid var(--line);border-radius:11px;padding:13px 14px;display:flex;gap:12px;align-items:flex-start;background:#fff}
.item .grow{flex:1;min-width:0}
.item h3{font-size:13.5px;margin:0 0 4px}
.item p{font-size:11.5px;color:var(--muted);line-height:1.6;margin:0;white-space:pre-wrap;word-break:break-word}
.item .meta{font:10px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--muted)}
.empty{padding:26px 14px;text-align:center;color:var(--muted);font-size:12.5px;border:1px dashed var(--line);border-radius:11px}
.week{display:grid;grid-template-columns:repeat(7,1fr);gap:7px}
.day{border:1px solid var(--line);border-radius:10px;background:#fff;padding:9px 6px;text-align:center;font-size:10px;color:var(--muted)}
.day b{display:block;font-size:12px;color:var(--text);margin-top:5px}
.day.on{background:#eef0ff;border-color:#c9c9f7;color:var(--ac)}
.filters{display:flex;gap:7px;flex-wrap:wrap;margin-bottom:12px}
.chip{border:1px solid var(--line);background:#fff;border-radius:999px;padding:5px 10px;font-size:11px;color:var(--muted)}
.chip.on{border-color:var(--ac);background:var(--ac);color:#fff}
.progress{height:7px;background:#edf0f6;border-radius:999px;overflow:hidden;margin-top:10px}
.progress i{display:block;height:100%;background:var(--ac);width:0;transition:width .2s}
.done h3{text-decoration:line-through;color:var(--muted)}
.total{margin-top:12px;font-size:12px;color:var(--muted)}
.total b{color:var(--text);font-size:16px}
@media(max-width:640px){.form{grid-template-columns:1fr}.stats{grid-template-columns:1fr 1fr}.week{grid-template-columns:repeat(4,1fr)}}
`;

function shell(title, raw, body) {
  return `<main class="shell">
  <header class="head"><span class="kicker">本次输入</span><h1>${esc(raw)}</h1><p>下面的功能代码由这次输入生成，可直接在浏览器中使用，数据保存在本地。</p></header>
  ${body}
</main>`;
}

function checkin(spec) {
  const body = shell(spec.title, spec.raw, `
  <section class="panel">
    <h2>新增打卡</h2>
    <form class="form" id="f">
      <label>日期<input type="date" id="date" required></label>
      <label>类型<select id="type"><option>跑步</option><option>力量训练</option><option>瑜伽</option><option>骑行</option><option>步行</option><option>其他</option></select></label>
      <label>时长（分钟）<input type="number" id="min" min="1" max="1440" required></label>
      <label>备注<input id="note" placeholder="今天完成了什么"></label>
      <div class="full row"><button class="btn" type="submit">保存打卡</button><span class="sp"></span><button class="btn ghost" type="button" id="clear">清空全部</button></div>
    </form>
  </section>
  <section class="stats">
    <div class="stat"><b id="total">0</b><span>累计打卡</span></div>
    <div class="stat"><b id="streak">0</b><span>连续天数</span></div>
    <div class="stat"><b id="minutes">0</b><span>本周分钟</span></div>
  </section>
  <section class="panel"><h2>最近 7 天</h2><div class="week" id="week"></div></section>
  <section class="panel"><h2>打卡记录</h2><div class="list" id="list"></div></section>`);
  const js = `
(function(){
  var KEY='nova-checkin-v1';
  var recs=[];
  try{recs=JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){recs=[]}
  function $(s){return document.querySelector(s)}
  function iso(d){return new Date(d).toISOString().slice(0,10)}
  function save(){localStorage.setItem(KEY,JSON.stringify(recs));render()}
  function days(){var set={};recs.forEach(function(r){set[r.date]=1});return set}
  function render(){
    var set=days();
    recs.sort(function(a,b){return b.date.localeCompare(a.date)||b.createdAt-a.createdAt});
    $('#total').textContent=recs.length;
    var t=new Date();var streak=0;
    for(;;){var d=iso(t);if(set[d]){streak++;t.setDate(t.getDate()-1)}else{break}}
    $('#streak').textContent=streak;
    var m=new Date();m.setDate(m.getDate()-6);var from=iso(m);
    $('#minutes').textContent=recs.filter(function(r){return r.date>=from}).reduce(function(a,r){return a+(+r.minutes||0)},0);
    var wk='';var base=new Date();
    for(var i=6;i>=0;i--){var d=new Date(base);d.setDate(d.getDate()-i);var s=iso(d);wk+='<div class="day'+(set[s]?' on':'')+'"><span>'+s.slice(5)+'</span><b>'+(set[s]?'✓':'·')+'</b></div>'}
    $('#week').innerHTML=wk;
    $('#list').innerHTML=recs.length?recs.map(function(r){return '<div class="item"><div class="grow"><h3>'+esc(r.type)+' · '+r.minutes+' 分钟</h3><p>'+esc(r.note||'')+'</p><div class="meta">'+r.date+'</div></div><button class="btn danger small" data-id="'+r.id+'">删除</button></div>'}).join(''):'<div class="empty">还没有打卡记录。完成一次训练后点「保存打卡」。</div>';
  }
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  $('#f').addEventListener('submit',function(e){e.preventDefault();recs.push({id:String(Date.now()),date:$('#date').value,type:$('#type').value,minutes:+$('#min').value,note:$('#note').value,createdAt:Date.now()});$('#note').value='';save()});
  $('#list').addEventListener('click',function(e){var b=e.target.closest('[data-id]');if(!b)return;recs=recs.filter(function(r){return r.id!==b.getAttribute('data-id')});save()});
  $('#clear').addEventListener('click',function(){if(!confirm('清空全部打卡记录？'))return;recs=[];save()});
  $('#date').value=new Date().toISOString().slice(0,10);
  render();
})();
`;
  return { body, css: '', js };
}

function blog(spec) {
  const body = shell(spec.title, spec.raw, `
  <section class="panel">
    <h2>写一篇文章</h2>
    <form class="form" id="f">
      <label class="full">标题<input id="title" required placeholder="文章标题"></label>
      <label>分类<input id="cat" placeholder="未分类"></label>
      <label>日期<input type="date" id="date" required></label>
      <label class="full">摘要<textarea id="body" rows="3" placeholder="文章内容"></textarea></label>
      <div class="full row"><button class="btn" type="submit">保存文章</button><span class="sp"></span><button class="btn ghost" type="button" id="clear">清空文章</button></div>
    </form>
  </section>
  <section class="panel"><h2>文章列表</h2><div class="filters" id="filters"></div><div class="list" id="list"></div></section>`);
  const js = `
(function(){
  var KEY='nova-blog-v1',posts=[];
  try{posts=JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){posts=[]}
  function $(s){return document.querySelector(s)}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  var filter='全部';
  function save(){localStorage.setItem(KEY,JSON.stringify(posts));render()}
  function render(){
    var cats=['全部'];posts.forEach(function(p){if(cats.indexOf(p.cat)<0)cats.push(p.cat)});
    $('#filters').innerHTML=cats.map(function(c){return '<button class="chip'+(c===filter?' on':'')+'" data-cat="'+esc(c)+'">'+esc(c)+'</button>'}).join('');
    var list=posts.filter(function(p){return filter==='全部'||p.cat===filter});
    $('#list').innerHTML=list.length?list.map(function(p){return '<div class="item"><div class="grow"><h3>'+esc(p.title)+'</h3><p>'+esc(p.body)+'</p><div class="meta">'+esc(p.cat)+' · '+p.date+'</div></div><button class="btn danger small" data-id="'+p.id+'">删除</button></div>'}).join(''):'<div class="empty">还没有文章。用上面的表单写第一篇。</div>';
  }
  $('#f').addEventListener('submit',function(e){e.preventDefault();posts.unshift({id:String(Date.now()),title:$('#title').value,cat:$('#cat').value||'未分类',date:$('#date').value,body:$('#body').value,createdAt:Date.now()});$('#title').value='';$('#body').value='';save()});
  $('#filters').addEventListener('click',function(e){var b=e.target.closest('[data-cat]');if(!b)return;filter=b.getAttribute('data-cat');render()});
  $('#list').addEventListener('click',function(e){var b=e.target.closest('[data-id]');if(!b)return;posts=posts.filter(function(p){return p.id!==b.getAttribute('data-id')});save()});
  $('#clear').addEventListener('click',function(){if(!confirm('清空全部文章？'))return;posts=[];filter='全部';save()});
  $('#date').value=new Date().toISOString().slice(0,10);
  render();
})();
`;
  return { body, css: '', js };
}

function booking(spec) {
  const body = shell(spec.title, spec.raw, `
  <section class="panel">
    <h2>门店信息</h2>
    <form class="form" id="addrForm">
      <label class="full">门店地址<input id="addr" placeholder="在这里填写真实地址"></label>
      <div class="full"><button class="btn" type="submit">保存地址</button></div>
    </form>
    <p class="meta" id="addrView" style="margin:12px 0 0"></p>
  </section>
  <section class="panel">
    <h2>在线预约</h2>
    <form class="form" id="f">
      <label>姓名<input id="name" required></label>
      <label>电话<input id="phone" required></label>
      <label>日期<input type="date" id="date" required></label>
      <label>时间<input type="time" id="time" required></label>
      <label>人数<input type="number" id="people" min="1" value="2" required></label>
      <label>备注<input id="note"></label>
      <div class="full row"><button class="btn" type="submit">提交预约</button><span class="sp"></span><button class="btn ghost" type="button" id="clear">清空预约</button></div>
    </form>
  </section>
  <section class="panel"><h2>预约记录</h2><div class="list" id="list"></div></section>`);
  const js = `
(function(){
  var KEY='nova-booking-v1',items=[];
  try{items=JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){items=[]}
  function $(s){return document.querySelector(s)}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function render(){$('#list').innerHTML=items.length?items.map(function(x){return '<div class="item"><div class="grow"><h3>'+esc(x.name)+' · '+x.people+' 人</h3><p>'+esc(x.note||'')+'</p><div class="meta">'+x.date+' '+x.time+' · '+esc(x.phone)+'</div></div><button class="btn danger small" data-id="'+x.id+'">取消</button></div>'}).join(''):'<div class="empty">还没有预约记录。</div>';var a=localStorage.getItem('nova-booking-addr');$('#addrView').textContent=a?'当前地址：'+a:'当前地址：未填写';}
  $('#addrForm').addEventListener('submit',function(e){e.preventDefault();localStorage.setItem('nova-booking-addr',$('#addr').value.trim());render()});
  $('#f').addEventListener('submit',function(e){e.preventDefault();items.unshift({id:String(Date.now()),name:$('#name').value,phone:$('#phone').value,date:$('#date').value,time:$('#time').value,people:+$('#people').value,note:$('#note').value});localStorage.setItem(KEY,JSON.stringify(items));$('#note').value='';render()});
  $('#list').addEventListener('click',function(e){var b=e.target.closest('[data-id]');if(!b)return;items=items.filter(function(x){return x.id!==b.getAttribute('data-id')});localStorage.setItem(KEY,JSON.stringify(items));render()});
  $('#clear').addEventListener('click',function(){if(!confirm('清空全部预约？'))return;items=[];localStorage.setItem(KEY,JSON.stringify(items));render()});
  $('#date').value=new Date().toISOString().slice(0,10);
  render();
})();
`;
  return { body, css: '', js };
}

function shop(spec) {
  const body = shell(spec.title, spec.raw, `
  <section class="panel">
    <h2>添加商品</h2>
    <form class="form" id="f">
      <label class="full">商品名称<input id="name" required></label>
      <label>价格（元）<input type="number" id="price" min="0" step="0.01" required></label>
      <label>库存<input type="number" id="stock" min="0" value="1" required></label>
      <div class="full row"><button class="btn" type="submit">添加商品</button><span class="sp"></span><button class="btn ghost" type="button" id="clear">清空商品</button></div>
    </form>
  </section>
  <section class="panel"><h2>商品列表</h2><div class="list" id="list"></div></section>
  <section class="panel"><h2>购物车</h2><div class="list" id="cart"></div><div class="total">合计 <b id="total">¥0.00</b></div></section>`);
  const js = `
(function(){
  var KEY='nova-shop-v1',items=[],cart={};
  try{items=JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){items=[]}
  function $(s){return document.querySelector(s)}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function persist(){localStorage.setItem(KEY,JSON.stringify(items))}
  function render(){
    $('#list').innerHTML=items.length?items.map(function(x){return '<div class="item"><div class="grow"><h3>'+esc(x.name)+'</h3><p>¥'+Number(x.price).toFixed(2)+' · 库存 '+x.stock+'</p></div><button class="btn small" data-add="'+x.id+'">加入购物车</button><button class="btn danger small" data-del="'+x.id+'">删除</button></div>'}).join(''):'<div class="empty">还没有商品。先添加一个商品。</div>';
    var lines=[],total=0;
    Object.keys(cart).forEach(function(id){var x=items.find(function(y){return y.id===id});if(!x)return;var n=cart[id];total+=n*x.price;lines.push('<div class="item"><div class="grow"><h3>'+esc(x.name)+' × '+n+'</h3><p>¥'+(n*x.price).toFixed(2)+'</p></div><button class="btn danger small" data-rm="'+id+'">移除</button></div>')});
    $('#cart').innerHTML=lines.length?lines.join(''):'<div class="empty">购物车是空的。</div>';
    $('#total').textContent='¥'+total.toFixed(2);
  }
  $('#f').addEventListener('submit',function(e){e.preventDefault();items.push({id:String(Date.now()),name:$('#name').value,price:+$('#price').value,stock:+$('#stock').value});$('#name').value='';persist();render()});
  $('#list').addEventListener('click',function(e){var b=e.target.closest('[data-add],[data-del]');if(!b)return;if(b.hasAttribute('data-add')){var id=b.getAttribute('data-add');cart[id]=(cart[id]||0)+1}else{var did=b.getAttribute('data-del');items=items.filter(function(x){return x.id!==did});delete cart[did];persist()}render()});
  $('#cart').addEventListener('click',function(e){var b=e.target.closest('[data-rm]');if(!b)return;delete cart[b.getAttribute('data-rm')];render()});
  $('#clear').addEventListener('click',function(){if(!confirm('清空全部商品？'))return;items=[];cart={};persist();render()});
  render();
})();
`;
  return { body, css: '', js };
}

function qa(spec) {
  const body = shell(spec.title, spec.raw, `
  <section class="panel">
    <h2>新增知识条目</h2>
    <form class="form" id="f">
      <label class="full">问题<input id="q" required></label>
      <label class="full">答案<textarea id="a" rows="3" required></textarea></label>
      <label class="full">标签<input id="tag" placeholder="用逗号分隔"></label>
      <div class="full row"><button class="btn" type="submit">保存条目</button><span class="sp"></span><button class="btn ghost" type="button" id="clear">清空条目</button></div>
    </form>
  </section>
  <section class="panel"><h2>知识库</h2><input class="search-input" id="search" placeholder="输入关键词检索"><div class="list" id="list" style="margin-top:12px"></div></section>`);
  const js = `
(function(){
  var KEY='nova-qa-v1',items=[];
  try{items=JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){items=[]}
  function $(s){return document.querySelector(s)}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function render(){var q=$('#search').value.trim().toLowerCase();var list=items.filter(function(x){return !q||(x.q+x.a+x.tag).toLowerCase().indexOf(q)>=0});$('#list').innerHTML=list.length?list.map(function(x){return '<div class="item"><div class="grow"><h3>'+esc(x.q)+'</h3><p>'+esc(x.a)+'</p><div class="meta">'+esc(x.tag||'')+'</div></div><button class="btn danger small" data-id="'+x.id+'">删除</button></div>'}).join(''):'<div class="empty">'+(q?'没有匹配的知识条目':'还没有知识条目。')+'</div>'}
  $('#f').addEventListener('submit',function(e){e.preventDefault();items.unshift({id:String(Date.now()),q:$('#q').value,a:$('#a').value,tag:$('#tag').value});localStorage.setItem(KEY,JSON.stringify(items));$('#q').value='';$('#a').value='';render()});
  $('#search').addEventListener('input',render);
  $('#list').addEventListener('click',function(e){var b=e.target.closest('[data-id]');if(!b)return;items=items.filter(function(x){return x.id!==b.getAttribute('data-id')});localStorage.setItem(KEY,JSON.stringify(items));render()});
  $('#clear').addEventListener('click',function(){if(!confirm('清空全部条目？'))return;items=[];localStorage.setItem(KEY,JSON.stringify(items));render()});
  render();
})();
`;
  return { body, css: '', js };
}

function task(spec) {
  const body = shell(spec.title, spec.raw, `
  <section class="panel">
    <h2>添加任务</h2>
    <form class="form" id="f">
      <label class="full">任务内容<input id="text" required placeholder="输入一条要做的事"></label>
      <div class="full row"><button class="btn" type="submit">添加任务</button><span class="sp"></span><button class="btn ghost" type="button" id="clear">清空全部</button></div>
    </form>
    <div class="progress"><i id="bar"></i></div>
  </section>
  <section class="panel"><h2>任务清单</h2><div class="list" id="list"></div></section>`);
  const js = `
(function(){
  var KEY='nova-task-v1',items=[];
  try{items=JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){items=[]}
  function $(s){return document.querySelector(s)}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function save(){localStorage.setItem(KEY,JSON.stringify(items));render()}
  function render(){
    $('#list').innerHTML=items.length?items.map(function(x){return '<div class="item'+(x.done?' done':'')+'"><input type="checkbox" data-toggle="'+x.id+'"'+(x.done?' checked':'')+'><div class="grow"><h3>'+esc(x.text)+'</h3></div><button class="btn danger small" data-del="'+x.id+'">删除</button></div>'}).join(''):'<div class="empty">还没有任务。</div>';
    var d=items.filter(function(x){return x.done}).length;$('#bar').style.width=(items.length?d/items.length*100:0)+'%';
  }
  $('#f').addEventListener('submit',function(e){e.preventDefault();items.push({id:String(Date.now()),text:$('#text').value,done:false});$('#text').value='';save()});
  $('#list').addEventListener('change',function(e){var b=e.target.closest('[data-toggle]');if(!b)return;var id=b.getAttribute('data-toggle');items.forEach(function(x){if(x.id===id)x.done=b.checked});save()});
  $('#list').addEventListener('click',function(e){var b=e.target.closest('[data-del]');if(!b)return;items=items.filter(function(x){return x.id!==b.getAttribute('data-del')});save()});
  $('#clear').addEventListener('click',function(){if(!confirm('清空全部任务？'))return;items=[];save()});
  render();
})();
`;
  return { body, css: '', js };
}

function minimal(spec) {
  const body = `<main class="sheet"><article class="paper"><header><span>HELLO WORLD</span><span>NO. 001</span></header><section class="stage"><h1>Hello, world<em>.</em></h1></section><footer><p>A single page, and nothing else on it.</p><div><span>EDITION 01 / FIRST PRINT</span><span>FORMAT: SINGLE SHEET</span></div></footer></article></main>`;
  const css = `
.sheet{min-height:100vh;padding:clamp(16px,3vw,34px);display:flex}
.paper{width:min(1180px,100%);margin:auto;background:#faf8f2;border:1px solid rgba(42,35,25,.16);box-shadow:0 20px 60px -40px rgba(42,35,25,.5);display:flex;flex-direction:column;min-height:min(760px,calc(100vh - 68px))}
.paper header,.paper footer{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px clamp(22px,4vw,48px);font:500 10px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.16em;color:#8b8375;text-transform:uppercase}
.paper header{border-bottom:1px solid rgba(42,35,25,.13)}.paper footer{border-top:1px solid rgba(42,35,25,.13);display:block}
.paper footer p{margin:0 0 26px;font:400 12px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#5d574d}
.paper footer div{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}
.stage{flex:1;display:flex;align-items:center;padding:0 clamp(22px,4vw,48px)}
.stage h1{margin:0;font-family:Georgia,'Times New Roman','Songti SC',serif;font-size:clamp(54px,10vw,126px);font-weight:400;letter-spacing:-.045em;line-height:1}
.stage em{font-style:normal;color:#d64632}
@media(max-width:640px){.paper header,.paper footer{padding:14px 18px}.stage{padding:0 18px}.stage h1{font-size:clamp(46px,14vw,78px)}}
`;
  return { body, css, js: '/* 极简单页不加载交互脚本。 */\n' };
}

function render(spec) {
  const FORCED = { hello: 1, checkin: 1, blog: 1, booking: 1, shop: 1, qa: 1, task: 1 };
  const kind = (spec.kind && FORCED[spec.kind]) ? spec.kind : intent(spec.raw);
  const impl = kind === 'hello' ? minimal(spec)
    : kind === 'checkin' ? checkin(spec)
      : kind === 'blog' ? blog(spec)
        : kind === 'booking' ? booking(spec)
          : kind === 'shop' ? shop(spec)
            : kind === 'qa' ? qa(spec)
              : task(spec);
  return { kind, label: LABELS[kind] || '交互页面', css: BASE_CSS + impl.css, js: impl.js, body: impl.body };
}

module.exports = { render, intent, LABELS };
