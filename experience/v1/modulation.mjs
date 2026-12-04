import {triggerValue} from './trigger.mjs';
import {clamp,clone} from './utils.mjs';
import {mixColor} from './colors.mjs';
import {timelineValue} from './timeline.mjs';
import {NUMERIC} from './model.mjs';
export class Modulation{
 constructor(){this.reset();}reset(){this.filtered=new Map();this.pulses={peak:0,onset:0};this.phases=new Map();this.contact=false;this.edges={touch:0,release:0,move:0};this.time=0;}
 update(config,sample,dt,interaction){this.time+=dt;for(const key of ['peak','onset']){this.pulses[key]*=Math.exp(-dt*5);for(const e of sample.events||[])if(e[key+'Detected'])this.pulses[key]=Math.max(this.pulses[key],e[key]||0);}if(interaction.active!==this.contact){this.edges[interaction.active?'touch':'release']=this.time;this.contact=interaction.active;}if(interaction.moved)this.edges.move=this.time;
 const result=[];for(const original of config.layers){if(!original.visible||(config.solo&&config.solo!==original.id))continue;const l=clone(original),add={};
 if(l.timeline)for(const param of ['color',...Object.keys(NUMERIC)])l[param]=timelineValue(l.keyframes,param,sample.time,l[param]);
 if(l.audio)for(const m of l.mappings){if(!m.enabled)continue;const raw=['peak','onset'].includes(m.source)?this.pulses[m.source]:sample.values?.[m.source]||0;let v=clamp((raw-m.threshold)*m.gain);if(m.invert)v=1-v;v=m.min+(m.max-m.min)*v;const key=l.id+':audio:'+m.id,old=this.filtered.get(key)||0,tau=Math.max(m.smoothing,v>old?m.attack:m.release);const next=old+(v-old)*(tau>0?1-Math.exp(-dt*1000/tau):1);this.filtered.set(key,next);add[m.target]=(add[m.target]||0)+next;}
 if(l.interaction)for(const t of l.triggers){if(!t.enabled)continue;const value=triggerValue(t,{time:this.time,edges:this.edges},l.id+':trigger:'+t.id,this.filtered,dt,interaction,config.triggerIntensity);if(t.target==='color')l.color=mixColor(l.color,t.color,value);else add[t.target]=(add[t.target]||0)+value;}
 if(add.color)l.color=mixColor(l.color,l.colors[1],add.color);for(const [k,[min,max]] of Object.entries(NUMERIC))l[k]=clamp(l[k]+(add[k]||0),min,max);l._attract=add.attract||0;l._repel=add.repel||0;l._branch=add.branch||0;
 let phase=this.phases.get(l.id)||0;phase+=dt*l.speed*(sample.playing===false?0:1);this.phases.set(l.id,phase);if(l.opacity>.001)result.push({layer:l,time:phase,mod:{branch:l._branch},presence:1,contact:0});}return result;
 }
}
