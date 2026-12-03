(function(){
  var m=document.querySelector('.menubtn'),n=document.querySelector('.navlinks');
  if(m)m.addEventListener('click',function(){n.classList.toggle('open')});
  var els=document.querySelectorAll('.fcard,.plan,.quote,.step');
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){
      es.forEach(function(e){ if(e.isIntersecting){ e.target.style.opacity=1; e.target.style.transform='none'; io.unobserve(e.target);} });
    },{threshold:.12});
    els.forEach(function(el,i){ el.style.opacity=0; el.style.transform='translateY(14px)'; el.style.transition='opacity .5s ease '+(i%3*60)+'ms,transform .5s ease '+(i%3*60)+'ms'; io.observe(el); });
  }
})();
