import {dashboardFilters,matchesFilter} from './dashboard-filters.mjs';
import {versions} from './versions.js';
import {tests} from './tests.js';
import {exportResults} from './tests/export-results.js';
const list=document.querySelector('#tests'),filterBar=document.querySelector('#test-filters');let activeFilter='all';
for(const filter of dashboardFilters){const button=document.createElement('button');button.type='button';button.dataset.filter=filter.id;const count=filter.id==='all'?tests.length:tests.filter(t=>matchesFilter(t,filter.id)).length;button.append(document.createTextNode(filter.label+' '));const number=document.createElement('span');number.className='filter-count';number.textContent=count;button.append(number);button.onclick=()=>{activeFilter=filter.id;renderDashboard();};filterBar.append(button);}
function statusOf(test){try{return test.status||JSON.parse(localStorage.getItem(`end-test-${test.storageId||test.id}`))?.status||'Nog te testen';}catch{return test.status||'Nog te testen';}}
function renderDashboard(){
 list.replaceChildren();const visible=tests.filter(t=>matchesFilter(t,activeFilter)),done=tests.filter(t=>statusOf(t)==='Getest').length;for(const button of filterBar.children){const selected=button.dataset.filter===activeFilter;button.setAttribute('aria-pressed',String(selected));button.classList.toggle('primary',selected);}
 const versionSection=document.createElement('section');versionSection.className='dashboard-group';const versionHeading=document.createElement('h2');versionHeading.textContent='Final Experience — versies';versionSection.append(versionHeading);for(const v of versions){const a=document.createElement('a');a.className='test-row';a.href=v.href;for(const [text,cls] of [[v.id,'number'],['Energy Never Dies','test-title'],[v.description,'description muted'],['→','arrow']]){const n=document.createElement('span');n.className=cls;n.textContent=text;a.append(n);}versionSection.append(a);}list.append(versionSection);
 const digital=visible.filter(t=>!t.physicalKey),pending=digital.filter(t=>statusOf(t)!=='Getest');
 const groups=[
  {title:pending.length?'Nog te onderzoeken':'Alle tests zijn getest.',items:pending},
  {title:'Geteste technische experimenten',items:digital.filter(t=>statusOf(t)==='Getest')},
  {title:'Nog te testen wanneer materiaal beschikbaar is',items:visible.filter(t=>t.physicalKey),collapsed:true}
 ];
 for(const group of groups){if(!group.items.length&&!(activeFilter==='all'&&group.title==='Alle tests zijn getest.'))continue;const section=document.createElement(group.collapsed?'details':'section');section.className='dashboard-group';if(group.collapsed&&activeFilter==='physical')section.open=true;const heading=document.createElement(group.collapsed?'summary':'h2');heading.textContent=group.title;section.append(heading);if(group.collapsed){const hint=document.createElement('p');hint.className='muted';hint.textContent='Voorbereidingsweek van Transfo Intiem · deze fysieke tests worden pas relevant wanneer materiaal en locatie beschikbaar zijn.';section.append(hint);}
  for(const test of group.items){
   const status=statusOf(test);const row=document.createElement('a');row.className='test-row';row.href=test.href;
   const number=document.createElement('span');number.className='number';number.textContent=test.id;
   const info=document.createElement('span'),title=document.createElement('span');title.className='test-title';title.textContent=test.title;const category=document.createElement('span');category.className='mono small';category.textContent=test.category;info.append(title,category);
   const description=document.createElement('span');description.className='description muted';description.textContent=test.description;const state=document.createElement('span');state.className='status'+(status==='Getest'?' done':'');state.style.display='block';state.textContent=status;description.append(state);
   const arrow=document.createElement('span');arrow.className='arrow';arrow.textContent='→';arrow.setAttribute('aria-hidden','true');row.append(number,info,description,arrow);section.append(row);
  }list.append(section);
 }
 document.querySelector('#count').textContent=`${tests.length} tests · ${done} getest${activeFilter==='all'?'':' · '+visible.length+' getoond'}`;
}
renderDashboard();
window.addEventListener('pageshow',renderDashboard);
window.addEventListener('storage',event=>{if(!event.key||event.key.startsWith('end-test-'))renderDashboard();});
document.querySelector('#export-all-json').onclick=()=>exportResults('json');document.querySelector('#export-all-md').onclick=()=>exportResults('md');
