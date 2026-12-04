import {DEFAULTS} from './model.mjs';
const TAU=Math.PI*2;
// Kleine coherente value-noise, lokaal en zonder library.
function noise(x,y){
 const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
 const hash=(a,b)=>{const n=Math.sin(a*127.1+b*311.7)*43758.5453;return n-Math.floor(n);};
 const a=hash(ix,iy),b=hash(ix+1,iy),c=hash(ix,iy+1),d=hash(ix+1,iy+1);
 return ((a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v)*2-1;
}
// Eén Canvas-renderer; scènes delen animatiecode, elke scène behoudt eigen trails.
export class EnergyEngine{
 constructor(canvas){this.canvas=canvas;canvas.width=1920;canvas.height=1080;this.ctx=canvas.getContext('2d',{alpha:false});this.layers=new Map();this.pulses=[];}
 reset(){this.layers.clear();this.pulses=[];}
 pulse(strength=1){this.pulses.push({age:0,strength:Math.min(5,strength)});if(this.pulses.length>40)this.pulses.shift();}
 layer(key){if(!this.layers.has(key)){const canvas=document.createElement('canvas');canvas.width=1920;canvas.height=1080;this.layers.set(key,{canvas,ctx:canvas.getContext('2d'),points:[],phase:0});}return this.layers.get(key);}
 render(dt,scenes,config,mods={},interaction={active:false,mode:'pulse'}){
  const ctx=this.ctx;ctx.globalCompositeOperation='source-over';ctx.fillStyle='#000';ctx.fillRect(0,0,1920,1080);ctx.globalCompositeOperation='lighter';
  this.pulses=this.pulses.filter(p=>(p.age+=dt)<2.5);
  const live=new Set();
  for(const scene of scenes){const key=scene.id||'live';live.add(key);const layer=this.layer(key);const cfg={...DEFAULTS,...config,...scene.config,type:scene.type||config.type,experiment:scene.experiment||config.experiment};
   cfg.speed*=1+(mods.speed||0);cfg.size*=1+(mods.size||0);cfg.intensity=Math.min(5,cfg.intensity*(1+(mods.intensity||0)));cfg.turbulence+=mods.turbulence||0;cfg.count=Math.min(2500,Math.round(cfg.count*(1+(mods.density||0))));
   if(interaction.active&&interaction.mode==='intensity')cfg.intensity*=2;
   if(interaction.active&&['attract','repel','spread'].includes(interaction.mode))cfg.force=interaction.mode;
   const fresh=!layer.drawn;layer.phase=Number.isFinite(scene.time)?scene.time*cfg.speed:layer.phase+dt*cfg.speed;if(dt>0||fresh){this.draw(layer,dt,cfg);layer.drawn=true;}
   ctx.save();ctx.globalAlpha=scene.weight??1;if(cfg.mirror){ctx.translate(1920,0);ctx.scale(-1,1);}ctx.drawImage(layer.canvas,0,0);ctx.restore();
  }
  for(const key of this.layers.keys())if(!live.has(key))this.layers.delete(key);
 }
 draw(layer,dt,c){const ctx=layer.ctx,w=1920,h=1080,t=layer.phase;
  ctx.globalCompositeOperation='source-over';ctx.fillStyle=`rgba(0,0,0,${Math.max(.025,1-c.trails)})`;ctx.fillRect(0,0,w,h);ctx.globalCompositeOperation='lighter';ctx.strokeStyle=c.color;ctx.fillStyle=c.color;ctx.lineWidth=c.size;ctx.globalAlpha=Math.min(1,c.intensity*.55);
  const sources=c.sources.length?c.sources:[{x:.5,y:.5}];
  const stroke=(x,y,nx,ny)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(nx,ny);ctx.stroke();if(c.symmetry){ctx.beginPath();ctx.moveTo(w-x,y);ctx.lineTo(w-nx,ny);ctx.stroke();}};
  if(c.type==='particles'||c.type==='flows'){
   const n=Math.max(10,c.count);while(layer.points.length<n)layer.points.push({x:Math.random()*w,y:Math.random()*h,life:Math.random(),seed:Math.random()*TAU});layer.points.length=n;
   for(let i=0;i<n;i++){const p=layer.points[i],src=sources[i%sources.length],sx=src.x*w,sy=src.y*h,dx=sx-p.x,dy=sy-p.y,dist=Math.hypot(dx,dy)||1;let angle=c.direction*Math.PI/180,vx=Math.cos(angle),vy=Math.sin(angle);
    const field=Math.sin(p.x*.003+t*.24)+Math.cos(p.y*.004-t*.19)+Math.sin((p.x+p.y)*.002+t*.12);
    if(c.type==='flows'){angle+=field*c.turbulence;vx=Math.cos(angle);vy=Math.sin(angle);
     if(c.experiment==='lines'){vx+=Math.cos(p.y*.007+t)*.8;vy+=Math.sin(p.x*.004+t)*.8;}
     if(c.experiment==='branches'){angle=Math.round(field*3)/3*3+c.direction*Math.PI/180;vx=Math.cos(angle);vy=Math.sin(angle);}
     if(c.experiment==='between'){const dest=sources[(i+1)%sources.length],ddx=dest.x*w-p.x,ddy=dest.y*h-p.y,dd=Math.hypot(ddx,ddy)||1;vx=ddx/dd+Math.cos(field*3)*c.turbulence*.35;vy=ddy/dd+Math.sin(field*3)*c.turbulence*.35;if(dd<15){p.x=sx;p.y=sy;}}
    }else{vx=Math.cos(p.seed+field*c.turbulence);vy=Math.sin(p.seed+field*c.turbulence);if(c.experiment==='organic'){vx=Math.cos(field*3);vy=Math.sin(field*3);}}
    const force=c.force||(c.experiment==='attract'?'attract':c.experiment==='repel'?'repel':null);
    if(force){const sign=force==='attract'?1:-1;vx=dx/dist*sign+vx*.25;vy=dy/dist*sign+vy*.25;if(force==='attract'&&dist<12){vx=-dy/dist;vy=dx/dist;}}
    let boost=0;for(const pulse of this.pulses){const ring=pulse.age*650;if(Math.abs(dist-ring)<100){boost+=pulse.strength*4;vx-=dx/dist*pulse.strength;vy-=dy/dist*pulse.strength;}}
    const speed=(c.type==='flows'?95:45)*c.speed*(1+boost),oldX=p.x,oldY=p.y;p.x+=vx*speed*dt;p.y+=vy*speed*dt;p.life+=dt*c.speed;
    if(p.x<0||p.x>w||p.y<0||p.y>h){p.x=(p.x+w)%w;p.y=(p.y+h)%h;continue;}
    if(c.type==='flows'){ctx.globalAlpha=Math.min(1,c.intensity*(c.experiment==='pulses'?.12+.75*Math.max(0,Math.sin(p.life*4+i*.04)):.45));stroke(oldX,oldY,p.x,p.y);}
    else{ctx.beginPath();ctx.arc(p.x,p.y,c.size*(1+boost*.15),0,TAU);ctx.fill();if(c.symmetry){ctx.beginPath();ctx.arc(w-p.x,p.y,c.size,0,TAU);ctx.fill();}}
   }
  }else{
   const rings=Math.max(5,Math.min(65,Math.round(c.count/30)));
   for(const src of sources)for(let j=0;j<rings;j++){const radius=30+j*7;const path=[];ctx.beginPath();for(let i=0;i<=200;i++){const a=i/200*TAU;let wave=noise(Math.cos(a)*2+t*.25,Math.sin(a)*2-t*.18)*2+Math.sin(a*3+t)*.4;let r=radius;
     if(c.experiment==='breath')r*=1+.22*Math.sin(t*.8);
     else if(c.experiment==='growth')r*=.35+1.1*(.5+.5*Math.sin(t*.35));
     else if(c.experiment==='fluid')wave+=Math.sin(a*2+Math.sin(t))*1.5;
     else if(c.experiment==='distort')wave+=Math.sin(a*9+t*2)*.7;
     r+=wave*(12+c.turbulence*15);for(const p of this.pulses)r+=Math.sin(a*4-p.age*5)*p.strength*20*Math.exp(-p.age*2);
     const x=src.x*w+Math.cos(a)*r,y=src.y*h+Math.sin(a)*r*.85;
     path.push([x,y]);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }ctx.closePath();ctx.stroke();if(c.symmetry){ctx.beginPath();path.forEach(([x,y],i)=>{if(i===0)ctx.moveTo(w-x,y);else ctx.lineTo(w-x,y);});ctx.closePath();ctx.stroke();}}
  }
  ctx.globalAlpha=Math.min(1,c.intensity*.5);for(const pulse of this.pulses)for(const src of sources){ctx.globalAlpha=Math.min(1,(1-pulse.age/2.5)*c.intensity*.5);ctx.beginPath();ctx.arc(src.x*w,src.y*h,pulse.age*400+5,0,TAU);ctx.stroke();}ctx.globalAlpha=1;
 }
}
