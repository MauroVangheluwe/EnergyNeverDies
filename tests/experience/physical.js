import {initTestPage} from '../test-page.js';
import {exportResults} from '../export-results.js';
initTestPage();
const key=`end-physical-${(document.body.dataset.physicalKey||document.body.dataset.testId)}`;
let data={checks:{},measurements:{}};
try{data={...data,...JSON.parse(localStorage.getItem(key))};}catch{document.getElementById('physical-saved').textContent='Eerdere invoer kon niet worden geladen.';}
data.checks ||= {};data.measurements ||= {};data.labels={checks:{},measurements:{}};
for(const el of document.querySelectorAll('[data-check],[data-measurement]')){
 const category=el.dataset.check?'checks':'measurements',name=el.dataset.check||el.dataset.measurement;data.labels[category][name]=el.parentElement.textContent.trim();
 if(category==='checks')el.checked=Boolean(data[category][name]);else el.value=data[category][name]||'';
 el.addEventListener(category==='checks'?'change':'input',()=>{data[category][name]=category==='checks'?el.checked:el.value;data.updatedAt=new Date().toISOString();try{localStorage.setItem(key,JSON.stringify(data));document.getElementById('physical-saved').textContent='Automatisch lokaal opgeslagen.';}catch{document.getElementById('physical-saved').textContent='Opslaan mislukt. Exporteer je resultaten.';}});
}
document.getElementById('export-json').onclick=()=>exportResults('json');document.getElementById('export-md').onclick=()=>exportResults('md');
