import {NUMERIC} from './model.mjs';

// Lees uitsluitend de werkelijk berekende modulatiestatus; voer geen tweede analyse uit.
export function describeMapping({config,layer,mapping:m,sample,modulation,states}){
  const raw=['peak','onset'].includes(m.source)?modulation.pulses[m.source]:(sample.values?.[m.source]??null);
  const format=v=>Number.isFinite(v)?v.toFixed(3):'—';
  const state=states.find(s=>s.layer.id===layer.id);
  let reason='';
  if(!m.enabled)reason='Koppeling uit';
  else if(!layer.audio)reason='Audio van deze laag staat uit';
  else if(config.compatibility!=='v1'&&config.audioEnabled===false)reason='Globale audio-reactiviteit staat uit';
  else if(config.compatibility!=='v1'&&config.audioGain===0)reason='Globale audio-invloed staat op 0';
  else if(!layer.visible)reason='Laag verborgen';
  else if(config.solo&&config.solo!==layer.id)reason='Een andere laag staat op Solo';
  const enabled=!reason;
  const contribution=enabled?modulation.filtered.get(layer.id+':audio:'+m.id):null;
  const final=state?.layer[m.target],range=NUMERIC[m.target];
  if(!reason&&!sample.playing)reason='Audio gepauzeerd; bronwaarde blijft op de afspeelpositie staan';
  else if(!reason&&Number.isFinite(raw)&&raw<=m.threshold&&!m.invert)reason='Audiowaarde op of onder de drempel';
  else if(!reason&&range&&Number.isFinite(final)&&((contribution>0&&final>=range[1]-.00001)||(contribution<0&&final<=range[0]+.00001)))reason='Eindwaarde bereikt de parametergrens';
  else if(!reason&&!state)reason='Laag levert geen zichtbaar renderbeeld op dit moment';
  const result=typeof final==='string'?final:format(final);
  return `${m.source} → ${m.target}: bron ${format(raw)} · bijdrage ${format(contribution)} · eindwaarde ${result}${reason?' · '+reason:''}`;
}
