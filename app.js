'use strict';
(()=>{
const {maps,lineups,routes,economies,playbook}=window.CS2_DATA;
const $=id=>document.getElementById(id);
const typeLabels={all:'Все',Smoke:'Смоки',Flash:'Флешки',Molotov:'Молотовы',HE:'HE',Instant:'Инста-смоки'};
const typeSingle={Smoke:'Смок',Flash:'Флешка',Molotov:'Молотов',HE:'HE',Instant:'Инста-смок'};
const colors={Smoke:'#b3c9df',Flash:'#f7d96f',Molotov:'#ff9562',HE:'#f17d82',Instant:'#73d5db'};
const keyMap={'Left Click':'ЛКМ','Right Click':'ПКМ','Space':'Прыжок','Ctrl':'Ctrl','Shift':'Shift','W':'W','A':'A','S':'S','D':'D'};
const zoneLabel={all:'Все',A:'А',Mid:'Мид',B:'Б'};
const byId=new Map(lineups.map(n=>[n.id,n]));
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const http=s=>{try{const u=new URL(s);return ['https:','http:'].includes(u.protocol)?u.href:''}catch{return ''}};
const norm=s=>String(s??'').toLowerCase().replace(/ё/g,'е').trim();
const getStore=(k,fallback)=>{try{return JSON.parse(localStorage.getItem(k))??fallback}catch{return fallback}};
const setStore=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const stored=getStore('cs2-lite-settings-v1',{});
const state={map:maps.some(m=>m.id===stored.map)?stored.map:'mirage',mode:location.hash==='#tactics'?'tactics':'grenades',
 type:location.hash==='#instant'?'Instant':'Smoke',side:'all',zone:'all',query:'',target:'',fav:false,newOnly:false,layout:stored.layout==='large'?'large':'grid',
 tacticSide:'T',tacticSite:'A',economy:0,resourceZone:'all',role:0,lower:false,tacticMode:'playbook',playId:'',spawnGroup:'',spawn:''};
const oldStars=getStore('cs2-lite-stars-v1',getStore('cs2t-saved',[]));
const favorites=new Set((Array.isArray(oldStars)?oldStars:[]).filter(id=>byId.has(id)));
const validPin=p=>p&&maps.some(m=>m.id===p.map)&&['T','CT'].includes(p.side)&&['A','B'].includes(p.site)&&Number.isInteger(p.economy)&&p.economy>=0&&p.economy<economies.length;
const saved=getStore('cs2-lite-plans-v1',[]);
const pins=(Array.isArray(saved)?saved:[]).filter(validPin).slice(0,8);
const pinKey=p=>[p.map,p.side,p.side==='CT'?'all':p.site,p.economy].join(':');
const progress=new Map();
const newEntry=n=>['v4','v5'].includes(n.addedIn);
let displayed=[],resourceIds=[],toastTimer,view={ids:[],index:0,kind:'nade',spawn:false,scale:0};
const map=()=>maps.find(m=>m.id===state.map);
const mapLineups=()=>lineups.filter(n=>n.map===state.map);
const cap=s=>s?String(s).charAt(0).toUpperCase()+String(s).slice(1):'';
const attrs=active=>` class="${active?'active':''}" aria-pressed="${active}"`;
function persist(){setStore('cs2-lite-settings-v1',{map:state.map,layout:state.layout})}
function notify(text){const t=$('toast');t.textContent=text;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,2400)}
function buttons(node,items,field,value){node.innerHTML=items.map(([id,label])=>`<button data-${field}="${safe(id)}"${attrs(value===id)}>${safe(label)}</button>`).join('')}
function updateHeader(){
 const m=map();$('map-title').textContent=m.name;$('map-description').textContent=m.desc;
 $('section-name').textContent=state.mode==='grenades'?(state.type==='Instant'?'ИНСТА-СМОКИ':'РАСКИДКИ'):'ПЛАН РАУНДА';
 $('map-list').innerHTML=maps.map((m,i)=>`<button class="map-btn${m.id===state.map?' active':''}" data-map="${m.id}" aria-pressed="${m.id===state.map}"><span>${safe(m.name)}</span><span class="map-n">${i+1}</span></button>`).join('');
 $('radar').src='assets/'+(m.id==='nuke'&&state.lower?'nuke-lower':m.id+'-radar')+'.webp';$('radar').alt='Радар '+m.name+(state.lower?' — нижний уровень':'');
 $('radar-floor').hidden=m.id!=='nuke';$('radar-floor').textContent=state.lower?'Верхний':'Нижний';
 for(const key of ['grenades','instant','tactics']){const el=$('nav-'+key),active=state.mode==='grenades'?(state.type==='Instant'?key==='instant':key==='grenades'):key==='tactics';el.classList.toggle('active',active);el.setAttribute('aria-pressed',String(active))}
 $('grenade-section').hidden=state.mode!=='grenades';$('tactic-section').hidden=state.mode!=='tactics';
 $('page-stat').innerHTML=state.mode==='grenades'?'<b>'+mapLineups().length+'</b>раскидок на карте':'<b>'+ (state.tacticSide==='T'?'T':'CT')+'</b>'+safe(economies[state.economy]);
 updateFavoriteHeader();
}
function updateFavoriteHeader(){const count=mapLineups().filter(n=>favorites.has(n.id)).length;$('fav-count').textContent=count;$('header-favorites').setAttribute('aria-pressed',String(state.mode==='grenades'&&state.fav));$('fav-filter').setAttribute('aria-pressed',String(state.fav));$('fav-filter').classList.toggle('active',state.fav);$('fav-filter').textContent=(state.fav?'★':'☆')+' Избранное'}
function selectMap(id){
 if(!maps.some(m=>m.id===id))return;
 state.map=id;if(!['all','Instant'].includes(state.type)&&!mapLineups().some(n=>n.type===state.type))state.type='Smoke';state.target='';state.query='';state.lower=false;state.spawnGroup='';state.spawn='';state.playId='';state.role=0;state.resourceZone='all';$('query').value='';persist();render();window.scrollTo(0,0);
}
function setMode(mode){
 if(!['grenades','instant','tactics'].includes(mode))return;
 if(mode==='instant'){Object.assign(state,{mode:'grenades',type:'Instant',side:'all',zone:'all',target:'',query:'',fav:false,newOnly:false,spawnGroup:'',spawn:''});$('query').value=''}else{if(mode==='grenades'&&state.type==='Instant')state.type='Smoke';state.mode=mode}if(location.hash!=='#'+mode)location.hash=mode;render();window.scrollTo(0,0);
}
function baseMatches(){
 const q=norm(state.query);
 return mapLineups().filter(n=>{
  if(state.type!=='all'&&n.type!==state.type)return false;
  if(state.side!=='all'&&n.side!==state.side)return false;
  if(state.zone!=='all'&&n.zone!==state.zone)return false;
  if(state.fav&&!favorites.has(n.id))return false;
  if(state.newOnly&&!newEntry(n))return false;
  if(q&&!norm([n.to,n.toRu,n.from,n.fromRu,n.type,typeLabels[n.type],n.movement,n.technique].join(' ')).includes(q))return false;
  return true;
 });
}
function keyMarkup(n){return n.keys?.length?n.keys.map(k=>'<kbd>'+safe(keyMap[k]||k)+'</kbd>').join('<span class="key-plus">+</span>'):'<span class="subtle">Сверь по фото</span>'}
function photoRatio(n){return n.type==='HE'?'16/9':'1'}
function lineupCard(n){
 const isFav=favorites.has(n.id),title=cap(n.toRu||n.to),from=n.fromRu||n.from;
 const details=[n.stand,n.aim,n.notes].filter(Boolean).join(' ');
 const direct=http(n.source);
 return `<article class="nade-card" data-lineup="${safe(n.id)}" style="--kind:${colors[n.type]||'#bcd'};--photo-ratio:${photoRatio(n)}">
 <div class="card-top"><div class="card-title"><div class="kind">${safe(typeSingle[n.type]||n.type)} · ${safe(zoneLabel[n.zone]||n.zone)}${newEntry(n)?'<span class="new-tag">новое</span>':''}</div><h2>${safe(title)}${norm(title)!==norm(n.to)?'<small class="english-target"> · '+safe(n.to)+'</small>':''}</h2><p>Из: ${safe(from)}${n.from!==from?' · '+safe(n.from):''}</p></div><div class="card-actions"><span class="side${n.side==='CT'?' ct':''}">${n.side}</span><button class="star" data-star="${safe(n.id)}" aria-label="${isFav?'Убрать из избранного':'В избранное'}" aria-pressed="${isFav}">${isFav?'★':'☆'}</button></div></div>
 <button class="image-button" data-open="${safe(n.id)}" aria-label="Увеличить кадр: ${safe(title)} из ${safe(from)}"><img src="${safe(n.image)}" alt="Игровая раскидка: ${safe(n.from)} → ${safe(n.to)}" loading="lazy" decoding="async"><span class="expand-cue">⤢ Увеличить</span></button>
 <div class="card-bottom"><div class="keys-row">${keyMarkup(n)}${n.movement?'<span class="movement">'+safe(n.movement)+'</span>':''}</div>
 ${details?'<p class="extra-note">'+safe(details)+'</p>':''}
 <div class="card-foot">${(n.spawnImage?'<button data-spawn="'+safe(n.id)+'">Схема спавнов</button>':'')+(n.command?'<button data-copy="'+safe(n.id)+'" title="Команда setpos/setang только для своей тренировки">Копировать для тренировки</button>':!n.spawnImage?'<span class="subtle">Без команды</span>':'')}${direct?'<a class="small-link" href="'+safe(direct)+'" target="_blank" rel="noopener noreferrer">Источник ↗</a>':''}</div></div></article>`;
}
function renderGrenades(){
 const available=mapLineups().filter(n=>!state.newOnly||newEntry(n));
 buttons($('type-filters'),Object.entries(typeLabels).filter(([k])=>['all','Instant'].includes(k)||mapLineups().some(n=>n.type===k)).map(([k,label])=>[k,label+' '+available.filter(n=>k==='all'||n.type===k).length]),'type',state.type);
 $('new-filter').classList.toggle('active',state.newOnly);$('new-filter').setAttribute('aria-pressed',String(state.newOnly));
 buttons($('side-filters'),[['all','Все'],['T','T'],['CT','CT']],'side',state.side);
 buttons($('zone-filters'),Object.entries(zoneLabel),'zone',state.zone);
 for(const b of $('layout-filters').querySelectorAll('button')){b.classList.toggle('active',b.dataset.layout===state.layout);b.setAttribute('aria-pressed',String(b.dataset.layout===state.layout))}
 $('clear-query').hidden=!state.query;
 const base=baseMatches();const dests=new Map();
 for(const n of base){const label=cap(n.toRu||n.to);dests.set(label,(dests.get(label)||0)+1)}
 if(state.target&&!dests.has(state.target))state.target='';
 buttons($('target-filters'),[['','Все '+base.length],...[...dests.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'ru')).map(([n,count])=>[n,n+' '+count])],'target',state.target);
 $('target-row').hidden=state.type==='Instant';
 displayed=state.type==='Instant'?renderInstants(base):base.filter(n=>!state.target||cap(n.toRu||n.to)===state.target);if(state.type!=='Instant')$('instant-panel').hidden=true;
 const grid=$('grenade-grid');grid.classList.toggle('large',state.layout==='large');grid.innerHTML=displayed.map(lineupCard).join('');
 $('results-label').textContent='Найдено: '+displayed.length+' из '+mapLineups().length;
 $('empty').hidden=displayed.length!==0;updateFavoriteHeader();
}
function renderInstants(base){
 const el=$('instant-panel');el.hidden=false;
 const groups=new Map();for(const n of base){const k=n.spawnGroup||n.id;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(n)}
 if(!groups.size){el.innerHTML='<div class="instant-empty"><strong>Нет инста-смоков по выбранным фильтрам</strong><p>'+(state.map==='nuke'?'Для Nuke в источнике пока нет подтверждённых схем респавнов. Обычные раскидки доступны во вкладке «Гранаты».':'Попробуй сменить сторону, зону или сбросить фильтры.')+'</p></div>';return []}
 if(!groups.has(state.spawnGroup)){state.spawnGroup=groups.keys().next().value;state.spawn=''}
 const group=groups.get(state.spawnGroup).sort((a,b)=>(a.spawnNumber||1)-(b.spawnNumber||1)),first=group[0];
 if(state.spawn&&!group.some(n=>String(n.spawnNumber||1)===state.spawn))state.spawn='';
 el.innerHTML='<div class="instant-heading"><div><h2>Выбери свой респавн</h2><p>Сначала направление, затем номер по схеме. Нумерация зависит от направления.</p></div><span class="pill">'+base.length+' вариантов</span></div><div class="insta-groups">'+[...groups].map(([id,rows])=>'<button data-igroup="'+safe(id)+'"'+attrs(id===state.spawnGroup)+'><span class="side'+(rows[0].side==='CT'?' ct':'')+'">'+rows[0].side+'</span> '+safe(cap(rows[0].toRu||rows[0].to))+' <small>'+rows.length+'</small></button>').join('')+'</div><div class="instant-layout"><button class="instant-scheme" data-spawn="'+safe(first.id)+'"><img loading="lazy" decoding="async" src="'+safe(first.spawnImage||first.image)+'" alt="Нумерация респавнов по источнику"><span>⤢ Увеличить схему</span></button><div class="spawn-pick"><div class="spawn-head"><strong>Твой номер</strong><button data-ispawn=""'+attrs(!state.spawn)+'>Все кадры</button></div><div class="spawn-grid">'+group.map(n=>'<button data-ispawn="'+(n.spawnNumber||1)+'"'+attrs(state.spawn===String(n.spawnNumber||1))+'>'+ (n.positionImage?'<img loading="lazy" src="'+safe(n.positionImage)+'" alt="">':'')+'<span>№ '+(n.spawnNumber||1)+'</span></button>').join('')+'</div><p class="subtle">Выбранный кадр появится сразу под схемой. Точки сверены по источнику; попадание в игре не тестировалось.</p></div></div>';
 return group.filter(n=>!state.spawn||String(n.spawnNumber||1)===state.spawn);
}
function reset(){Object.assign(state,{type:'all',side:'all',zone:'all',target:'',query:'',fav:false,newOnly:false,spawnGroup:'',spawn:''});$('query').value='';if(location.hash==='#instant')location.hash='#grenades';updateHeader();renderGrenades()}
function selectFilter(field,v){if(field==='type'&&v==='Instant')return setMode('instant');state[field]=v;state.target='';state.spawnGroup='';state.spawn='';if(field==='type'){if(location.hash==='#instant')location.hash='#grenades';updateHeader()}renderGrenades()}
const mk=(title,desc)=>({title,desc});
const role=(name,desc)=>({name,desc});
function attackPlan(m,site,e){
 const [entry,support,mid,clear,post]=routes[m.id][site],z=zoneLabel[site];
 const roles=[role('Первый',entry+' · первый контакт, проверить '+clear),role('Размен',entry+' · сразу за первым'),role('Поддержка',support+' · гранаты перед выходом'),role('Контроль',mid+' · информация и фланг'),role('Бомба',support+' · установка после контроля')];
 let title='Выход на '+z,tag='Согласованный выход',buy='2 смока по нужным позициям, флешка и молотов по ситуации. Не требуй отсутствующую гранату.';
 let steps=[mk('Занять старт', 'Пара — '+entry+'; поддержка и бомба — '+support+'. Контроль — '+mid+'.'),mk('Дать гранаты','Поддержка сверяет выбранные раскидки. Выход после сигнала и раскрытия смоков.'),mk('Выйти вместе','Первый проверяет '+clear+'; размен сразу за ним. Бомба не идёт первой.'),mk('После установки','Играть парами: '+post+'. Не отдавать преимущество одиночными дуэлями.')];
 if(e===1){title='Быстрый контакт '+z;tag='Пистолетный';buy='Броня у контактной пары; доступные гранаты у поддержки.';steps=[mk('Собраться вчетвером',entry+'; один смотрит '+mid+'.'),mk('Одна флешка / контакт','По сигналу — общий выход, без ожидания полного набора гранат.'),mk('Установка','Размен и проверка '+clear+'. После установки — '+post+'.')];roles[2]=role('Поддержка',entry+' · доступная флешка и размен')}
 if(e===2){title='Форс на '+z;tag='Ближний контакт';buy='Оружие по бюджету, броня и один смок/флешка при наличии.';steps=[mk('Собрать контактную тройку',entry+'; поддержка — '+support+'.'),mk('Не брать дальний контакт','Поддержка использует доступную гранату. Размен важнее одиночных дуэлей.'),mk('Контроль и установка','Проверить '+clear+'; после контроля — '+post+'.')]}
 if(e===3){title='Эко на '+z;tag='Один маршрут';buy='Сохранить деньги; использовать только имеющиеся гранаты.';steps=[mk('Групповой подход',entry+'; последний следит за спиной.'),mk('Один контакт','Выход вместе по информации. Не отдавать бомбу первой; если проход закрыт — остановиться.'),mk('Цель раунда','Установка или подбор оружия. Не растягивать группу по карте.')];roles.splice(0,5,role('Первый',entry+' · контакт'),role('Второй',entry+' · размен'),role('Третий','За парой · подбор оружия'),role('Четвёртый','Последним · прикрытие спины'),role('Бомба','В группе · установка после контроля'))}
 if(e===4){title='Поздний выход '+z;tag='Сохранить экономику';buy='Ограниченная закупка, одна сохранённая граната на завершение.';steps=[mk('Не спешить',entry+' — контактная пара, '+mid+' — информация.'),mk('Собрать группу','Поддержка и бомба через '+support+'; оставшуюся гранату сохранить до общего выхода.'),mk('Завершить раунд','Избегать одиночного контакта, после установки — '+post+'.')]}
 if(e===5){title='Анти-эко '+z;tag='Проверять углы';buy='Использовать гранаты для проверки укрытий и отсечения ротации.';steps=[mk('Контроль дистанции',entry+' и '+support+'; один контролирует '+mid+'.'),mk('Зачистка по очереди',clear+'. Не входить без напарника.'),mk('Установка и контроль',post+'. Не преследовать соперников по одному.')]}
 return {title,tag,buy,steps,roles};
}
function defensePlan(m,e){
 const a=m.ctA,b=m.ctB,mid=m.ctMid;
 let title='Стандарт 2–1–2',tag='Два плэнта и мид',buy='Смоки для задержки, флешки для напарника, сохранить часть гранат к концу раунда.';
 let roles=[role('A · контакт',a+' · первый контакт'),role('A · размен',a+' · прикрытие напарника'),role('Мид',mid+' · информация и контроль'),role('B · контакт',b+' · первый контакт'),role('B · размен',b+' · прикрытие напарника')];
 let steps=[mk('Занять позиции','Двое А: '+a+'; мид: '+mid+'; двое Б: '+b+'.'),mk('Первый контакт','Сообщить число игроков и гранаты. Не открываться по одному, задержать выход.'),mk('Ротация по информации','Не покидать второй плэнт до подтверждения. Ротация '+m.rotate+'.'),mk('Удержание / ретейк','Дождаться напарников; использовать оставшиеся гранаты и общий сигнал.')];
 if(e===1){title='Пистолетный 2–1–2';tag='Парный размен';buy='Броня и доступная поддержка по экономике.';steps[1]=mk('Парный контакт','Первая пара не делает одиночных перепиков; мид сообщает о давлении.')}
 if(e===2){title='Форс · близкие пары';tag='Игра от укрытий';buy='Броня и ближнее оружие; одна граната задержки при наличии.';steps[1]=mk('Не брать длинные дуэли','Пары остаются в укрытиях; общий контакт только по информации.')}
 if(e===3){title='Эко · коллективный контакт';tag='1–1–3';buy='Сохранить экономику; гранаты только если уже есть.';roles=[role('A','Наблюдать '+a),role('Мид','Сообщать '+mid),role('Б1','Контакт '+b),role('Б2','Размен Б1'),role('Б3','Третий игрок группы')];steps=[mk('Распределение 1–1–3','Один А, один мид, трое на '+b+'.'),mk('Собраться по сигналу','Не выходить по одному. Информация прежде ротации.'),mk('Размен / сохранить оружие','Играть вместе; не терять найденное оружие без необходимости.')]}
 if(e===4){title='Полуэко · задержка';tag='Сохранить закуп';buy='Оставить средства на полный раунд. Гранаты по доступности.';steps[1]=mk('Задержать выход','Одна имеющаяся граната; пары не отдают позиции без размена.')}
 if(e===5){title='Анти-эко · дистанция';tag='Контроль проходов';buy='Гранаты задержки и дистанция; не подбирать оружие открыто.';steps[1]=mk('Не сближаться без пары','Сохранить дистанцию при ближних контактах, проверить информацию прежде ротации.')}
 return {title,tag,buy,steps,roles}
}
function currentPlan(){return {map:state.map,side:state.tacticSide,site:state.tacticSite,economy:state.economy}}
function planKey(){return pinKey(currentPlan())}
function togglePin(){const p=currentPlan(),i=pins.findIndex(x=>pinKey(x)===pinKey(p));if(i>=0)pins.splice(i,1);else{if(pins.length>=8){notify('Не более 8 планов: сначала открепи один');return}pins.push(p)}setStore('cs2-lite-plans-v1',pins);renderTactics()}
function openPin(i){const p=pins[i];if(!validPin(p))return;Object.assign(state,{map:p.map,tacticSide:p.side,tacticSite:p.site,economy:p.economy,resourceZone:'all',lower:false,role:0,target:'',query:''});$('query').value='';persist();render();window.scrollTo(0,0)}
function renderPins(){const el=$('saved-plans');el.hidden=!pins.length;el.innerHTML='<span class="target-label">Закреплённые:</span>'+pins.map((p,i)=>'<button data-pin-open="'+i+'"'+attrs(pinKey(p)===planKey())+'>'+safe(maps.find(m=>m.id===p.map).name)+' · '+p.side+(p.side==='T'?' '+zoneLabel[p.site]:'')+' · '+safe(economies[p.economy])+'</button>').join('')}
function selectResources(){
 let pool=mapLineups().filter(n=>n.side===state.tacticSide);
 if(state.tacticSide==='T'){
  const targets=routes[state.map][state.tacticSite][5].map(norm);
  pool=pool.filter(n=>n.zone===state.tacticSite);
  pool.sort((a,b)=>(targets.includes(norm(b.to))?1:0)-(targets.includes(norm(a.to))?1:0)||(['Smoke','Flash','Molotov','HE','Instant'].indexOf(a.type)-['Smoke','Flash','Molotov','HE','Instant'].indexOf(b.type)));
  // Сначала разнообразные типы, затем оставшиеся записи. Назначение не утверждается по совпадению имени.
  const selected=[];for(const t of ['Smoke','Flash','Molotov','HE','Instant']){const n=pool.find(x=>x.type===t);if(n)selected.push(n)}
  for(const n of pool)if(selected.length<4&&!selected.includes(n))selected.push(n);
  return selected.slice(0,4)
 }
 if(state.resourceZone!=='all')pool=pool.filter(n=>n.zone===state.resourceZone);
 const selected=[];for(const z of state.resourceZone==='all'?['A','Mid','B']:[state.resourceZone]){const n=pool.find(x=>x.zone===z&&x.type==='Smoke')||pool.find(x=>x.zone===z);if(n)selected.push(n)}
 for(const n of pool)if(selected.length<4&&!selected.includes(n))selected.push(n);
 return selected.slice(0,4)
}
function renderEconomyTactics(){
 const m=map(),site=state.tacticSite,e=state.economy,ct=state.tacticSide==='CT';const plan=ct?defensePlan(m,e):attackPlan(m,site,e);
 buttons($('tactic-side'),[['T','T · атака'],['CT','CT · защита']],'tside',state.tacticSide);
 $('tactic-site-wrap').hidden=ct;buttons($('tactic-site'),[['A','А'],['B','Б']],'tsite',site);
 buttons($('economy-filters'),economies.map((x,i)=>[String(i),x]),'economy',String(e));
 const p=progress.get(planKey())||new Set();renderPins();const pinned=pins.some(x=>pinKey(x)===planKey());
 const resources=selectResources();resourceIds=resources.map(n=>n.id);
 const resourceButtons=ct?`<div class="segmented">${Object.entries(zoneLabel).map(([z,label])=>`<button data-rzone="${z}"${attrs(state.resourceZone===z)}>${safe(label)}</button>`).join('')}</div>`:'';
 $('tactic-content').innerHTML=`<article class="tactic-plan"><div class="tactic-head"><div><div class="tactic-tags"><span class="side${ct?' ct':''}">${state.tacticSide}</span><span class="pill orange">${safe(economies[e])}</span><span class="pill">${safe(plan.tag)}</span></div><h2>${safe(plan.title)}</h2><p>${safe(m.name)} · учебный план на 5 игроков</p></div><div class="tactic-action-buttons"><button class="step-reset" data-pin aria-pressed="${pinned}">${pinned?'★ Закреплён':'☆ Закрепить'}</button><button class="step-reset" data-reset-plan>Сбросить шаги</button></div></div>
 <div class="plan-layout"><section class="plan-col"><h3>План раунда <span class="subtle">· ${p.size}/${plan.steps.length}</span></h3><div class="steps">${plan.steps.map((s,i)=>`<button class="step${p.has(i)?' done':''}" data-step="${i}" aria-pressed="${p.has(i)}"><span class="step-num">${p.has(i)?'✓':i+1}</span><span><strong>${safe(s.title)}</strong><span class="step-desc">${safe(s.desc)}</span></span></button>`).join('')}</div><div class="buy-note"><strong>Закупка:</strong> ${safe(plan.buy)}</div></section>
 <section class="plan-col"><h3>Роли <span class="subtle">· нажми на свою</span></h3><div class="role-list">${plan.roles.map((r,i)=>`<button class="role${state.role===i?' active':''}" data-role="${i}" aria-pressed="${state.role===i}"><span class="role-icon">${i+1}</span><span><strong>${safe(r.name)}</strong><span class="role-desc">${safe(r.desc)}</span></span></button>`).join('')}</div></section></div>
 <section class="resources"><div class="resource-head"><h3>${e===3?'Гранаты при наличии':'Раскидки для этого плана'}</h3><button data-open-zone>Все гранаты ${ct?'':zoneLabel[site]} →</button></div>${resourceButtons}<p class="resource-note">Гранаты из базы этой стороны и зоны. Выбери подходящую по своей позиции; это не обязательный набор и не проверенный тайминг.</p>
 <div class="resource-list">${resources.map(n=>`<button class="resource-card" data-resource="${safe(n.id)}"><img loading="lazy" decoding="async" src="${safe(n.image)}" alt="${safe(n.from)} → ${safe(n.to)}"><span class="resource-text"><strong>${safe(typeSingle[n.type])} · ${safe(cap(n.toRu))}</strong><small>Из: ${safe(n.fromRu)} · ${safe(n.keys.map(k=>keyMap[k]||k).join(' + '))}</small></span></button>`).join('')||'<span class="subtle">Для этой зоны нет точных кадров в исходной базе.</span>'}</div></section></article>`;
 $('page-stat').innerHTML='<b>'+state.tacticSide+'</b>'+safe(economies[e]);
}
function currentPlay(){const pool=playbook.filter(p=>p.map===state.map&&p.side===state.tacticSide);return pool.find(p=>p.id===state.playId)||pool[0]}
function playResources(p){const pool=mapLineups().filter(n=>n.side===p.side&&n.type!=='Instant'),out=[];
 for(const t of p.targets){const choices=pool.filter(n=>norm(n.to)===norm(t));const n=choices.find(n=>n.type==='Smoke')||choices.find(n=>n.type==='Flash')||choices[0];if(n&&!out.includes(n))out.push(n);if(out.length>=4)break}return out
}
function renderPlaybook(){
 const pool=playbook.filter(p=>p.map===state.map&&p.side===state.tacticSide),p=currentPlay();if(!p)return;
 state.playId=p.id;
 $('playbook-list').innerHTML=pool.map(x=>'<button class="play-choice'+(x.id===p.id?' active':'')+'" data-play="'+safe(x.id)+'" aria-pressed="'+(x.id===p.id)+'"><span class="play-zone">'+safe(zoneLabel[x.zone])+'</span><span><strong>'+safe(x.title)+'</strong><small>'+safe(x.tag)+' · '+safe(x.buy)+'</small></span></button>').join('');
 const done=progress.get(p.id)||new Set(),rs=playResources(p);resourceIds=rs.map(n=>n.id);
 $('tactic-content').innerHTML='<article class="tactic-plan"><div class="tactic-head"><div><div class="tactic-tags"><span class="side'+(p.side==='CT'?' ct':'')+'">'+p.side+'</span><span class="pill orange">'+safe(p.tag)+'</span><span class="pill">'+safe(p.buy)+'</span></div><h2>'+safe(p.title)+'</h2><p>'+safe(map().name)+' · план на 5 игроков</p></div><button class="step-reset" data-play-reset>Сбросить шаги</button></div><div class="plan-layout"><section class="plan-col"><h3>План раунда <span class="subtle">· '+done.size+'/4</span></h3><div class="steps">'+p.steps.map((x,i)=>'<button class="step'+(done.has(i)?' done':'')+'" data-play-step="'+i+'" aria-pressed="'+done.has(i)+'"><span class="step-num">'+(done.has(i)?'✓':i+1)+'</span><span><strong>'+safe(x.title)+'</strong><span class="step-desc">'+safe(x.desc)+'</span></span></button>').join('')+'</div></section><section class="plan-col"><h3>Роли · выбери свою</h3><div class="role-list">'+p.roles.map((x,i)=>'<button class="role'+(state.role===i?' active':'')+'" data-play-role="'+i+'" aria-pressed="'+(state.role===i)+'"><span class="role-icon">'+(i+1)+'</span><span><strong>'+safe(x.name)+'</strong><span class="role-desc">'+safe(x.desc)+'</span></span></button>').join('')+'</div></section></div><section class="resources"><div class="resource-head"><h3>Кадры раскидок к плану</h3><button data-play-zone>Все гранаты →</button></div><p class="resource-note">Подобраны по точным названиям целей и стороне. Сверяй позицию, граната не обязательна.</p><div class="resource-list">'+(rs.map(n=>'<button class="resource-card" data-resource="'+safe(n.id)+'"><img loading="lazy" decoding="async" src="'+safe(n.image)+'" alt="'+safe(n.from)+' → '+safe(n.to)+'"><span class="resource-text"><strong>'+safe(typeSingle[n.type])+' · '+safe(cap(n.toRu||n.to))+'</strong><small>Из: '+safe(n.fromRu||n.from)+' · '+safe(n.keys.map(k=>keyMap[k]||k).join(' + '))+'</small></span></button>').join('')||'<span class="subtle">Нет точного кадра для этих целей.</span>')+'</div></section></article>';
 $('page-stat').innerHTML='<b>'+playbook.filter(p=>p.map===state.map).length+'</b>готовых тактик';
}
function renderTactics(){
 const economy=state.tacticMode==='economy';buttons($('tactic-mode'),[['playbook','Готовые планы'],['economy','По закупке']],'tmode',state.tacticMode);
 $('playbook-list').hidden=economy;$('economy-wrap').hidden=!economy;$('tactic-site-wrap').hidden=!economy||state.tacticSide==='CT';
 buttons($('tactic-side'),[['T','T · атака'],['CT','CT · защита']],'tside',state.tacticSide);
 if(economy)renderEconomyTactics();else{$('saved-plans').hidden=true;renderPlaybook()}
}
function render(){updateHeader();state.mode==='grenades'?renderGrenades():renderTactics()}
function showZone(){state.type='all';state.side=state.tacticSide;state.zone=state.tacticSide==='T'?state.tacticSite:state.resourceZone;state.target='';state.query='';state.fav=false;state.newOnly=false;$('query').value='';setMode('grenades')}
function toggleStar(id){
 if(!byId.has(id))return;favorites.has(id)?favorites.delete(id):favorites.add(id);setStore('cs2-lite-stars-v1',[...favorites]);updateFavoriteHeader();
 if(state.fav){renderGrenades();return}
 const b=[...document.querySelectorAll('[data-star]')].find(x=>x.dataset.star===id);if(b){const active=favorites.has(id);b.textContent=active?'★':'☆';b.setAttribute('aria-pressed',String(active));b.setAttribute('aria-label',active?'Убрать из избранного':'В избранное')}
}
async function copyCommand(id){
 const n=byId.get(id);if(!n?.command)return;
 try{await navigator.clipboard.writeText(n.command);notify('Команда скопирована · только для тренировки');return}catch{}
 const t=document.createElement('textarea');t.value=n.command;t.style.cssText='position:fixed;left:-1000px;top:0';document.body.append(t);t.select();let ok=false;
 try{ok=document.execCommand('copy')}catch{}t.remove();if(ok)notify('Команда скопирована · только для тренировки');else prompt('Команда для своей тренировки:',n.command)
}
function showViewer(id,ids=displayed.map(n=>n.id),spawn=false){
 if(!byId.has(id))return;view={ids:ids.includes(id)?ids:[id],index:Math.max(0,ids.includes(id)?ids.indexOf(id):0),kind:'nade',spawn,scale:0};updateViewer();if(!$('viewer').open)$('viewer').showModal()
}
function showRadar(){view={ids:[],index:0,kind:'radar',spawn:false,scale:0};updateViewer();if(!$('viewer').open)$('viewer').showModal()}
function updateViewer(){
 const radar=view.kind==='radar',n=radar?null:byId.get(view.ids[view.index]);if(!radar&&!n)return;
 $('viewer-kicker').textContent=radar?'РАДАР':typeSingle[n.type]+' · '+map().name+' · '+n.side;
 $('viewer-title').textContent=radar?map().name+(state.lower?' · нижний уровень':''):cap(n.fromRu)+' → '+cap(n.toRu);
 $('viewer-prev').hidden=radar;$('viewer-next').hidden=radar;$('viewer-index').hidden=radar;$('viewer-index').textContent=(view.index+1)+' / '+view.ids.length;
 $('viewer-prev').disabled=view.index===0;$('viewer-next').disabled=view.index>=view.ids.length-1;
 const img=$('viewer-image');img.src=radar?$('radar').src:(view.spawn&&n.spawnImage?n.spawnImage:n.image);img.alt=$('viewer-title').textContent;
 $('viewer-spawn').hidden=radar||!n.spawnImage;$('viewer-spawn').textContent=view.spawn?'Кадр раскидки':'Схема спавнов';
 const orig=radar?'':http(n.sourceImage||n.source);$('viewer-original').hidden=!orig;$('viewer-original').href=orig||'#';
 $('viewer-meta').innerHTML=radar?'Радар из исходной базы.':`<div class="keys-row">${keyMarkup(n)}${n.movement?' <span class="movement">'+safe(n.movement)+'</span>':''}</div>${safe([n.stand,n.aim,n.notes].filter(Boolean).join(' '))} <span class="subtle"> · Источник не проверялся в текущем клиенте.</span>`;
 view.scale=0;zoom(0);
}
function zoom(scale){view.scale=scale;const img=$('viewer-image'),frame=$('viewer-image-frame');frame.classList.toggle('zoom',!!scale);img.style.width=scale&&img.naturalWidth?Math.round(img.naturalWidth*scale)+'px':'';img.style.height=scale&&img.naturalHeight?Math.round(img.naturalHeight*scale)+'px':'';if(!scale)frame.scrollTo(0,0)}
function next(delta){if(view.kind==='radar')return;const i=view.index+delta;if(i<0||i>=view.ids.length)return;view.index=i;view.spawn=false;updateViewer()}
function zoomDelta(delta){const img=$('viewer-image'),fit=Math.min(1,img.clientWidth/Math.max(1,img.naturalWidth));zoom(Math.min(3,Math.max(.25,(view.scale||fit)+delta)))}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-igroup],button[data-ispawn],button[data-tmode],button[data-play],button[data-play-step],button[data-play-role],button[data-play-reset],button[data-play-zone],button[data-mode],button[data-map],button[data-type],button[data-side],button[data-zone],button[data-target],button[data-layout],button[data-star],button[data-open],button[data-copy],button[data-spawn],button[data-tside],button[data-tsite],button[data-economy],button[data-step],button[data-role],button[data-reset-plan],button[data-resource],button[data-open-zone],button[data-rzone],button[data-pin],button[data-pin-open]');
 if(!b)return;const d=b.dataset;
 if('igroup' in d){state.spawnGroup=d.igroup;state.spawn='';renderGrenades();return}
 if('ispawn' in d){state.spawn=d.ispawn;renderGrenades();return}
 if(d.tmode){state.tacticMode=d.tmode;state.role=0;renderTactics();return}
 if(d.play){state.playId=d.play;state.role=0;renderTactics();return}
 if('playStep' in d){const p=currentPlay(),done=progress.get(p.id)||new Set(),i=Number(d.playStep);done.has(i)?done.delete(i):done.add(i);progress.set(p.id,done);renderTactics();document.querySelector('[data-play-step="'+i+'"]')?.focus();return}
 if('playRole' in d){state.role=Number(d.playRole);renderTactics();return}
 if('playReset' in d){progress.delete(currentPlay().id);renderTactics();return}
 if('playZone' in d){const p=currentPlay();Object.assign(state,{type:'all',side:p.side,zone:p.zone,target:'',query:'',fav:false,newOnly:false});$('query').value='';setMode('grenades');return}
 if(d.mode)return setMode(d.mode);if(d.map)return selectMap(d.map);
 for(const f of ['type','side','zone'])if(f in d)return selectFilter(f,d[f]);
 if('target' in d){state.target=d.target;renderGrenades();return}
 if(d.layout){state.layout=d.layout;persist();renderGrenades();return}
 if(d.star)return toggleStar(d.star);if(d.open)return showViewer(d.open);if(d.copy)return copyCommand(d.copy);if(d.spawn)return showViewer(d.spawn,displayed.map(n=>n.id),true);
 if(d.tside){state.tacticSide=d.tside;state.role=0;state.playId='';state.resourceZone='all';renderTactics();return}
 if(d.tsite){state.tacticSite=d.tsite;state.role=0;renderTactics();return}
 if('economy' in d){state.economy=Number(d.economy);state.role=0;renderTactics();return}
 if('step' in d){const key=planKey(),p=progress.get(key)||new Set(),i=Number(d.step);p.has(i)?p.delete(i):p.add(i);progress.set(key,p);renderTactics();document.querySelector('[data-step="'+i+'"]')?.focus();return}
 if('role' in d){state.role=Number(d.role);renderTactics();document.querySelector('[data-role="'+d.role+'"]')?.focus();return}
 if('pin' in d)return togglePin();if('pinOpen' in d)return openPin(Number(d.pinOpen));
 if('resetPlan' in d){progress.delete(planKey());renderTactics();return}
 if(d.resource)return showViewer(d.resource,resourceIds);
 if('openZone' in d)return showZone();
 if('rzone' in d){state.resourceZone=d.rzone;renderTactics();return}
});
$('query').addEventListener('input',e=>{state.query=e.target.value;state.target='';renderGrenades()});
$('clear-query').onclick=()=>{$('query').value='';state.query='';state.target='';renderGrenades();$('query').focus()};
$('fav-filter').onclick=()=>{state.fav=!state.fav;state.target='';renderGrenades()};
$('new-filter').onclick=()=>{state.newOnly=!state.newOnly;state.target='';if(state.newOnly){state.type='all';state.side='all';state.zone='all';state.fav=false;state.query='';$('query').value='';if(location.hash==='#instant')location.hash='#grenades';updateHeader()}renderGrenades()};
$('header-favorites').onclick=()=>{const was=state.mode==='grenades'&&state.fav;state.fav=!was;state.target='';if(!was){state.newOnly=false;state.type='all';state.side='all';state.zone='all';state.query='';$('query').value=''};setMode('grenades')};
$('reset-filter').onclick=reset;$('empty-reset').onclick=reset;
$('radar-button').onclick=showRadar;$('radar-floor').onclick=()=>{state.lower=!state.lower;updateHeader()};
$('viewer-close').onclick=()=>$('viewer').close();$('viewer-prev').onclick=()=>next(-1);$('viewer-next').onclick=()=>next(1);
$('zoom-out').onclick=()=>zoomDelta(-.25);$('zoom-in').onclick=()=>zoomDelta(.25);$('zoom-fit').onclick=()=>zoom(0);$('viewer-spawn').onclick=()=>{view.spawn=!view.spawn;updateViewer()};$('viewer-image').onload=()=>{if(view.scale)zoom(view.scale)};
$('viewer').addEventListener('click',e=>{if(e.target===$('viewer'))$('viewer').close()});
window.addEventListener('hashchange',()=>{const mode=location.hash==='#tactics'?'tactics':'grenades',instant=location.hash==='#instant';if(mode!==state.mode||instant!==(state.type==='Instant'&&state.mode==='grenades')){state.mode=mode;if(instant){state.type='Instant';state.spawnGroup='';state.spawn=''}else if(mode==='grenades'&&state.type==='Instant')state.type='Smoke';render()}});
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
 if($('viewer').open){if(e.key==='ArrowRight'){e.preventDefault();next(1)}if(e.key==='ArrowLeft'){e.preventDefault();next(-1)}if(e.key==='+'||e.key==='=')zoomDelta(.25);if(e.key==='-')zoomDelta(-.25);return}
 if(e.target.matches('input,textarea,select')||e.target.isContentEditable)return;
 const key=e.key.toLowerCase();if(/^[1-7]$/.test(key)){e.preventDefault();selectMap(maps[Number(key)-1].id)}else if(key==='g')setMode('grenades');else if(key==='t')setMode('tactics');else if(key==='i')setMode('instant');else if(key==='/'){e.preventDefault();setMode('grenades');$('query').focus()}
});
render();
})();
