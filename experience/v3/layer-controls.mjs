import {mapping,NUMERIC} from '../v1/model.mjs';

export const VISUAL_CHOICES=[['field','Energieveld'],['particles','Particles'],['glow','Gloed'],['filaments','Lichtstralen'],['fluid','Vloeibaar'],['living','Organisch'],['waves','Golven'],['transform','Transformatie'],['trails','Lichtsporen']].map(([value,label])=>({value,label}));
export const SOURCE_CHOICES=[['original','Oorspronkelijke koppelingen'],['off','Geen audiokoppeling'],['amplitude','Geluidssterkte'],['bass','Bass · lage tonen'],['mid','Middentonen'],['treble','Hoge tonen'],['spectralFlux','Geluidsverandering'],['rhythm','Ritmische impulsen'],['peak','Peaks'],['onset','Geluidsaanzetten']].map(([value,label])=>({value,label}));
export const TARGET_CHOICES=[['intensity','Intensiteit'],['opacity','Zichtbaarheid'],['size','Grootte'],['deformation','Vervorming'],['speed','Snelheid']].map(([value,label])=>({value,label}));
const fields=['opacity','intensity','size','speed'];
const has=(items,value)=>items.some(x=>x.value===value);
export function cleanLayerEdits(value,layers){
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Ongeldige laaginstellingen.');
  const out={};
  for(const layer of layers){const edit=value[layer.id];if(edit===undefined)continue;if(!edit||typeof edit!=='object'||Array.isArray(edit))throw Error('Ongeldige laaginstelling.');const next={};
    if(edit.type!==undefined){if(!has(VISUAL_CHOICES,edit.type))throw Error('Onbekende visual.');next.type=edit.type;}
    if(edit.visible!==undefined){if(typeof edit.visible!=='boolean')throw Error('Ongeldige zichtbaarheid.');next.visible=edit.visible;}
    if(edit.color!==undefined){if(typeof edit.color!=='string'||!/^#[a-f\d]{6}$/i.test(edit.color))throw Error('Ongeldige laagkleur.');next.color=edit.color;}
    for(const key of fields)if(edit[key]!==undefined){if(!Number.isFinite(edit[key]))throw Error('Ongeldige laagwaarde.');next[key]=Math.max(NUMERIC[key][0],Math.min(NUMERIC[key][1],edit[key]));}
    if(edit.source!==undefined){if(!has(SOURCE_CHOICES,edit.source))throw Error('Onbekende audiobron.');next.source=edit.source;}
    if(edit.target!==undefined){if(!has(TARGET_CHOICES,edit.target))throw Error('Onbekende audioparameter.');next.target=edit.target;}
    if(edit.amount!==undefined){if(!Number.isFinite(edit.amount))throw Error('Ongeldige audio-invloed.');next.amount=Math.max(0,Math.min(3,edit.amount));}
    out[layer.id]=next;
  }return out;
}
export function applyLayerEdits(renderConfig){
  const edits=cleanLayerEdits(renderConfig._v3.layerEdits||{},renderConfig.layers);
  for(const layer of renderConfig.layers){const edit=edits[layer.id];if(!edit)continue;
    for(const key of ['type','visible',...fields])if(Object.hasOwn(edit,key))layer[key]=edit[key];
    const overridden=new Set(fields.filter(key=>Object.hasOwn(edit,key)));
    if(edit.color){layer.color=edit.color;layer.colors[0]=edit.color;layer.colorMode='fixed';overridden.add('color');}
    layer.keyframes=layer.keyframes.filter(k=>!overridden.has(k.param));
    if(edit.source==='off')layer.audio=false;
    else if(edit.source&&edit.source!=='original'){
      const source=edit.source,target=edit.target||'intensity',amount=edit.amount??1;
      const gain=({treble:180,spectralFlux:12,rhythm:3,peak:5,onset:8})[source]||4;
      layer.audio=true;layer.mappings=[{...mapping(source,target),id:'v3-simple-'+layer.id+'-'+source+'-'+target,gain:gain*amount,max:target==='deformation'?.8:1,smoothing:80,attack:60,release:300}];
    }
  }return renderConfig;
}
export function resetLayerEdits(config,id){
  if(!config._v3.layerEdits)return;
  delete config._v3.layerEdits[id];
  if(!Object.keys(config._v3.layerEdits).length)delete config._v3.layerEdits;
}

export function renderLayerControls({root,config,selected,onSelect,select,input,grid,row,note,button,save,rerender}){
  const layer=config.layers.find(l=>l.id===selected)||config.layers[0];
  const get=()=>config._v3.layerEdits?.[layer.id]||{};
  const set=(key,value)=>{config._v3.layerEdits||={};config._v3.layerEdits[layer.id]={...get(),[key]:value};};
  select('Laag',layer.id,config.layers.map(l=>({value:l.id,label:l.name})),onSelect,row(root));
  const edit=get(),visual=grid(root),isCamera=layer.type==='webcam';
  input('Zichtbaar',edit.visible??layer.visible,v=>set('visible',v),visual,{type:'checkbox'});
  if(!isCamera)select('Visual',edit.type||layer.type,VISUAL_CHOICES,v=>set('type',v),visual);
  input('Kleur',edit.color||layer.color,v=>set('color',v),visual,{type:'color'});
  for(const [key,text] of [['opacity','Zichtbaarheid'],['intensity','Intensiteit'],['size','Grootte'],['speed','Snelheid']]){
    input(text,edit[key]??layer[key],v=>set(key,v),visual,{min:NUMERIC[key][0],max:NUMERIC[key][1],step:.01,type:'range'});
  }
  const audio=grid(root),source=edit.source||'original';
  select('Reageert op',source,SOURCE_CHOICES,v=>{set('source',v);save();rerender();},audio);
  if(!['original','off'].includes(source)){
    select('Verandert',edit.target||'intensity',TARGET_CHOICES,v=>set('target',v),audio);
    input('Audio-invloed',edit.amount??1,v=>set('amount',v),audio,{min:0,max:3,step:.05,type:'range',unit:' ×'});
  }
  const live=document.createElement('output');live.className='v3-layer-signal';live.textContent='Start Play om de audioreactie te volgen.';root.append(live);
  note('Audiobronnen zijn frequenties en meetwaarden uit Breath, geen afzonderlijke instrumenttracks. Een eenvoudige koppeling vervangt alleen voor deze laag de oorspronkelijke audiokoppelingen. Handmatige laagwaarden krijgen voorrang op hun tijdlijnwaarden.',root);
  root.append(button('Laag herstellen',()=>{resetLayerEdits(config,layer.id);save();rerender();},'subtle'));
  return {layer,element:live};
}

export function updateLayerSignal(view,{sample,states,work,modulation}){
  if(!view?.element.isConnected)return;
  const layer=work.layers.find(l=>l.id===view.layer.id),state=states.find(s=>s.layer.id===view.layer.id);
  const edit=work._v3.layerEdits?.[view.layer.id],source=edit?.source||'original';
  if(!layer.visible){view.element.textContent='Deze laag is verborgen.';return;}
  if(work.solo&&work.solo!==layer.id){view.element.textContent='Een andere laag staat op Solo.';return;}
  if(source==='off'||source==='original'&&!layer.audio){view.element.textContent='Audiokoppeling uit voor deze laag.';return;}
  if(source==='original'){view.element.textContent='Oorspronkelijk · '+layer.mappings.filter(m=>m.enabled).map(m=>m.source+' → '+m.target).join(' · ')+(sample.playing?'':' · audio gepauzeerd');return;}
  const m=layer.mappings[0],raw=['peak','onset'].includes(source)?modulation.pulses[source]:sample.values?.[source];
  const contribution=modulation.filtered.get(layer.id+':audio:'+m.id),end=state?.layer[m.target];
  const n=v=>Number.isFinite(v)?v.toFixed(2):'—',limit=NUMERIC[m.target];
  const capped=Number.isFinite(end)&&contribution>0&&end>=limit[1]-.00001;
  view.element.textContent=`${sample.playing?'Live':'Audio gepauzeerd'} · ${source} ${n(raw)} · bijdrage +${n(contribution)} · ${m.target} ${n(end)}${capped?' · maximum bereikt: verlaag de basiswaarde':''}`;
}
