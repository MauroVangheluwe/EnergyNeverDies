// Softwarecontrole voor de optionele begeleide afstelling. Gesimuleerde meetwaarden; geen fysiek resultaat.
import assert from 'node:assert/strict';
import {defaultConfig} from '../v1/model.mjs';
import {CalibrationSession} from './calibration-session.mjs';
import {RoomProfiles} from './room-profiles.mjs';
const base=defaultConfig().detection;let seed=7;const rnd=()=>((seed=(seed*16807)%2147483647)/2147483647-.5);
function run(touchLift){
 const s=new CalibrationSession();let t=0;s.start(base,'ctx',t);
 const feed=(lift,ms)=>{for(const end=t+ms;t<end;t+=50)s.feed({brightness:40+rnd()*2+lift*20,concentration:.2+rnd()*.02+lift*.3},t,t);};
 feed(0,base.calibrationMs+500);assert.equal(s.phase,'training','na rustmeting volgt training');
 assert.throws(()=>s.recommend(),/minstens drie/,'geen voorstel zonder markeringen');
 for(let i=0;i<4;i++){s.mark(true,t);feed(touchLift,2500);s.mark(false,t);feed(0,2500);}
 return s;
}
const ok=run(1);const p=ok.recommend();
assert(p.activationThreshold>p.releaseThreshold,'aanraakgrens ligt boven loslaatgrens');
assert.equal(ok.canApply,false,'voorstel is niet meteen toepasbaar');
assert.throws(()=>ok.finishValidation(),'controle vereist eerst starten');
ok.tune(20,-10);assert.equal(ok.phase,'proposal');
let t=1e6;ok.startValidation(t);const feed=(lift,ms)=>{for(const end=t+ms;t<end;t+=50)ok.feed({brightness:40+rnd()*2+lift*20,concentration:.2+rnd()*.02+lift*.3},t,t);};
for(let i=0;i<4;i++){ok.mark(true,t);feed(1,2500);ok.mark(false,t);feed(0,2500);}
ok.finishValidation();assert.equal(ok.canApply,true,'pas na aparte controle toepasbaar');
ok.tune(0,0);assert.equal(ok.canApply,false,'bijstellen vraagt nieuwe controle');
console.log('OK: rustmeting → training → voorstel (aan',p.activationThreshold.toFixed(2),'/ uit',p.releaseThreshold.toFixed(2)+') → aparte controle → pas dan toepasbaar; bijstellen maakt controle ongeldig.');
const weak=run(0);assert.throws(()=>weak.recommend(),/nauwelijks/,'zonder verschil geen voorstel');assert(weak.distribution(),'verdeling blijft zichtbaar bij weigering');
console.log('OK: zonder verschil tussen aanraking en rust wordt geen voorstel gemaakt; de verdeling blijft beschikbaar.');
for(const lift of [.02,.03,.05,.08]){const part=run(lift),d=part.distribution();if(d.touch20>d.idle95||d.touch50<=d.idle50)continue;
 const q=part.recommend();assert(part.overlap&&q.activationThreshold>q.releaseThreshold);assert(part.trainingRange.expectedMiss<1);
 console.log(`OK: gedeeltelijke overlap → compromisvoorstel (aan ${q.activationThreshold.toFixed(2)}, ±${Math.round(part.trainingRange.expectedMiss*100)}% gemist, ±${Math.round(part.trainingRange.expectedFalse*100)}% vals) en nog steeds controle vereist (${part.canApply}).`);break;}
const c=new CalibrationSession();c.start(base,'ctx',0);c.cancel();assert.equal(c.phase,'cancelled');assert.equal(c.canApply,false);
console.log('OK: stoppen laat niets toepasbaar. Uitsluitend gesimuleerde meetwaarden.');
// Ruimteprofielen: bewaren, bijwerken, overnemen van bestaande profielen, verwijderen. In-memory opslag.
const mem=new Map(),storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v))};
const cfg=defaultConfig();cfg.detection.threshold=187;
mem.set('end-experience-v3',JSON.stringify({saved:[{kind:'calibration',name:'Buda/Donker',createdAt:'2026-12-04T10:00:00Z',payload:{detection:cfg.detection,manualBaseline:{baseline:{concentration:{mean:1,deviation:.1},brightness:{mean:5,deviation:.2}}}}},{kind:'experience',name:'Demo2',payload:{}}]}));
let rooms=new RoomProfiles(storage);assert.equal(rooms.list.length,1,'alleen cameraprofielen worden overgenomen');assert.equal(rooms.list[0].name,'Buda/Donker (V3)');
assert.throws(()=>rooms.save('Zaal',{detection:cfg.detection,manualBaseline:null}),/kalibratie/,'zonder kalibratie niet bewaren');
const calibrated={detection:{...cfg.detection,threshold:150},manualBaseline:{baseline:{concentration:{mean:2,deviation:.3},brightness:{mean:9,deviation:.4}}}};
const first=rooms.save('Zaal · licht',calibrated,null,{source:'V1',method:'begeleide afstelling'});assert.equal(first.replaced,false);
calibrated.detection.threshold=160;const again=rooms.save('zaal · LICHT',calibrated,null,{source:'V2'});assert.equal(again.replaced,true,'zelfde naam werkt bij');assert.equal(rooms.list.length,2);
rooms=new RoomProfiles(storage);assert.equal(rooms.list.length,2,'opgeslagen en niet opnieuw overgenomen');assert.equal(rooms.find(again.entry.id).profile.detection.threshold,160);
assert(rooms.remove(again.entry.id));assert.equal(new RoomProfiles(storage).list.length,1,'verwijderen blijft bewaard');
assert.equal(JSON.parse(mem.get('end-experience-v3')).saved.length,2,'originele V3-opslag ongewijzigd');
console.log('OK: ruimteprofielen bewaren/bijwerken/herladen/verwijderen; bestaande V3-cameraprofielen eenmalig gekopieerd, origineel ongewijzigd; zonder kalibratie geen profiel.');
