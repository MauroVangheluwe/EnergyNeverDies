// Gedeelde bibliotheek met camera-afstellingen per ruimte/belichting voor V1, V2 en V3.
// Bewaart uitsluitend werkelijk ingestelde/gekalibreerde waarden; vult niets aan.
import {cameraProfile,snapshotCamera} from '../v2/camera-profiles.mjs';
export const ROOM_KEY='end-experience-room-profiles';
const copy=v=>structuredClone(v);
function read(storage,key){try{return JSON.parse(storage.getItem(key)||'null');}catch{return null;}}

export class RoomProfiles{
 constructor(storage=globalThis.localStorage){this.storage=storage;const data=read(storage,ROOM_KEY);this.items=Array.isArray(data?.items)?data.items:[];this.seeded=Boolean(data?.seeded);if(!this.seeded)this.seed();}
 // Eenmalig: bestaande V2/V3-cameraprofielen uit deze browser overnemen (kopie; de originelen blijven staan).
 seed(){for(const [key,label] of [['end-experience-v2','V2'],['end-experience-v3','V3']]){const data=read(this.storage,key);for(const p of data?.saved||[]){if(p.kind!=='calibration'||!p.payload?.detection)continue;try{this.items.push({id:crypto.randomUUID(),name:`${p.name} (${label})`,savedAt:p.createdAt||new Date().toISOString(),source:label,method:'bestaand profiel',profile:cameraProfile(p.payload,p.name)});}catch{}}}this.seeded=true;this.persist();}
 persist(){try{this.storage.setItem(ROOM_KEY,JSON.stringify({kind:'energy-room-profiles',schemaVersion:1,seeded:this.seeded,items:this.items}));return true;}catch{return false;}}
 get list(){return [...this.items].sort((a,b)=>a.name.localeCompare(b.name,'nl'));}
 find(id){return this.items.find(p=>p.id===id)||null;}
 save(name,config,track,{source,method}={}){
  name=String(name||'').trim();if(!name)throw Error('Geef de ruimte een naam, bijvoorbeeld "Buda · donker".');
  if(!config?.manualBaseline?.baseline)throw Error('Er is nog geen bewaarde kalibratie. Kalibreer eerst (huidige of begeleide methode).');
  const profile=snapshotCamera(config,track),existing=this.items.find(p=>p.name.toLowerCase()===name.toLowerCase());
  const entry={id:existing?.id||crypto.randomUUID(),name,savedAt:new Date().toISOString(),source:source||null,method:method||null,profile};
  if(existing)Object.assign(existing,entry);else this.items.push(entry);
  if(!this.persist())throw Error('Lokale opslag mislukt. De ruimte is niet bewaard.');
  return {entry,replaced:Boolean(existing)};
 }
 remove(id){const before=this.items.length;this.items=this.items.filter(p=>p.id!==id);if(this.items.length!==before)this.persist();return this.items.length!==before;}
 refresh(){const data=read(this.storage,ROOM_KEY);if(Array.isArray(data?.items))this.items=data.items;}
 static describe(p){const d=p.profile?.detection,exp=p.profile?.trackSettings?.exposureMode;return [p.source&&`bron ${p.source}`,p.method,d&&`pixeldrempel ${d.threshold}`,d&&`aanraken ${Number(d.activationThreshold).toFixed(2)}`,exp&&`belichting ${exp}`,`bewaard ${new Date(p.savedAt).toLocaleString('nl-BE')}`].filter(Boolean).join(' · ');}
 static copyProfile(p){return copy(p.profile);}
}
