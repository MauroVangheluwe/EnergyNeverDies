import { combineResultNotes } from './result-notes.mjs';
import {tests,supplementalTests} from '../tests.js';
function evidenceRecords(){return new Promise(resolve=>{const r=indexedDB.open('end-test-evidence',1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('tests'))r.result.createObjectStore('tests',{keyPath:'id'});};r.onerror=()=>resolve([]);r.onblocked=()=>resolve([]);r.onsuccess=()=>{const db=r.result,read=db.transaction('tests','readonly').objectStore('tests').getAll();read.onerror=()=>{db.close();resolve([]);};read.onsuccess=()=>{db.close();resolve(read.result);};};});}
const read=key=>{try{return JSON.parse(localStorage.getItem(key));}catch{return null;}};
export async function collectResults(){
 const evidence=await evidenceRecords();
 const items=await Promise.all([...tests,...supplementalTests].map(async test=>{
  let supplied={};
  try{const response=await fetch(new URL(test.href+'index.html',new URL('../',import.meta.url)));if(!response.ok)throw Error('Pagina niet beschikbaar');const html=(await response.text()).replace(/<(?:img|video|audio|source|iframe)\b[^>]*>/gi,'');const doc=new DOMParser().parseFromString(html,'text/html');supplied.revision=doc.body.dataset.resultsRevision||null;
   supplied.observations=doc.getElementById('observations')?.defaultValue||'';supplied.conclusion=doc.getElementById('conclusion')?.defaultValue||'';
   const results=doc.querySelector('.test-results')?.cloneNode(true);if(results){for(const node of results.querySelectorAll('.notes,.actions,.evidence,#saved'))node.remove();supplied.results=[...results.querySelectorAll('p,li,tr')].map(n=>n.textContent.trim()).filter(Boolean).join('\n');}
  }catch{suppplied.pageUnavailable=true;}
  const stored=read(`end-test-${test.storageId||test.id}`)||{},notes={...supplied,...stored};notes.status=test.status||notes.status||'Nog te testen';if(!supplied.pageUnavailable){notes.results=supplied.results||'';notes.revision=supplied.revision;}
  if(supplied.revision&&stored.resultsRevision!==supplied.revision){for(const field of ['observations','conclusion']){const text=supplied[field]||'';notes[field]=test.resultsMode==='replace'?text:test.resultsMode==='combine'?combineResultNotes(stored[field],text):typeof stored[field]==='string'?(text&&!stored[field].includes(text)?stored[field]+(stored[field]?'\n\n':'')+text:stored[field]):text;}}
  return {...test,notes,scenarios:read(`end-suite-${test.id}`),physical:read(`end-physical-${test.physicalKey||test.id}`),legacySettings:read(`end-generative-${test.storageId||test.id}`),evidence:(evidence.find(r=>r.id===(test.storageId||test.id))?.items||[]).map(({blob,...item})=>({...item,size:item.size??blob?.size??null}))};
 }));
 return {schemaVersion:1,exportedAt:new Date().toISOString(),project:'Energy Never Dies',evidenceNote:'Manifest bevat bestandsnamen en bijschriften. Originele bestanden worden niet in deze tekstexport opgenomen; bewaar ook de bestanden op schijf.',tests:items};
}
export function resultsMarkdown(data){
 const out=['# Energy Never Dies — testresultaten','',data.evidenceNote,''];
 for(const t of data.tests){out.push(`## ${t.id} — ${t.title}`,'',`Status: ${t.status||t.notes?.status||'Nog te testen'}`,'','### Resultaten',t.notes?.results||'','### Observaties',t.notes?.observations||'','### Conclusie',t.notes?.conclusion||'');
  if(t.scenarios?.runs?.length){out.push('### Scenario’s','','| Scenario | Uitvoering | Beoordeling | Duur (s) | Gem. FPS |','| --- | --- | --- | --- | --- |');for(const r of t.scenarios.runs){const metrics=r.metrics;out.push(`| ${r.name} | ${r.status} | ${r.rating||'Niet getest'} | ${(r.elapsedSeconds||0).toFixed(1)} | ${metrics?.averageFPS?.toFixed(1)||'—'} |`);}
   for(const r of t.scenarios.runs)out.push('',`#### ${r.name}`,r.comment||'','```json',JSON.stringify({settings:r.settings,settingsEnd:r.settingsEnd,resolution:r.resolution,activeLayerCount:r.activeLayerCount,scenario:r.scenario,audio:r.audio,metrics:r.metrics,events:r.events,screenshots:r.screenshots},null,2),'```');}
  if(t.scenarios?.composition)out.push('### Layercompositie en bewaarde presets','```json',JSON.stringify({composition:t.scenarios.composition,compositions:t.scenarios.compositions},null,2),'```');
  if(t.physical)out.push('### Checklist en metingen','```json',JSON.stringify(t.physical,null,2),'```');
  if(t.evidence.length)out.push('### Bewijsmateriaal',...t.evidence.map(e=>`- ${e.name||e.src}: ${e.caption||''}`));out.push('');
 }return out.join('\n');
}
export async function exportResults(format='json'){
 const data=await collectResults(),blob=new Blob([format==='md'?resultsMarkdown(data):JSON.stringify(data,null,2)],{type:format==='md'?'text/markdown;charset=utf-8':'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`energy-never-dies-resultaten.${format}`;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
