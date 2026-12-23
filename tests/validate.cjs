const fs=require('fs');const vm=require('vm');const path=require('path');const assert=require('assert');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(root+'/index.html','utf8');
class Element{
 constructor(){this.innerHTML='';this.textContent='';this.hidden=false;this.value='';this.open=false;this.dataset={};this.attributes={};this.style={};this.classList={toggle(){},contains(){return false}};this.naturalWidth=1080;this.naturalHeight=1080;this.clientWidth=540}
 setAttribute(k,v){this.attributes[k]=v}addEventListener(){}querySelectorAll(){return[]}focus(){}scrollTo(){}showModal(){this.open=true}close(){this.open=false}
}
const ids=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Element()]));
const storage=new Map();
const doc={getElementById(id){assert(ids.has(id),'missing DOM id: '+id);return ids.get(id)},querySelectorAll(){return[]},querySelector(){return new Element()},addEventListener(){}};
const ctx={console,URL,location:{hash:''},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},document:doc,setTimeout:()=>0,clearTimeout(){},navigator:{},prompt(){},scrollTo(){},addEventListener(){}};
ctx.window=ctx;vm.createContext(ctx);
vm.runInContext(fs.readFileSync(root+'/data.js','utf8'),ctx);
const src=fs.readFileSync(root+'/app.js','utf8').replace(/render\(\);\s*\}\)\(\);\s*$/, 'render();globalThis.TEST={state,displayed:()=>displayed,resourceIds:()=>resourceIds,view:()=>view,selectMap,setMode,selectFilter,renderGrenades,renderTactics,reset,toggleStar,showViewer,showRadar,next,showZone,attackPlan,defensePlan,baseMatches,togglePin,openPin,renderInstants,currentPlay,playResources};})();');
vm.runInContext(src,ctx);
const T=ctx.TEST,data=ctx.CS2_DATA,by=(map,type,side,zone)=>data.lineups.filter(n=>n.map===map&&(type==='all'||n.type===type)&&(side==='all'||n.side===side)&&(zone==='all'||n.zone===zone));
let count=0;function check(v,label){assert(v,label);count++}
const stats=JSON.parse(fs.readFileSync(root+'/data/catalog-stats.json','utf8'));
const newRows=data.lineups.filter(n=>['v4','v5'].includes(n.addedIn));const inst=data.lineups.filter(n=>n.type==='Instant');
check(data.maps.length===7,'seven maps');check(data.lineups.length===stats.total,'catalog total');check(new Set(data.lineups.map(n=>n.id)).size===stats.total,'unique ids');check(inst.length===63&&stats.before===356&&stats.added===61,'expanded instant count');check(data.playbook.length===98,'playbook count');
for(const type of Object.keys(stats.byType)){check(data.lineups.filter(n=>n.type===type).length===stats.byType[type],'type count '+type);check(newRows.filter(n=>n.type===type).length===stats.newByType[type],'new type count '+type)}
const knownKeys=new Set(['Left Click','Right Click','Space','Ctrl','Shift','W','A','S','D']);
for(const n of newRows){check(n.keys.every(k=>knownKeys.has(k)),'known key '+n.id);check(n.source.startsWith('https://cs2nades.gg/en/map/'+n.map+'/'),'map source '+n.id);check(n.sourceImage.startsWith('https://cdn.cs2nades.net/uploads/'),'original image '+n.id);check(/^setpos(?:_exact)? [^;]+;\s*setang [^;]+;?$/.test(n.command),'training command '+n.id)}
for(const n of data.lineups){check(fs.existsSync(path.resolve(root,n.image)),n.id+' image');if(n.spawnImage)check(fs.existsSync(path.resolve(root,n.spawnImage)),n.id+' spawn');if(n.positionImage)check(fs.existsSync(path.resolve(root,n.positionImage)),n.id+' position');check(/^https?:\/\//.test(n.source),n.id+' source');check(n.keys.length>0,n.id+' keys')}
check(T.displayed().length===by('mirage','Smoke','all','all').length,'default smoke');
check(ids.get('grenade-grid').innerHTML.includes('image-button')&&ids.get('grenade-grid').innerHTML.includes('keys-row'),'inline image and keys');
for(const m of data.maps){
 T.selectMap(m.id);
 for(const type of ['all','Smoke','Flash','Molotov','HE','Instant']){
  for(const side of ['all','T','CT'])for(const zone of ['all','A','Mid','B']){
   Object.assign(T.state,{type,side,zone,target:'',query:'',fav:false});T.renderGrenades();if(type==='Instant'){const all=by(m.id,type,side,zone);check(T.displayed().every(n=>all.includes(n)),'instant group filtered');check(T.displayed().length>0||all.length===0,'instant group available')}else check(T.displayed().length===by(m.id,type,side,zone).length,'filter count');
  }
 }
}
T.selectMap('mirage');T.reset();ids.get('new-filter').onclick();check(T.state.newOnly&&T.displayed().length===newRows.filter(n=>n.map==='mirage').length,'new-only filter');check(T.displayed().every(n=>['v4','v5'].includes(n.addedIn)),'only added cards');check(ids.get('grenade-grid').innerHTML.includes('new-tag'),'new entry marker');T.selectFilter('type','Smoke');check(T.displayed().every(n=>n.type==='Smoke'),'new smoke filter');T.reset();check(!T.state.newOnly,'reset new filter');T.state.query='окно';T.renderGrenades();check(T.displayed().length>0,'Russian search');T.state.query='Window';T.renderGrenades();check(T.displayed().length>0,'English search');T.reset();
const target=T.displayed()[0].id;T.toggleStar(target);T.state.fav=true;T.renderGrenades();check(T.displayed().length===1&&T.displayed()[0].id===target,'favorite');check(storage.get('cs2-lite-stars-v1').includes(target),'favorite persistence');T.reset();
T.selectFilter('type','Instant');check(T.displayed().length===5,'instant group');const g=T.displayed()[0].spawnGroup;T.state.spawn='3';T.renderGrenades();check(T.displayed().length===1&&T.displayed()[0].spawnNumber===3,'spawn number filter');T.state.spawn='';T.renderGrenades();T.showViewer(T.displayed()[0].id,undefined,true);check(ids.get('viewer').open,'viewer open');check(ids.get('viewer-image').src.includes('spawns'),'spawn');T.next(1);check(T.view().index===1,'next');T.selectMap('nuke');check(T.state.type==='Instant'&&T.displayed().length===0,'Nuke no fabricated instants');T.selectMap('cache');check(T.displayed().length===5,'instant mode stays across maps');
T.setMode('tactics');
for(const m of data.maps){T.selectMap(m.id);for(const side of ['T','CT']){T.state.tacticSide=side;const plans=data.playbook.filter(p=>p.map===m.id&&p.side===side);check(plans.length===(side==='T'?8:6),'playbook side count');for(const p of plans){T.state.playId=p.id;T.renderTactics();check(T.currentPlay().id===p.id&&p.roles.length===5&&p.steps.length===4,'playbook render');check(ids.get('tactic-content').innerHTML.includes(p.title),'playbook title');for(const id of T.resourceIds()){const n=data.lineups.find(d=>d.id===id);check(n.map===m.id&&n.side===side&&p.targets.includes(n.to),'exact resource match')}}}}
T.state.tacticMode='economy';
let tactics=0;
for(const m of data.maps){
 T.selectMap(m.id);
 for(const side of ['T','CT'])for(let i=0;i<6;i++)for(const site of side==='T'?['A','B']:['A']){
  Object.assign(T.state,{tacticSide:side,economy:i,tacticSite:site,resourceZone:'all'});T.renderTactics();
  const plan=side==='T'?T.attackPlan(m,site,i):T.defensePlan(m,i);
  check(plan.roles.length===5&&plan.steps.length>=3,'plan steps and roles');
  check(ids.get('tactic-content').innerHTML.includes('План раунда')&&ids.get('tactic-content').innerHTML.includes('data-role'),'plan render');
  for(const id of T.resourceIds()){const n=data.lineups.find(d=>d.id===id);check(n.map===m.id&&n.side===side&&(side==='CT'||n.zone===site),'resource scope')}
  tactics++;
 }
}
check(tactics===126,'126 scenarios');T.togglePin();check(storage.get('cs2-lite-plans-v1').includes(T.state.map),'pinned plan stored');const savedMap=T.state.map;T.selectMap('mirage');T.openPin(0);check(T.state.map===savedMap,'pinned plan restores map');T.togglePin();check(JSON.parse(storage.get('cs2-lite-plans-v1')).length===0,'unpin');T.state.tacticSide='T';T.state.tacticSite='B';T.showZone();check(T.state.zone==='B'&&T.state.side==='T'&&T.state.mode==='grenades','zone transfer');
console.log('PASS:',count,'assertions; 126 scenario combinations; Node VM DOM stub (not real browser).');
