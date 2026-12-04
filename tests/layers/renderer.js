import {vertex,fragment as original} from '../experience/shaders.mjs';
import {EFFECTS,QUALITIES,BLENDS,COLOR_MODES,REACTIONS} from './model.mjs';
// Hergebruik de zes originele effectfuncties; alleen de laaguitvoer is nieuw.
const layerFragment=original.slice(0,original.indexOf('void main()'))+`
uniform vec3 uColorB,uColorC;
uniform vec4 uLayer; // size, spread, opacity, direction
uniform vec4 uStyle; // color mode, audio color, deformation, interaction strength
uniform float uLayerReaction;
uniform vec2 uMotion; // evolution, rhythmic emphasis
float energyField(vec2 p,float t){
 vec2 flow=vec2(fbm(p*1.3+vec2(t*.15,-t*.09)),fbm(p*1.5+vec2(-t*.11,t*.12)));
 float cloud=fbm(p*1.7+(flow-.5)*(1.5+uState.y+uEnergy.y*.5)+t*.045);
 return pow(smoothstep(.22,.78,cloud),1.7)*(.3+.7*fbm(p*3.-t*.07));
}
float energyParticles(vec2 p,float t){float value=0.;for(int i=0;i<36;i++){
 float k=float(i),seed=hash(vec2(k,8.));vec2 anchor=vec2(hash(vec2(k,2.))*4.-2.,hash(vec2(k,5.))*2.4-1.2);
 vec2 drift=vec2(sin(t*(.18+seed*.12)+k*2.),cos(t*(.13+seed*.1)+k))*(.2+uState.y*.22);
 vec2 d=p-anchor-drift;float radius=.014+.018*hash(vec2(k,9.));
 float core=exp(-dot(d,d)/(radius*radius));float halo=exp(-dot(d,d)/(radius*radius*14.));
 float alive=.35+.65*pow(.5+.5*sin(t*.4+k),2.);
 value+=(core+halo*.22)*alive*step(seed,clamp(uState.z,.1,1.));}return value;
}
void main(){
 vec2 uv=vUV;vec2 p=(uv-.5)*vec2(uResolution.x/uResolution.y*2.,2.);
 float local=exp(-dot(p,p)*.65),contact=uStyle.w;
 float angle=uLayer.w;
 p=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*p;
 p/=max(.3,uLayer.x*uLayer.y);
 if(uLayerReaction>.5&&uLayerReaction<1.5)p+=vec2(sin(p.y*2.+uTime*.4),cos(p.x*2.-uTime*.35))*contact*.3*local;
 if(uLayerReaction>1.5&&uLayerReaction<2.5)p*=1.+contact*.35*local;
 if(uLayerReaction>2.5&&uLayerReaction<3.5)p*=1.-contact*.25*local;
 if((uLayerReaction>4.5&&uLayerReaction<5.5)||uLayerReaction>8.5)p+=vec2(sin(p.y*3.+uTime),cos(p.x*3.-uTime))*.35*contact*local;
 p+=(vec2(fbm(p*2.+uTime*.08),fbm(p*2.-uTime*.06))-.5)*uStyle.z*.7;
 float evolve=uMotion.x;vec2 q=p+(vec2(sin(p.y*1.7+uTime*.25),cos(p.x*1.6-uTime*.19)))*evolve*.35;
 float field=0.;float e;
 if(uMode>5.5){
  if(uMode<6.5)e=energyField(q,uTime)*1.5;
  else if(uMode<7.5)e=energyParticles(q,uTime);
  else e=energyField(q*.65,uTime*.7)*(.6+.4*sin(uTime*.4+fbm(q)*3.));
 }else{e=effect(q,uMode,uTime);if(evolve>.01&&uMode>4.5){field=energyField(q,uTime);float morph=.5+.5*sin(uTime*.38+q.x*.4);e=mix(e*.35,field*1.5,morph*evolve);}}
 e*=uEnergy.x;
 if(uLayerReaction>8.5){e+=contact*energyField(q,uTime)*.65*local;e*=1.+contact*.35;}
 e*=1.+uMotion.y*.35;
 if(uLayerReaction>6.5&&uLayerReaction<7.5)e*=1.+contact*.9;
 float f=0.;
 if(uStyle.x>.5&&uStyle.x<1.5)f=fract(fbm(p*2.)*2.+p.x*.15);
 else if(uStyle.x>1.5&&uStyle.x<2.5)f=clamp(uv.x*.7+uv.y*.3,0.,1.);
 else if(uStyle.x>2.5&&uStyle.x<3.5)f=.5+.5*sin(uTime*.13+uv.x*2.);
 else if(uStyle.x>3.5)f=clamp(uStyle.y,0.,1.);
 vec3 tint=uColor;
 if(uStyle.x>.5)tint=f<.5?mix(uColor,uColorB,f*2.):mix(uColorB,uColorC,(f-.5)*2.);
 if((uLayerReaction>5.5&&uLayerReaction<6.5)||uLayerReaction>8.5)tint=mix(tint,uColorB,clamp(contact,0.,1.));
 // Geen witte highlight toevoegen: tint en emissie blijven gescheiden.
 vec3 rgb=tint*(1.-exp(-max(0.,e)*1.8));
 float alpha=uLayer.z*clamp(e*2.5,0.,1.);
 if(uLayerReaction>7.5&&uLayerReaction<8.5)alpha*=clamp(contact,0.,1.);
 gl_FragColor=vec4(rgb,alpha);
}`;
const compositeFragment=`precision highp float;varying vec2 vUV;uniform sampler2D uBack,uFront;uniform float uBlend;
void main(){vec4 s=texture2D(uFront,vUV);vec3 d=texture2D(uBack,vUV).rgb;vec3 c;
 if(uBlend<.5)c=mix(d,s.rgb,s.a);
 else if(uBlend<1.5)c=min(vec3(1.),d+s.rgb*s.a);
 else if(uBlend<2.5)c=1.-(1.-d)*(1.-s.rgb*s.a);
 else c=mix(d,max(d,s.rgb),s.a);
 gl_FragColor=vec4(c,1.);}`;
const copyFragment=`precision highp float;varying vec2 vUV;uniform sampler2D uImage;void main(){gl_FragColor=texture2D(uImage,vUV);}`;
export class LayerRenderer{
 constructor(canvas,onError=()=>{}){this.canvas=canvas;this.onError=onError;this.gl=canvas.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});if(!this.gl)throw Error('WebGL is niet beschikbaar.');this.targets=[];this.init();canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true;onError('WebGL-context verloren. Herlaad om opnieuw te testen.');});canvas.addEventListener('webglcontextrestored',()=>{try{this.targets=[];this.init();this.lost=false;}catch(e){onError(e.message);}});}
 program(source,names){const gl=this.gl,compile=(type,text)=>{const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const e=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(e);}return s;};const v=compile(gl.VERTEX_SHADER,vertex),f=compile(gl.FRAGMENT_SHADER,source),p=gl.createProgram();gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return {p,position:gl.getAttribLocation(p,'aPosition'),u:Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(p,'u'+n)]))};}
 init(){const gl=this.gl;this.layer=this.program(layerFragment,['Resolution','Time','Mode','State','Energy','Color','ColorB','ColorC','Layer','Style','LayerReaction','Source','Reaction','Motion']);this.composite=this.program(compositeFragment,['Back','Front','Blend']);this.copy=this.program(copyFragment,['Image']);this.quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);gl.disable(gl.BLEND);}
 use(p){const gl=this.gl;gl.useProgram(p.p);gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);gl.enableVertexAttribArray(p.position);gl.vertexAttribPointer(p.position,2,gl.FLOAT,false,0,0);}
 resize(quality){const [w,h]=QUALITIES[quality]||QUALITIES.medium;if(this.canvas.width===w&&this.canvas.height===h&&this.targets.length)return;const gl=this.gl;for(const t of this.targets){gl.deleteTexture(t.texture);gl.deleteFramebuffer(t.fbo);}this.canvas.width=w;this.canvas.height=h;this.targets=Array.from({length:3},()=>{const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);const fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Renderbuffer kon niet worden gemaakt.');return {texture,fbo};});gl.bindFramebuffer(gl.FRAMEBUFFER,null);}
 texture(unit,tex,location){const gl=this.gl;gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(location,unit);}
 drawLayer(state){const gl=this.gl,{layer:l,time,mod:m,contact,presence=1}=state,p=this.layer,u=p.u;this.use(p);gl.uniform2f(u.Resolution,this.canvas.width,this.canvas.height);gl.uniform1f(u.Time,time+(l.phaseOffset||0));gl.uniform1f(u.Mode,EFFECTS.indexOf(l.type));gl.uniform1f(u.Reaction,2);gl.uniform2f(u.Source,.5,.5);
 const rgb=hex=>hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255);gl.uniform3f(u.Color,...rgb(l.color));gl.uniform3f(u.ColorB,...rgb(l.colors[1]));gl.uniform3f(u.ColorC,...rgb(l.colors[2]));
 gl.uniform4f(u.State,l.speed+(m.speed||0),l.turbulence+(m.warp||0),Math.min(1.7,l.density+(m.density||0)),l.size+(m.growth||0));
 gl.uniform4f(u.Energy,l.intensity+(m.light||0)*.4,.4+(m.branch||0)+(['branch','energy'].includes(l.reaction)?contact:0),l.deformation+(m.transform||0),0);
 gl.uniform4f(u.Layer,l.size+(m.growth||0)*.25,l.spread+(m.spread||0)*.3,l.opacity*presence,l.direction+(m.direction||0));
 gl.uniform4f(u.Style,COLOR_MODES.indexOf(l.colorMode),m.color||0,l.deformation+(m.transform||0)*.4,contact);gl.uniform2f(u.Motion,l.evolution||0,Math.min(2,(m.branch||0)+(m.light||0)));gl.uniform1f(u.LayerReaction,REACTIONS.indexOf(l.reaction));gl.drawArrays(gl.TRIANGLES,0,6);}
 render(states,quality){if(this.lost)return;this.resize(quality);const gl=this.gl;gl.viewport(0,0,this.canvas.width,this.canvas.height);let back=1,front=2;gl.bindFramebuffer(gl.FRAMEBUFFER,this.targets[back].fbo);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);
 this.lastDrawn=[];
 for(const state of states){gl.bindFramebuffer(gl.FRAMEBUFFER,this.targets[0].fbo);this.drawLayer(state);gl.bindFramebuffer(gl.FRAMEBUFFER,this.targets[front].fbo);this.use(this.composite);this.texture(0,this.targets[back].texture,this.composite.u.Back);this.texture(1,this.targets[0].texture,this.composite.u.Front);gl.uniform1f(this.composite.u.Blend,BLENDS.indexOf(state.layer.blend));gl.drawArrays(gl.TRIANGLES,0,6);[back,front]=[front,back];this.lastDrawn.push(state.layer.id);}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);this.use(this.copy);this.texture(0,this.targets[back].texture,this.copy.u.Image);gl.drawArrays(gl.TRIANGLES,0,6);this.activeLayerCount=states.length;}
 dispose(){const gl=this.gl;for(const t of this.targets){gl.deleteTexture(t.texture);gl.deleteFramebuffer(t.fbo);}for(const p of [this.layer,this.composite,this.copy])gl.deleteProgram(p.p);gl.deleteBuffer(this.quad);}
}
