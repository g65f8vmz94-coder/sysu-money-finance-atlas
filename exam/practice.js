'use strict';
const bank = window.MONEY_EXAM;
const chapters = {1:'金融市场与经济',2:'金融体系',3:'货币职能',4:'利率与回报',5:'利率行为',6:'利率结构',7:'股票与预期',9:'银行管理',13:'中央银行',14:'货币供给',15:'政策工具',19:'货币需求',25:'政策传导'};
const storeKey = 'money-finance-atlas.exam.v1';
const $ = id => document.getElementById(id);
const filters = ['chapter','source','type','record'];
let records = {};
try { const stored = JSON.parse(localStorage.getItem(storeKey) || '{}'); if (stored && typeof stored === 'object' && !Array.isArray(stored)) records = stored; }
catch { $('note').textContent = '当前浏览器无法读取本地记录，本次仍可正常练习。'; }
let active = bank.some(q=>q.id === location.hash.slice(1)) ? location.hash.slice(1) : bank[0].id;
let shownHints = 0;
let showAnswer = false;
let feedback = '';
let good = false;
let filtered = [];
function record(id){ return records[id] || (records[id] = {}); }
function persist(){ try { localStorage.setItem(storeKey, JSON.stringify(records)); } catch { $('note').textContent = '浏览器限制了本地保存，本次操作仍然有效。'; } }
function addOptions(id, values){ for (const [value,text] of values) $(id).add(new Option(text,value)); }
addOptions('chapter',Object.entries(chapters).map(([n,name])=>[n,'第 '+n+' 章 · '+name]));
for(const name of ['source','type']) addOptions(name, [...new Set(bank.map(q=>q[name]))].map(s=>[s,s]));
const esc = v=>String(v).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function updateList(){
  const values = Object.fromEntries(filters.map(f=>[f,$(f).value]));
  filtered = bank.filter(q=>{
    const r = records[q.id] || {};
    return (!values.chapter || q.chapter === Number(values.chapter)) && (!values.source || q.source === values.source) &&
      (!values.type || q.type === values.type) && (!values.record || (values.record === 'fresh' ? !r.attempts : r[values.record]));
  });
  const count = key=>bank.filter(q=>records[q.id]?.[key]).length;
  $('mastery').textContent = '已掌握 '+count('mastered')+' / '+bank.length;
  $('bar').max = bank.length; $('bar').value = count('mastered');
  $('counts').textContent = '首次独立答对 '+count('firstIndependent')+' 题 · 错题本 '+count('wrong')+' 题';
  $('match').textContent = filtered.length+' 题';
  $('list').replaceChildren(...filtered.map(q=>{
    const b=document.createElement('button'); b.type='button'; b.className='listitem'; b.dataset.id=q.id;
    b.setAttribute('aria-current',String(q.id===active));
    const meta=document.createElement('small'); meta.textContent=q.id+' · 第 '+q.chapter+' 章 · '+q.type;
    b.append(meta, document.createTextNode(q.title)); return b;
  }));
  if(!filtered.length) $('list').textContent = '当前筛选没有题目。';
}
function answerText(q){
  if(q.choices) return q.key.map(i=>q.choices[i]).join('；');
  if(q.type==='计算') return q.answer+' '+q.unit;
  return '';
}
function renderCard(){
  const q=filtered.find(p=>p.id===active), box=$('card');
  if(!q){box.innerHTML='<h2>没有符合条件的题目</h2><p class="empty">可切换章节、题型或学习记录重新选择。</p><button data-action="reset">显示全部题目</button>'; return;}
  const r=records[q.id]||{};
  let form;
  if(q.choices) form='<fieldset class="choices"><legend class="visually-hidden">选择答案</legend>'+q.choices.map((s,i)=>'<label><input name="choice" type="'+(q.type==='多选'?'checkbox':'radio')+'" value="'+i+'" '+((r.picks||[]).includes(i)?'checked':'')+'><span>'+esc(s)+'</span></label>').join('')+'</fieldset>';
  else if(q.type==='计算') form='<label class="field">填写数值（单位：'+esc(q.unit)+'）<input id="numeric" type="text" inputmode="decimal" autocomplete="off" value="'+esc(r.input||'')+'"></label>';
  else form='<label class="field">我的作答<textarea id="essay" rows="3" aria-label="我的作答">'+esc(r.draft||'')+'</textarea></label>';
  const count=filtered.findIndex(p=>p.id===active);
  const solution=showAnswer?'<section class="solution"><h3>完整解析</h3>'+(answerText(q)?'<p><strong>'+esc(answerText(q))+'</strong></p>':'')+'<ol>'+q.steps.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol>'+(q.type==='论述'?'<p>对照两步论证后自评本次作答。</p><button data-action="self-ok">自评已掌握</button> <button data-action="self-no">自评需复习</button>':'')+'</section>':'';
  box.innerHTML='<div class="ref">'+esc(q.id)+' · 第 '+q.chapter+' 章 · '+q.type+' · '+q.source+'</div><h2>'+esc(q.title)+'</h2><p class="prompt">'+esc(q.prompt)+'</p>'+form+
    '<div class="actions">'+(q.type==='论述'?'':'<button class="primary" data-action="grade">核对答案</button>')+'<button data-action="hint" '+(shownHints>=2?'disabled':'')+'>'+(shownHints===0?'提示 1':shownHints===1?'提示 2':'已显示两级提示')+'</button><button data-action="solution">'+(showAnswer?'收起解析':'完整解析')+'</button></div>'+
    '<div class="feedback" role="status" data-good="'+good+'">'+esc(feedback)+'</div>'+q.hints.slice(0,shownHints).map((h,i)=>'<div class="hint"><b>提示 '+(i+1)+'</b>　'+esc(h)+'</div>').join('')+solution+
    '<div class="statusline"><button data-action="wrong">'+(r.wrong?'移出错题本':'加入错题本')+'</button>'+((r.attempts||r.sawAnswer)?'<button data-action="retry">重新作答</button>':'')+'<span>'+esc(r.mastered?'已掌握':(r.attempts?'已作答 '+r.attempts+' 次':'尚未作答'))+'</span></div>'+
    '<div class="subnav"><button data-action="prev" '+(!count?'disabled':'')+'>上一题</button><button data-action="next" '+(count+1===filtered.length?'disabled':'')+'>下一题</button></div>'+
    '<p class="ref">'+esc(q.ref)+'<br><span class="source-file">'+esc(q.file)+'</span></p>';
}
function switchTo(id,focus){
  active=id; shownHints=0;showAnswer=false;feedback='';good=false;
  if(id && location.hash.slice(1)!==id) location.replace('#'+id);
  updateList();renderCard();
  if(focus){$('card').focus({preventScroll:true});$('card').scrollIntoView({block:'start'});}
}
function applyFilters(){
  updateList();
  if(!filtered.some(q=>q.id===active)) switchTo(filtered[0]?.id||'',false);
  else renderCard();
}
function mark(q, correct, self=false){
  const r=record(q.id);
  if(!r.attempts){
    r.firstIndependent=Boolean(!self && correct && !r.sawAnswer && !r.hintsViewed);
    r.firstCorrect=correct;
  }
  r.attempts=(r.attempts||0)+1; r.mastered=correct && (self || !r.peekedThisTry);
  if(!correct) r.wrong=true;
  good=correct;
  feedback=self ? (correct?'自评已掌握，作答已保存。':'已保存在错题本，可返回重做。') : correct ?
    (r.peekedThisTry?'答案正确，已记录为对照解析后的订正。':'答案正确，已保存本次记录。') :
    '这次答案需要订正，已加入错题本。可重试，或打开提示。';
  persist();
}
function refreshAfterEdit(){
  updateList();
  if(!filtered.some(q=>q.id===active)){
    const status=feedback || '学习记录已更新。';switchTo(filtered[0]?.id||'',false);
    $('note').textContent=status+' 已更新当前筛选。';
  } else renderCard();
}
for(const key of filters) $(key).addEventListener('change',()=>{feedback='';applyFilters();});
$('list').addEventListener('click',e=>{const b=e.target.closest('[data-id]');if(b)switchTo(b.dataset.id,true);});
$('card').addEventListener('input',e=>{
  const q=bank.find(p=>p.id===active);if(!q)return;
  const r=record(q.id);
  if(e.target.id==='numeric') r.input=e.target.value;
  if(e.target.id==='essay') r.draft=e.target.value;
  if(e.target.name==='choice') r.picks=[...$('card').querySelectorAll('input:checked')].map(x=>Number(x.value));
  persist();
});
$('card').addEventListener('click',e=>{
  const action=e.target.closest('[data-action]')?.dataset.action;
  if(!action)return;
  if(action==='reset'){for(const name of filters) $(name).value='';applyFilters();return;}
  const q=filtered.find(x=>x.id===active);if(!q)return;
  const r=record(q.id);
  if(action==='prev'||action==='next'){const idx=filtered.indexOf(q)+(action==='prev'?-1:1);if(filtered[idx])switchTo(filtered[idx].id,true);return;}
  if(action==='hint'){shownHints=Math.min(2,shownHints+1);r.hintsViewed=Math.max(r.hintsViewed||0,shownHints);}
  if(action==='solution'){showAnswer=!showAnswer;if(showAnswer){r.sawAnswer=true;r.peekedThisTry=true;}}
  if(action==='retry'){r.picks=[];r.input='';r.draft='';r.peekedThisTry=false;showAnswer=false;shownHints=0;feedback='已开始新一次作答，先前的作答次数与首次记录仍然保留。';good=true;}
  if(action==='wrong'){r.wrong=!r.wrong;if(r.wrong)r.mastered=false;feedback='';}
  if(action.startsWith('self-')){
    if(!r.draft?.trim()){feedback='先写下自己的论证，再对照解析自评。';good=false;renderCard();return;}
    mark(q,action==='self-ok',true);
  }
  if(action==='grade'){
    if(q.type==='计算'){
      const term=(r.input||'').normalize('NFKC').trim().replace(/−/g,'-');
      if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(term)){feedback='请先填一个数值，单位已在输入框上方给出。';good=false;renderCard();return;}
      mark(q,Math.abs(Number(term)-q.answer)<=q.tolerance+1e-9);
    }else{
      if(!r.picks?.length){feedback='请先选择答案。';good=false;renderCard();return;}
      mark(q,q.key.length===r.picks.length && q.key.every(i=>r.picks.includes(i)));
    }
  }
  persist();refreshAfterEdit();
});
window.addEventListener('hashchange',()=>{
  const id=location.hash.slice(1);
  if(id!==active && bank.some(q=>q.id===id)){for(const key of filters) $(key).value='';switchTo(id,false);}
});
updateList();renderCard();
