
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

/* source: 帮我做一个健身打卡应用，记录每次跑步的力量训练时长 */
