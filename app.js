'use strict';
const $ = id => document.getElementById(id);
const BANK = window.QUESTIONS;
const LETTERS = ['А','Б','В','Г','Д'];
const STORAGE = 'nmt-planimetry-2026-v1';
let session = null;
let tickStart = 0;
let view = 'setup';

function parts(q) { return q.type === 'match' ? 3 : 1; }
function values(q, answers) { return Array.from({length:parts(q)},(_,i) => answers[q.id]?.[i] || ''); }
function points(q, answers) { const key = Array.isArray(q.answer) ? q.answer : [q.answer]; return values(q,answers).reduce((n,a,i) => n + Number(a === key[i]),0); }
function completed(q, answers) { return values(q,answers).every(a => LETTERS.includes(a)); }
function questions() { return session.ids.map(id => BANK.find(q => q.id === id)); }
function elapsed() { return session.elapsed + (tickStart ? Math.floor((Date.now()-tickStart)/1000) : 0); }
function formatTime(s) { const h=Math.floor(s/3600); return (h ? `${h}:` : '') + `${Math.floor(s/60)%60}`.padStart(2,'0') + ':' + `${s%60}`.padStart(2,'0'); }
function store() {
 if(!session)return;
 try { localStorage.setItem(STORAGE,JSON.stringify({...session,elapsed:elapsed()})); }
 catch { $('saved-note').textContent='Браузер не дозволив збереження. Відповіді доступні до закриття сторінки.'; }
}
function savedSession() {
 try {
  const s=JSON.parse(localStorage.getItem(STORAGE));
  if(!s || !Array.isArray(s.ids) || !s.ids.length || new Set(s.ids).size!==s.ids.length || s.ids.some(id=>!BANK.some(q=>q.id===id)))return null;
  if(!s.answers || typeof s.answers!=='object' || Array.isArray(s.answers) || !Number.isFinite(s.elapsed) || s.elapsed<0)return null;
  s.index=Math.max(0,Math.min(Number.isInteger(s.index)?s.index:0,s.ids.length-1));
  s.finished=Boolean(s.finished);
  const valid={};
  for(const id of s.ids) { const q=BANK.find(x=>x.id===id); const arr=s.answers[id]; if(Array.isArray(arr))valid[id]=Array.from({length:parts(q)},(_,i)=>LETTERS.includes(arr[i])?arr[i]:''); }
  s.answers=valid;return s;
 } catch { return null; }
}
function show(name) {
 view=name;
 for(const id of ['setup','test','results'])$(id).hidden=id!==name;
 window.scrollTo({top:0,behavior:'instant'});
}
function updateSelection() {
 const pool=BANK.filter(q=>$('date').value==='all'||q.date===$('date').value);
 const n=$('count').value==='all'?pool.length:Math.min(Number($('count').value),pool.length);
 $('selection-info').textContent=`До тесту буде включено ${n} із ${pool.length} доступних завдань.`;
}
function start(ids) {
 session={ids,answers:{},index:0,elapsed:0,finished:false,started:new Date().toISOString()};tickStart=Date.now();store();show('test');renderQuestion();
}
function renderNav() {
 const qs=questions(); const answered=qs.filter(q=>completed(q,session.answers)).length;
 $('answered-count').textContent=`${answered} / ${qs.length} виконано`;
 $('progress').max=qs.length;$('progress').value=answered;
 $('time').textContent=formatTime(elapsed());
 $('question-nav').replaceChildren(...qs.map((q,i)=>{
  const b=document.createElement('button');b.textContent=i+1;b.className='nav-button';
  if(completed(q,session.answers))b.classList.add('answered');else if(values(q,session.answers).some(Boolean))b.classList.add('partial');
  if(i===session.index){b.classList.add('current');b.setAttribute('aria-current','step');}
  b.setAttribute('aria-label',`Завдання ${i+1}${completed(q,session.answers)?', відповідь збережено':''}`);
  b.onclick=()=>navigate(i);return b;
 }));
}
function navigate(i) { session.index=i;store();renderQuestion();$('question-title').scrollIntoView({block:'start',behavior:'smooth'}); }
function renderQuestion() {
 const qs=questions();const q=qs[session.index];renderNav();
 $('question-counter').textContent=`Завдання ${session.index+1} із ${qs.length}`;
 $('question-date').textContent=`${q.date} 2026 · № ${q.number}`;
 $('question-title').textContent=q.type==='match'?'Установіть відповідності':'Оберіть одну правильну відповідь';
 $('question-image').src=q.image;$('question-image').alt=`Умова та рисунок: ${q.date} 2026, завдання № ${q.number}. ${q.description}`;
 $('answer-label').textContent=q.type==='match'?'Ваша відповідь для кожного рядка':'Ваша відповідь';
 $('answer-inputs').replaceChildren();
 for(let row=0;row<parts(q);row++){
  const wrapper=document.createElement('div');wrapper.className='answer-row';wrapper.setAttribute('role','radiogroup');wrapper.setAttribute('aria-label',q.type==='match'?`Відповідність ${row+1}`:'Варіант відповіді');
  if(q.type==='match'){const label=document.createElement('span');label.className='row-title';label.textContent=row+1;wrapper.append(label);}
  for(const letter of LETTERS){
   const label=document.createElement('label');label.className='answer-option';const input=document.createElement('input');input.type='radio';input.name=`q${q.id}-row${row}`;input.value=letter;input.checked=values(q,session.answers)[row]===letter;input.setAttribute('aria-label',q.type==='match'?`Рядок ${row+1}: ${letter}`:letter);
   input.onchange=()=>{const arr=values(q,session.answers);arr[row]=letter;session.answers[q.id]=arr;store();renderNav();$('saved-note').textContent='Відповідь збережено.';};
   const span=document.createElement('span');span.textContent=letter;label.append(input,span);wrapper.append(label);
  }$('answer-inputs').append(wrapper);
 }
 $('saved-note').textContent=values(q,session.answers).some(Boolean)?'Відповідь збережено.':'';
 $('prev').disabled=session.index===0;$('next').textContent=session.index===qs.length-1?'До результату':'Наступне';
}
function askFinish() {
 const missing=questions().filter(q=>!completed(q,session.answers)).length;
 $('finish-message').textContent=missing?`Завдань без повної відповіді: ${missing}. Пропущені відповіді принесуть 0 балів. Після завершення можна переглянути ключі.`:'Ви відповіли на всі завдання. Показати бали та правильні відповіді?';
 $('finish-dialog').showModal();
}
function summarize() { const qs=questions();return {score:qs.reduce((s,q)=>s+points(q,session.answers),0),max:qs.reduce((s,q)=>s+parts(q),0),correct:qs.filter(q=>points(q,session.answers)===parts(q)).length,total:qs.length}; }
function renderResults() {
 const r=summarize();$('result-score').textContent=`${r.score} / ${r.max}`;
 $('result-detail').textContent=`${Math.round(r.score/r.max*100)}% балів · Повністю правильно: ${r.correct} із ${r.total} завдань · Час: ${formatTime(session.elapsed)}`;
 $('retry').hidden=r.correct===r.total;
 $('review-list').replaceChildren();
 for(const q of questions()) {
  const score=points(q,session.answers),right=score===parts(q);
  if($('only-errors').checked&&right)continue;
  const d=document.createElement('details');d.className='review-card'+(right?' correct':'');
  const summary=document.createElement('summary');const name=document.createElement('span');name.textContent=`${q.date} · № ${q.number}`;const mark=document.createElement('span');mark.textContent=`${right?'Правильно':'Помилка / пропуск'} · ${score}/${parts(q)}`;summary.append(name,mark);
  const answers=document.createElement('p');answers.className='review-answer';const user=values(q,session.answers).map((a,i)=>q.type==='match'?`${i+1}–${a||'—'}`:(a||'Не надано')).join('; ');const key=Array.isArray(q.answer)?q.answer.map((a,i)=>`${i+1}–${a}`).join('; '):q.answer;answers.textContent=`Ваша відповідь: ${user}. Правильна: ${key}.`;
  const wrap=document.createElement('div');wrap.className='image-wrap';const img=document.createElement('img');img.src=q.image;img.loading='lazy';img.alt=`Умова: ${q.date}, № ${q.number}`;img.onclick=()=>zoom(q.image);wrap.append(img);d.append(summary,answers,wrap);$('review-list').append(d);
 }
 if(!$('review-list').children.length)$('review-list').textContent='Помилок немає. Усі завдання розв’язано правильно!';
}
function finish() { session.elapsed=elapsed();tickStart=0;session.finished=true;store();$('finish-dialog').close();show('results');renderResults(); }
function zoom(src) { $('large-image').src=src;$('image-dialog').showModal(); }
for(const date of [...new Set(BANK.map(q=>q.date))]) { const option=document.createElement('option');option.value=date;option.textContent=`${date} 2026 · ${BANK.filter(q=>q.date===date).length} завдання`; $('date').append(option); }
$('date').onchange=updateSelection;$('count').onchange=updateSelection;updateSelection();
$('start').onclick=()=>{let qs=BANK.filter(q=>$('date').value==='all'||q.date===$('date').value);if($('shuffle').checked)for(let i=qs.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[qs[i],qs[j]]=[qs[j],qs[i]];}if($('count').value!=='all')qs=qs.slice(0,Number($('count').value));start(qs.map(q=>q.id));};
function refreshResume() {const s=savedSession();$('resume').hidden=!s;$('resume').textContent=s?.finished?'Переглянути збережений результат':'Продовжити збережений тест';}
refreshResume();
$('resume').onclick=()=>{session=savedSession();if(!session)return;tickStart=session.finished?0:Date.now();show(session.finished?'results':'test');if(session.finished)renderResults();else renderQuestion();};
$('home').onclick=()=>{session.elapsed=elapsed();tickStart=0;store();refreshResume();show('setup');};
$('prev').onclick=()=>{if(session.index>0)navigate(session.index-1);};
$('next').onclick=()=>{if(session.index<session.ids.length-1)navigate(session.index+1);else askFinish();};
$('finish').onclick=askFinish;$('cancel-finish').onclick=()=>$('finish-dialog').close();$('confirm-finish').onclick=finish;
$('clear-answer').onclick=()=>{delete session.answers[questions()[session.index].id];store();renderQuestion();};
$('question-image').onclick=()=>zoom(questions()[session.index].image);$('close-image').onclick=()=>$('image-dialog').close();
$('only-errors').onchange=renderResults;
$('restart').onclick=()=>{refreshResume();show('setup');};
$('retry').onclick=()=>{const ids=questions().filter(q=>points(q,session.answers)<parts(q)).map(q=>q.id);if(ids.length)start(ids);};
$('export').onclick=()=>{const r=summarize();const text=['Планіметрія · НМТ 2026',`Дата: ${new Date().toLocaleString('uk-UA')}`,`Результат: ${r.score}/${r.max}`,`Повністю правильно: ${r.correct}/${r.total}`,`Час: ${formatTime(session.elapsed)}`,'',...questions().map(q=>`${q.date}, № ${q.number}: ${points(q,session.answers)}/${parts(q)}. Відповідь: ${values(q,session.answers).map(a=>a||'—').join('; ')}. Ключ: ${[].concat(q.answer).join('; ')}`)].join('\n');const url=URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='nmt-planimetry-result.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
window.addEventListener('pagehide',store);
setInterval(()=>{if(session&&!session.finished&&tickStart&&view==='test')$('time').textContent=formatTime(elapsed());},1000);
setInterval(()=>{if(session&&tickStart)store();},10000);
