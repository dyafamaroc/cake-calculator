/* Cake price calculator — static, offline, no tracking. */
(function(){
'use strict';

var KEY='cakecalc.v1';
var $=function(s,r){return (r||document).querySelector(s);};
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));};
var TRASH='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 7h16M9 7V5h6v2m-8 0 1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';

var DEFAULTS={
  lang:'ar', currency:'MAD',
  rates:{EUR:11.03, USD:10.31},
  items:[], packaging:'5', delivery:'0', hours:'3', rate:'20', margin:'30', slices:'10',
  quote:{bakery:'', cake:'', customer:'', note:''},
  open:{ing:true, extra:true, labour:true, price:true, set:false}
};
var state=load();

/* ---------- helpers ---------- */
function load(){
  var s=JSON.parse(JSON.stringify(DEFAULTS));
  try{
    var raw=localStorage.getItem(KEY);
    if(raw){
      var saved=JSON.parse(raw);
      Object.keys(saved).forEach(function(k){
        if(k==='quote'||k==='rates'||k==='open'){ s[k]=Object.assign({},s[k],saved[k]||{}); }
        else if(k==='items'&&Array.isArray(saved.items)){ s.items=saved.items; }
        else if(k in s){ s[k]=saved[k]; }
      });
    }
  }catch(e){}
  return s;
}
var saveTimer=null;
function save(){ clearTimeout(saveTimer); saveTimer=setTimeout(function(){ try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){} },150); }

function t(k){ var e=I18N[k]; if(!e) return k; return e[state.lang==='ar'?0:1]; }
function L(pair){ return pair[state.lang==='ar'?0:1]; }
function rate(){ return state.currency==='MAD'?1:state.rates[state.currency]; }
function toDisp(mad){ return mad/rate(); }
function fromDisp(v){ return v*rate(); }
function parseNum(v){
  if(typeof v==='number') return isFinite(v)?v:0;
  var s=String(v||'').replace(/[٠-٩]/g,function(d){return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d));})
                     .replace(/[٫،]/g,'.').replace(/[^\d.\-]/g,'');
  var n=parseFloat(s);
  return isFinite(n)?n:0;
}
function nf(n){ return new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(isFinite(n)?n:0); }
function money(mad){ return dcur(toDisp(mad)); }
function fmtInput(n){
  if(!isFinite(n)) n=0;
  var s=(Math.round(n*100)/100).toString();
  return s;
}
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
function name(it){ return state.lang==='ar'?it.nameAr:(it.nameEn||it.nameAr); }
function today(){
  var d=new Date();
  try{
    return new Intl.DateTimeFormat(state.lang==='ar'?'ar-MA':'en-GB',{day:'numeric',month:'long',year:'numeric'}).format(d);
  }catch(e){ return d.toISOString().slice(0,10); }
}

/* ---------- maths ---------- */
function baseQty(it){
  var q=parseNum(it.qty);
  if(it.unit==='g'||it.unit==='ml') return q/1000;
  return q;
}
function itemCost(it){ return baseQty(it)*parseNum(it.price); }
function calc(){
  var ing=state.items.reduce(function(s,it){return s+itemCost(it);},0);
  var pack=parseNum(state.packaging), del=parseNum(state.delivery);
  var hours=parseNum(state.hours), hr=parseNum(state.rate);
  var labour=hours*hr;
  var real=ing+pack+del+labour;
  var margin=Math.min(Math.max(parseNum(state.margin),0),95);
  var exactDisp=toDisp(real)/(1-margin/100);
  var step=ROUND_STEP[state.currency];
  var sugDisp=real>0?Math.ceil(exactDisp/step-1e-9)*step:0;
  var slices=Math.max(1,Math.round(parseNum(state.slices))||1);
  return {
    ing:ing, pack:pack, del:del, labour:labour, hours:hours, hr:hr,
    real:real, margin:margin, exactDisp:exactDisp, sugDisp:sugDisp,
    profitDisp:sugDisp-toDisp(real),
    slices:slices,
    perSliceDisp:sugDisp/slices,
    costPerSliceDisp:toDisp(real)/slices
  };
}
function dcur(v){
  return new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}).format(isFinite(v)?v:0)+' '+L(CUR_LABEL[state.currency]);
}
function dcurBig(v){
  return new Intl.NumberFormat('en-US',{minimumFractionDigits:0,maximumFractionDigits:2}).format(isFinite(v)?v:0)+' '+L(CUR_LABEL[state.currency]);
}

/* ---------- i18n ---------- */
function applyI18n(){
  var html=document.documentElement;
  html.lang=state.lang; html.dir=state.lang==='ar'?'rtl':'ltr';
  Object.keys(I18N).forEach(function(k){
    var el=document.getElementById(k);
    if(el) el.textContent=t(k);
  });
  $('#langBtn').textContent=state.lang==='ar'?'EN':'AR';
  $('#curBtn').textContent=state.currency;
  $('#hoursUnit').textContent=t('tHourWord');
  $('#slicesUnit').textContent=t('tSlicesWord');
  $('#search').placeholder=state.lang==='ar'?'قلبي على مكوّن...':'Search an ingredient...';
  $('#qBack').textContent=state.lang==='ar'?'\u2192':'\u2190';
  $('#qNoteIn').placeholder=state.lang==='ar'?'الدفع عند الوصول · التوصيل داخل المدينة':'Cash on delivery · Delivery in town';
  $('#qBakery').placeholder=state.lang==='ar'?'مثال: حلويات أمينة':'e.g. Amine Pastry';
  $('#qCakeName').placeholder=state.lang==='ar'?'كيكة شوكولا':'Chocolate cake';
  $('#cPriceUnit').textContent=L(CUR_LABEL[state.currency])+'/'+(state.lang==='ar'?'كغ':'kg');
  document.title=t('docTitle');
}

/* ---------- render ---------- */
function renderItems(){
  var list=$('#ingList');
  list.innerHTML=state.items.map(function(it){
    var opts=KIND_UNITS[it.kind].map(function(u){
      return '<option value="'+u+'"'+(it.unit===u?' selected':'')+'>'+L(UNIT_LABEL[u])+'</option>';
    }).join('');
    var priceLabel=it.kind==='weight'?t('tPerKg'):it.kind==='volume'?t('tPerL'):t('tPerPiece');
    return '<li class="ing-row" data-id="'+it.id+'">'
      +'<div class="ing-top"><span class="ing-name">'+esc(name(it))+'</span>'
      +'<span class="ing-cost" data-cost>'+money(itemCost(it))+'</span>'
      +'<button class="del" type="button" data-del="'+it.id+'" aria-label="'+esc(t('tDel'))+'">'+TRASH+'</button></div>'
      +'<div class="ing-grid">'
      +'<div class="cell"><label>'+t('tQty')+'</label><input data-f="qty" type="text" inputmode="decimal" autocomplete="off" value="'+fmtInput(parseNum(it.qty))+'"></div>'
      +'<div class="cell"><label>'+t('tUnit')+'</label><select data-f="unit">'+opts+'</select></div>'
      +'<div class="cell"><label>'+priceLabel+'</label><input data-f="price" type="text" inputmode="decimal" autocomplete="off" value="'+fmtInput(toDisp(parseNum(it.price)))+'"></div>'
      +'</div></li>';
  }).join('');
  $('#ingEmpty').hidden=state.items.length>0;
}
function renderTotals(){
  var c=calc();
  $('#ingTotal').textContent=money(c.ing);
  $('#ingTotalTop').textContent=money(c.ing);
  $('#extraTop').textContent=money(c.pack+c.del);
  $('#labourTop').textContent=money(c.labour);
  $('#marginTop').textContent=nf(c.margin)+'%';
  $('#tRateTag').hidden=parseNum(state.rate)!==20;
  $('#tMarginTag').hidden=parseNum(state.margin)!==30;
  $('#realCost').textContent=money(c.real);
  $('#lineIng').textContent=money(c.ing);
  $('#linePack').textContent=money(c.pack);
  $('#lineDel').textContent=money(c.del);
  $('#lineLab').textContent=money(c.labour);
  $('#profit').textContent=dcur(c.profitDisp);
  $('#slicePrice').textContent=dcur(c.perSliceDisp);
  $('#sliceCost').textContent=dcur(c.costPerSliceDisp);
  $('#suggested').textContent=c.real>0?dcurBig(c.sugDisp):dcurBig(0);
  $('#suggestedSub').textContent=c.real>0
    ? (state.lang==='ar'
        ? 'الحساب بالضبط '+dcur(c.exactDisp)+' · مقرّب للفوق لـ '+nf(ROUND_STEP[state.currency])+' '+L(CUR_LABEL[state.currency])
        : 'Exact '+dcur(c.exactDisp)+' · rounded up to '+nf(ROUND_STEP[state.currency])+' '+L(CUR_LABEL[state.currency]))
    : t('tNoPrice');
  $('#bbCost').textContent=money(c.real);
  $('#bbPrice').textContent=c.real>0?dcurBig(c.sugDisp):dcurBig(0);
  var step=ROUND_STEP[state.currency], cul=L(CUR_LABEL[state.currency]);
  $('#tFormula').textContent=state.lang==='ar'
    ? 'الثمن = التكلفة مقسومة على (1 ناقص نسبة الربح)، عاد كيتقرّب للفوق لأقرب '+nf(step)+' '+cul+'.'
    : 'Price = cost divided by (1 minus the margin), then rounded up to the nearest '+nf(step)+' '+cul+'.';
  var warn=[];
  if(c.real<=0) warn.push(t('tNoPrice'));
  else{
    if(c.margin>60) warn.push(t('tWarnMargin'));
    if(c.hours<=0) warn.push(t('tWarnNoLabour'));
  }
  $('#warn').textContent=warn.join(' ');
  $('#warn').hidden=warn.length===0;
  $$('.card-body .cur').forEach(function(el){
    if(el.classList.contains('pre')||el.hasAttribute('data-keep')) return;
    if(el.id==='hoursUnit'||el.id==='slicesUnit') return;
    if(el.id==='cPriceUnit') return;
    el.textContent=L(CUR_LABEL[state.currency]);
  });
  save();
}
function renderAll(){ applyI18n(); renderItems(); renderTotals(); }

/* ---------- ingredient actions ---------- */
function uid(){ return 'i'+Math.random().toString(36).slice(2,9); }
function addSeed(seedId){
  var s=SEED.filter(function(x){return x.id===seedId;})[0];
  if(!s) return;
  if(state.items.some(function(it){return it.seed===seedId;})) return;
  state.items.push({
    id:uid(), seed:s.id, nameAr:s.ar, nameEn:s.en, kind:s.kind,
    qty: s.kind==='count'?1:(s.kind==='weight'?250:200),
    unit: s.kind==='weight'?'g':s.kind==='volume'?'ml':'piece',
    price: s.price
  });
  renderItems(); renderTotals(); save();
}
function convertQty(q,from,to){
  var g={g:1,kg:1000,ml:1,L:1000,piece:1};
  return q*(g[from]||1)/(g[to]||1);
}
$('#ingList').addEventListener('input',function(e){
  var f=e.target.getAttribute('data-f'); if(!f) return;
  var li=e.target.closest('.ing-row'); if(!li) return;
  var it=state.items.filter(function(x){return x.id===li.getAttribute('data-id');})[0]; if(!it) return;
  if(f==='qty') it.qty=Math.max(0,parseNum(e.target.value));
  if(f==='price') it.price=Math.max(0,fromDisp(parseNum(e.target.value)));
  var costEl=$('[data-cost]',li); if(costEl) costEl.textContent=money(itemCost(it));
  renderTotals();
});
$('#ingList').addEventListener('change',function(e){
  if(e.target.getAttribute('data-f')!=='unit') return;
  var li=e.target.closest('.ing-row');
  var it=state.items.filter(function(x){return x.id===li.getAttribute('data-id');})[0]; if(!it) return;
  var to=e.target.value, q=parseNum(it.qty);
  it.qty=Math.round(convertQty(q,it.unit,to)*1000)/1000;
  it.unit=to;
  var qEl=$('[data-f="qty"]',li); if(qEl) qEl.value=fmtInput(it.qty);
  renderTotals();
});
$('#ingList').addEventListener('click',function(e){
  var b=e.target.closest('[data-del]'); if(!b) return;
  var id=b.getAttribute('data-del');
  state.items=state.items.filter(function(x){return x.id!==id;});
  renderItems(); renderTotals(); save();
});
$('#ingList').addEventListener('blur',function(e){
  var f=e.target.getAttribute && e.target.getAttribute('data-f');
  if(f==='qty'||f==='price'){ e.target.value=fmtInput(parseNum(e.target.value)); }
},true);

$('#btnSample').addEventListener('click',function(){
  SAMPLE.forEach(function(s){ addSeed(s.seed); });
  state.items.forEach(function(it){
    var m=SAMPLE.filter(function(s){return s.seed===it.seed;})[0];
    if(m){ it.qty=m.qty; it.unit=m.unit; }
  });
  renderItems(); renderTotals(); save();
});
$('#btnResetPrices').addEventListener('click',function(){
  state.items.forEach(function(it){
    var s=SEED.filter(function(x){return x.id===it.seed;})[0];
    if(s) it.price=s.price;
  });
  renderItems(); renderTotals(); save();
});

/* ---------- fields ---------- */
[['packaging','packaging'],['delivery','delivery'],['hours','hours'],['rate','rate'],['margin','margin'],['slices','slices']].forEach(function(p){
  var el=document.getElementById(p[0]);
  el.addEventListener('input',function(){ state[p[1]]=el.value; renderTotals(); });
  el.addEventListener('blur',function(){ el.value=fmtInput(parseNum(el.value)); });
});

/* ---------- card toggles ---------- */
$$('[data-toggle]').forEach(function(btn){
  var k=btn.getAttribute('data-toggle');
  var body=document.getElementById('body-'+k);
  var open=state.open[k]!==false;
  btn.setAttribute('aria-expanded',open?'true':'false');
  body.hidden=!open;
  btn.addEventListener('click',function(){
    var now=btn.getAttribute('aria-expanded')!=='true';
    btn.setAttribute('aria-expanded',now?'true':'false');
    body.hidden=!now;
    state.open[k]=now; save();
  });
});

/* ---------- currency + language ---------- */
$('#curBtn').addEventListener('click',function(){
  var order=['MAD','EUR','USD'];
  state.currency=order[(order.indexOf(state.currency)+1)%3];
  renderAll(); if(!$('#quoteScreen').hidden) renderQuote();
});
$('#langBtn').addEventListener('click',function(){
  state.lang=state.lang==='ar'?'en':'ar';
  renderAll(); renderPicker(); if(!$('#quoteScreen').hidden) renderQuote();
});
['rateEUR','rateUSD'].forEach(function(id){
  var el=document.getElementById(id);
  el.addEventListener('input',function(){
    var v=parseNum(el.value); if(v>0) state.rates[id==='rateEUR'?'EUR':'USD']=v;
    renderTotals();
  });
  el.addEventListener('blur',function(){ el.value=fmtInput(parseNum(el.value)); });
});

/* ---------- settings ---------- */
$('#btnClear').addEventListener('click',function(){
  if(!confirm(t('tClearConfirm'))) return;
  state=JSON.parse(JSON.stringify(DEFAULTS));
  try{localStorage.removeItem(KEY);}catch(e){}
  $('#packaging').value=state.packaging; $('#delivery').value=state.delivery;
  $('#hours').value=state.hours; $('#rate').value=state.rate;
  $('#margin').value=state.margin; $('#slices').value=state.slices;
  $('#rateEUR').value=fmtInput(state.rates.EUR); $('#rateUSD').value=fmtInput(state.rates.USD);
  renderAll(); save();
});

/* ---------- picker ---------- */
var pickCat='all';
function renderChips(){
  var cats=[['all',t('tCatAll')],['basics',t('tCatBasics')],['flavour',t('tCatFlavour')],['nuts',t('tCatNuts')],['other',t('tCatOther')]];
  $('#catChips').innerHTML=cats.map(function(c){
    return '<button class="chip'+(pickCat===c[0]?' on':'')+'" type="button" data-cat="'+c[0]+'">'+c[1]+'</button>';
  }).join('');
}
function renderPicker(){
  renderChips();
  var q=($('#search').value||'').trim().toLowerCase();
  var used={}; state.items.forEach(function(it){ if(it.seed) used[it.seed]=1; });
  var rows=SEED.filter(function(s){
    if(used[s.id]) return false;
    if(pickCat!=='all'&&s.cat!==pickCat) return false;
    if(!q) return true;
    return (s.ar+' '+s.en).toLowerCase().indexOf(q)>=0;
  });
  if(!rows.length){
    $('#pickList').innerHTML='<li class="pick-item" style="justify-content:center;color:#7C6A5E">'+esc(t('tNothingFound'))+'</li>';
    return;
  }
  $('#pickList').innerHTML=rows.map(function(s){
    var per=s.kind==='weight'?'/'+(state.lang==='ar'?'كغ':'kg'):s.kind==='volume'?'/'+(state.lang==='ar'?'ل':'L'):'/'+(state.lang==='ar'?'حبة':'pc');
    return '<li><button class="pick-item" type="button" data-seed="'+s.id+'">'
      +'<span class="pick-name">'+esc(state.lang==='ar'?s.ar:s.en)+'</span>'
      +'<span class="pick-meta">'+nf(toDisp(s.price))+' '+L(CUR_LABEL[state.currency])+per+'</span>'
      +'</button></li>';
  }).join('');
}
function openSheet(el,back){ el.hidden=false; back.hidden=false; document.body.style.overflow='hidden'; }
function closeSheet(el,back){ el.hidden=true; back.hidden=true; document.body.style.overflow=''; }
$('#btnAddIng').addEventListener('click',function(){ $('#search').value=''; pickCat='all'; renderPicker(); openSheet($('#sheet'),$('#sheetBack')); setTimeout(function(){$('#search').focus();},80); });
$('#sheetClose').addEventListener('click',function(){ closeSheet($('#sheet'),$('#sheetBack')); });
$('#sheetBack').addEventListener('click',function(){ closeSheet($('#sheet'),$('#sheetBack')); });
$('#search').addEventListener('input',renderPicker);
$('#catChips').addEventListener('click',function(e){
  var b=e.target.closest('[data-cat]'); if(!b) return;
  pickCat=b.getAttribute('data-cat'); renderPicker();
});
$('#pickList').addEventListener('click',function(e){
  var b=e.target.closest('[data-seed]'); if(!b) return;
  addSeed(b.getAttribute('data-seed'));
  closeSheet($('#sheet'),$('#sheetBack'));
});

/* ---------- custom ingredient ---------- */
$('#btnCustom').addEventListener('click',function(){ $('#cName').value=''; $('#cPrice').value=''; openSheet($('#customSheet'),$('#customBack')); setTimeout(function(){$('#cName').focus();},80); });
$('#customClose').addEventListener('click',function(){ closeSheet($('#customSheet'),$('#customBack')); });
$('#customBack').addEventListener('click',function(){ closeSheet($('#customSheet'),$('#customBack')); });
$('#cKind').addEventListener('change',function(){
  var k=$('#cKind').value;
  $('#cPriceUnit').textContent=L(CUR_LABEL[state.currency])+'/'+(k==='weight'?(state.lang==='ar'?'كغ':'kg'):k==='volume'?(state.lang==='ar'?'ل':'L'):(state.lang==='ar'?'حبة':'pc'));
});
$('#customSave').addEventListener('click',function(){
  var nm=($('#cName').value||'').trim();
  var kind=$('#cKind').value;
  var price=fromDisp(parseNum($('#cPrice').value));
  if(!nm){ $('#cName').focus(); return; }
  state.items.push({
    id:uid(), seed:null, nameAr:nm, nameEn:nm, kind:kind,
    qty: kind==='count'?1:(kind==='weight'?250:200),
    unit: kind==='weight'?'g':kind==='volume'?'ml':'piece',
    price: price
  });
  closeSheet($('#customSheet'),$('#customBack'));
  closeSheet($('#sheet'),$('#sheetBack'));
  renderItems(); renderTotals(); save();
});

/* ---------- quote ---------- */
function renderQuote(){
  var c=calc();
  var q=state.quote;
  var brandEl=$('#qBrand');
  brandEl.textContent=q.bakery||'';
  brandEl.hidden=!q.bakery;
  $('#qCake').textContent=q.cake||(state.lang==='ar'?'كيكة':'Cake');
  var forEl=$('#qFor');
  if(q.customer){ forEl.hidden=false; forEl.textContent=(state.lang==='ar'?'الطلب ديال ':'For: ')+q.customer; } else { forEl.hidden=true; }
  $('#qSlices').textContent=c.slices+' '+t('tSlicesWord');
  $('#qPerSlice').textContent=dcur(c.perSliceDisp)+' '+t('tPerSliceShort');
  $('#qTotal').textContent=dcurBig(c.sugDisp);
  var noteEl=$('#qNote');
  if(q.note){ noteEl.hidden=false; noteEl.textContent=q.note; } else { noteEl.hidden=true; }
  $('#qDate').textContent=today();
  $('#qThanks').textContent=t('tThanks');
}
function quoteText(){
  var c=calc(), q=state.quote, lines=[];
  if(q.bakery) lines.push(q.bakery);
  lines.push(q.cake||(state.lang==='ar'?'كيكة':'Cake'));
  if(q.customer) lines.push((state.lang==='ar'?'الطلب ديال ':'For: ')+q.customer);
  lines.push(c.slices+' '+t('tSlicesWord')+' · '+dcur(c.perSliceDisp)+' '+t('tPerSliceShort'));
  lines.push(t('tTotal')+': '+dcurBig(c.sugDisp));
  if(q.note) lines.push(q.note);
  lines.push(today());
  return lines.join('\n');
}
function openQuote(){
  $('#qBakery').value=state.quote.bakery||'';
  $('#qCakeName').value=state.quote.cake||'';
  $('#qCustomer').value=state.quote.customer||'';
  $('#qNoteIn').value=state.quote.note||'';
  renderQuote();
  $('#quoteScreen').hidden=false;
  document.body.style.overflow='hidden';
  $('#quoteScreen').querySelector('.qscroll').scrollTop=0;
}
function closeQuote(){ $('#quoteScreen').hidden=true; document.body.style.overflow=''; }
$('#btnQuote').addEventListener('click',openQuote);
$('#qBack').addEventListener('click',closeQuote);
$('#qPrint').addEventListener('click',function(){ window.print(); });
$('#btnPrint2').addEventListener('click',function(){ window.print(); });
$('#btnShare').addEventListener('click',function(){
  var txt=quoteText();
  var title=(state.quote.bakery||'')+' '+t('docTitle');
  if(navigator.share){
    navigator.share({title:title.trim(), text:txt}).catch(function(){});
  } else {
    window.open('https://wa.me/?text='+encodeURIComponent(txt),'_blank');
  }
});
$('#btnCopy').addEventListener('click',function(){
  var txt=quoteText();
  function done(){ toast(t('tCopied')); }
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(txt).then(done,fallback);
  } else fallback();
  function fallback(){
    var ta=document.createElement('textarea');
    ta.value=txt; ta.style.position='fixed'; ta.style.opacity='0';
    document.body.appendChild(ta); ta.select();
    try{ document.execCommand('copy'); done(); }catch(e){}
    document.body.removeChild(ta);
  }
});
[['qBakery','bakery'],['qCakeName','cake'],['qCustomer','customer'],['qNoteIn','note']].forEach(function(p){
  var el=document.getElementById(p[0]);
  el.addEventListener('input',function(){ state.quote[p[1]]=el.value; renderQuote(); save(); });
});
var toastTimer=null;
function toast(msg){
  var el=$('#toast'); el.textContent=msg; el.hidden=false;
  clearTimeout(toastTimer); toastTimer=setTimeout(function(){ el.hidden=true; },1600);
}

/* ---------- boot ---------- */
$('#packaging').value=fmtInput(parseNum(state.packaging));
$('#delivery').value=fmtInput(parseNum(state.delivery));
$('#hours').value=fmtInput(parseNum(state.hours));
$('#rate').value=fmtInput(parseNum(state.rate));
$('#margin').value=fmtInput(parseNum(state.margin));
$('#slices').value=fmtInput(parseNum(state.slices));
$('#rateEUR').value=fmtInput(state.rates.EUR);
$('#rateUSD').value=fmtInput(state.rates.USD);
renderAll();

if('serviceWorker' in navigator && location.protocol.indexOf('http')===0){
  window.addEventListener('load',function(){ navigator.serviceWorker.register('sw.js').catch(function(){}); });
}
})();
