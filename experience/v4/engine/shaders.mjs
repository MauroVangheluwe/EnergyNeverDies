// V4-shaders. De energiefuncties (noise, fbm, energyField, levende cellen, filaments, particles)
// komen uit tests/experience/shaders.mjs en tests/layers/renderer.js en zijn hier samengebracht
// in één scène-shader, zodat elk frame één keer per pixel gerekend wordt in plaats van per laag.

export const vertex = `attribute vec2 aPosition;varying vec2 vUV;void main(){vUV=aPosition*.5+.5;gl_Position=vec4(aPosition,0.,1.);}`;

const common = `precision highp float;
varying vec2 vUV;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=mat2(1.6,-1.2,1.2,1.6)*p+3.1;a*=.5;}return v;}
float fbm3(vec2 p){float v=0.,a=.5;for(int i=0;i<3;i++){v+=a*noise(p);p=mat2(1.6,-1.2,1.2,1.6)*p+3.1;a*=.5;}return v;}
`;

// ---- Sparks: kleine energiedeeltjes met lichtsporen (eigen buffer, halve resolutie) ----
export const sparksFragment = common + `
uniform sampler2D uPrev;
uniform vec2 uAspect;          // x = breedte/hoogte van de scène
uniform float uTime,uDensity,uFlash,uFlux,uDecay,uSpeed,uHuman,uSeed,uPx;
uniform vec2 uHumanPos;
uniform vec4 uFing[8];uniform vec4 uEvt[8];uniform vec4 uEvtD[8];uniform float uFingN,uEvtN; // gebaren (extra effecten)
void main(){
 vec2 p=(vUV-.5)*vec2(uAspect.x*2.,2.);
 float e=0.;float near=0.;
 for(int i=0;i<48;i++){
  float k=float(i),seed=hash(vec2(k,8.));
  float alive=step(seed,uDensity);
  if(alive<.5)continue;
  vec2 anchor=vec2(hash(vec2(k,2.))*2.-1.,hash(vec2(k,5.))*2.-1.)*vec2(uAspect.x*.95,.9);
  float t=uTime*(.25+seed*.25);
  vec2 drift=vec2(sin(t*.7+k*2.1)+.5*sin(t*1.3+k),cos(t*.6+k)+.5*cos(t*1.1+k*1.7))*(.18+.12*uSpeed);
  vec2 pos=anchor+drift;
  vec2 toH=uHumanPos-pos;pos+=toH*uHuman*.35*exp(-dot(toH,toH)*.35);
  // C · windstoot: vonken in de buurt worden in de veegrichting meegeblazen en drijven daarna terug.
  // D · ontlading: vonken spatten weg van het punt waar losgelaten werd.
  for(int j=0;j<8;j++){
   if(float(j)>=uEvtN)break;
   vec4 ev=uEvt[j];vec4 ed=uEvtD[j];
   vec2 ep=(ev.xy-.5)*vec2(uAspect.x*2.,2.);vec2 de=pos-ep;float d2=dot(de,de);
   float env=smoothstep(0.,.18,ev.z)*exp(-ev.z/1.1);
   if(ev.w>1.5&&ev.w<2.5)pos+=ed.xy*ed.z*env*.9*exp(-d2*.7);
   if(ev.w>2.5)pos+=de/max(sqrt(d2),.05)*ed.z*env*.7*exp(-d2*.5);
  }
  vec2 d=p-pos;float r=max(.013+.012*hash(vec2(k,9.)),1.8*uPx); // nooit kleiner dan ~2 pixels
  float pulse=.55+.45*pow(.5+.5*sin(uTime*.9+k*1.7),2.);
  float core=exp(-dot(d,d)/(r*r))*(1.+uFlash*1.2*hash(vec2(k,uSeed)));
  float halo=exp(-dot(d,d)/(r*r*7.))*.16;
  float v=(core+halo)*pulse*(.55+.6*uFlux);
  e+=v;near+=v*uHuman*exp(-dot(toH,toH)*.35);
 }
 // Opslag geschaald ×0,25 zodat ook 8-bit buffers werken; kleine aftrek voorkomt blijvende restgloed.
 vec2 prev=texture2D(uPrev,vUV).rg*4.;
 vec2 v=max(vec2(0.),prev*uDecay-.012)+vec2(e,near);
 gl_FragColor=vec4(clamp(v*.25,0.,1.),0.,1.); // r = energie, g = menselijk aandeel
}`;

// ---- Scène: Ambient Field + Flow + Electric + Sparks + Human Energy ----
export const sceneFragment = common + `
uniform sampler2D uSparks;
uniform vec2 uAspect;
uniform float uTime,uFade,uBrightness,uIntensity,uMinLight;
uniform float uAmbient,uFlow,uElectric,uSparksW;
uniform float uTemp,uTurb,uSub,uBass,uMid,uOnset,uFlux;
uniform vec3 uBlue,uOrange,uYellow,uWhite;
uniform float uHuman,uDeform;uniform vec2 uHumanPos;
uniform sampler2D uRaysA,uRaysB;            // stralen uit de plasmabol (vorige en nieuwste camerabeeld)
uniform float uRaysMix,uRays,uRaysSize,uRaysMirror;
uniform sampler2D uTrails;uniform float uTrailsW;  // lichtsporen van telefoons
uniform sampler2D uDir;uniform float uTrailMode;  // modus 1 = stroming volgt de vinger (richtingskaart), 2 = energie roeren (stromingsveld)
uniform sampler2D uField;uniform float uFieldW;
uniform vec4 uFing[8];uniform vec4 uEvt[8];uniform vec4 uEvtD[8];uniform float uFingN,uEvtN; // gebaren (extra effecten)
uniform sampler2D uSpoor;uniform float uSpoorW;        // E · jouw spoor

float energyField(vec2 p,float t){
 vec2 flow=vec2(fbm(p*1.3+vec2(t*.15,-t*.09)),fbm(p*1.5+vec2(-t*.11,t*.12)));
 float cloud=fbm(p*1.7+(flow-.5)*(1.5+uTurb)+t*.045);
 return pow(smoothstep(.22,.78,cloud),1.7)*(.3+.7*fbm3(p*3.-t*.07));
}
float living(vec2 q,float t){
 // Stromende energie (oranje): het patroon drijft langzaam in één richting en is uitgerekt,
 // zodat er minder gesloten 'hoogtelijnen' ontstaan. Delen van de lijnen lichten op en vervagen
 // in golven die meestromen.
 vec2 flowDir=vec2(1.,.28);
 vec2 w=q*.8+flowDir*t*.07;
 float f=fbm(w*vec2(1.1,2.3)+vec2(sin(t*.11),t*.05));
 float cells=sin(w.x*3.6+f*7.+t*.22)*cos(w.y*6.2-f*5.-t*.16);
 float contour=abs(fract(cells*1.5+f*2.4)-.5);
 float line=exp(-contour*mix(52.,30.,uMid));
 float wave=smoothstep(.28,.72,fbm3(w*1.5-flowDir*t*.38));
 return line*(.35+1.05*wave);
}
float filament(vec2 p,float t){float energy=0.;for(int i=0;i<6;i++){float k=float(i),seed=k*9.73;float y=(k-2.5)*.3;
 float bend=(fbm3(vec2(p.x*1.6+t*.13,seed+t*.09))-.5)*(.35+uTurb*.65);
 float mainY=y+bend+.08*sin(p.x*3.+t+seed);float d=abs(p.y-mainY);float beam=exp(-d*170.)+exp(-d*22.)*.13;
 float branchY=mainY+sin(p.x*4.+seed+t*.3)*(.08+.18*uOnset);float bd=abs(p.y-branchY);beam+=exp(-bd*220.)*.55*uOnset;
 energy+=beam*(.4+.6*pow(.5+.5*sin(p.x*3.-t*1.5+seed),4.));}return energy;}
vec3 screen(vec3 a,vec3 b){return 1.-(1.-a)*(1.-b);}

void main(){
 vec2 p=(vUV-.5)*vec2(uAspect.x*2.,2.);
 float t=uTime;
 vec2 p0=p;
 // Gebaren (A, B, D): aanwezigheid, golven en opladen. Alleen actief als het effect aan staat.
 float fxLight=0.;
 for(int i=0;i<8;i++){
  if(float(i)>=uFingN)break;
  vec4 f=uFing[i];vec2 fp=(f.xy-.5)*vec2(uAspect.x*2.,2.);vec2 d=p-fp;float r2=dot(d,d);
  if(f.z>.001){p+=d/max(sqrt(r2),.06)*f.z*.07*exp(-r2*5.);fxLight+=f.z*.5*exp(-r2*22.);}      // A: veld buigt om de vinger
  if(f.w>.001){p-=d*f.w*.45*exp(-r2*3.);fxLight+=f.w*.9*exp(-r2*9.);}                         // D: energie verzamelt zich
 }
 for(int i=0;i<8;i++){
  if(float(i)>=uEvtN)break;
  vec4 ev=uEvt[i];vec4 ed=uEvtD[i];
  if(ev.w<.5||(ev.w>1.5&&ev.w<2.5))continue;                                                     // alleen golf (1) en ontlading (3)
  vec2 ep=(ev.xy-.5)*vec2(uAspect.x*2.,2.);vec2 d=p-ep;float dl=length(d);
  float big=ev.w>2.5?1.:0.;float R=ev.z*mix(.8,1.25,big),w=.07+.09*ev.z;
  float ring=exp(-pow((dl-R)/w,2.))*exp(-ev.z*mix(1.5,1.1,big))*ed.z;
  p+=d/max(dl,.001)*ring*mix(.05,.09,big);fxLight+=ring*mix(.45,.8,big);                        // B/D: ring door het veld
 }
 // Energie roeren: het hele veld wordt meegevoerd met de stroming die bezoekers met hun vinger maken.
 float stir=0.;
 if(uFieldW>.001){
  vec4 fc=texture2D(uField,vUV);vec2 fv=fc.rg*2.-1.;fv*=step(.008,abs(fv));
  p-=fv*uFieldW*.42;stir=fc.b*uFieldW;
 }
 // Human Energy: draaiende vervorming rond het contactpunt.
 vec2 dh=p-uHumanPos;float hl=exp(-dot(dh,dh)*.45);
 p+=vec2(-dh.y,dh.x)*uHuman*uDeform*.35*hl;
 p-=dh*uHuman*uDeform*.12*hl;
 // Subbass: de ruimte zwelt op; bass: korte pulsatie.
 p/=1.+.10*uSub+.035*uBass;
 vec2 q=p+vec2(fbm3(p*2.+t*.08),fbm3(p*2.-t*.06))*(.25+.35*uTurb+.4*uHuman*uDeform);
 // Stroming volgt de vinger: waar iemand tekende, worden de lijnen meegetrokken in de tekenrichting
 // (zoals een vinger door verf); naarmate het spoor uitdooft, ontspannen ze weer.
 float comb=0.;vec2 combDir=vec2(1.,0.);
 if(uTrailsW>.001&&uTrailMode>.5&&uTrailMode<1.5){
  vec2 o=vec2(4./(180.*uAspect.x),4./180.);
  vec4 d4=texture2D(uDir,vUV)*2.+texture2D(uDir,vUV+o)+texture2D(uDir,vUV-o)+texture2D(uDir,vUV+vec2(o.x,-o.y))+texture2D(uDir,vUV+vec2(-o.x,o.y));
  comb=clamp(d4.a/6.,0.,1.)*uTrailsW;
  if(comb>.002){
   vec2 dir=d4.rg/max(d4.a,.001)*2.-1.;float dl=length(dir);dir=dl>.2?dir/dl:vec2(1.,0.);comb*=smoothstep(.2,.5,dl);
   combDir=dir;
   q-=dir*comb*.12;                        // een klein beetje meetrekken
  }
 }

 float amb=energyField(p*.9,t)*uAmbient;
 // Kleurgloed van telefoons: waar iemand tekent, licht het veld zacht op.
 vec3 tr=vec3(0.);
 if(uTrailsW>.001&&uTrailMode<1.5)tr=texture2D(uTrails,vUV).rgb*uTrailsW; // alleen nog voor de kleurzweem bij 'stroming volgt de vinger'
 float trl=max(tr.r,max(tr.g,tr.b));
 float flw=uFlow>.01?living(q,t)*uFlow:0.;
 if(stir>.002){amb*=1.+.6*stir;flw*=1.+.9*stir;}
 if(comb>.002){
  // Lijnen in dezelfde stijl als de stroming, maar evenwijdig aan de tekenrichting; ze stromen mee in die richting.
  vec2 n=vec2(-combDir.y,combDir.x);
  float f=fbm3(q*1.3-combDir*t*.35);
  float stripes=exp(-abs(fract(dot(q,n)*3.+f*1.2)-.5)*mix(40.,24.,uMid));
  float wave=smoothstep(.25,.75,fbm3(q*1.6-combDir*t*.6));
  flw=mix(flw,stripes*(.45+1.1*wave)*max(uFlow,.6)*(1.+.5*comb),smoothstep(.05,.6,comb));
 }
 float ele=uElectric>.01?filament(q*vec2(.8,1.),t)*uElectric:0.;
 vec2 sp=texture2D(uSparks,vUV).rg*4.;

 vec3 deep=uBlue*.22;
 vec3 col=mix(deep,uBlue,.35+.65*amb)*(uMinLight+amb*1.1);
 vec3 warm=mix(mix(uOrange*.55,uOrange,uTemp),uWhite,uHuman*hl*.85);
 if(comb>.002&&trl>.04)warm=mix(warm,tr/trl,.4*smoothstep(0.,.6,comb)); // zweem van de kleur van de bezoeker
 col=screen(col,warm*flw*(.45+.75*uTemp));
 col=screen(col,mix(uBlue,uWhite,.35)*ele*.55);
 // De bestaande lagen kleuren in de kleur van de bezoeker (geen lijn erbovenop).
 vec3 spark=mix(uYellow,uWhite,clamp(sp.g/(sp.r+.001),0.,1.)*uHuman);
 col+=spark*sp.r*uSparksW*.9;
 // Wit licht rond het contactpunt, begrensd zodat het niet uitbrandt.
 col=screen(col,uWhite*uHuman*(.75*exp(-dot(dh,dh)*6.)+.22*hl)*(.55+.45*fbm3(dh*4.+t*.4)));
 // Stralen van de plasmabol zoals de camera ze ziet, in het midden van het beeld.
 if(uRays>.001){
  vec2 rp=p0/uRaysSize;float rl=length(rp);
  if(rl<1.){
   vec2 ruv=vec2(.5+rp.x*(uRaysMirror>.5?-.5:.5),.5-rp.y*.5);
   float r=mix(texture2D(uRaysA,ruv).r,texture2D(uRaysB,ruv).r,uRaysMix);
   r*=smoothstep(1.,.82,rl)*mix(.45,1.,smoothstep(.08,.35,rl)); // zachte rand, kern minder fel
   col=screen(col,uWhite*r*uRays*(.75+.25*fbm3(rp*3.+t*.3)));
  }
 }
 // Licht van de gebaren in de kleur van de mens; E: het spoor van vonken in de kleur van de bezoeker.
 if(fxLight>.001)col=screen(col,clamp(mix(uBlue,uWhite,.7)*fxLight*(.35+.65*amb+.4),0.,1.));
 if(uSpoorW>.001)col=screen(col,clamp(texture2D(uSpoor,vUV).rgb*uSpoorW*1.1,0.,1.));
 col*=uIntensity;
 col=col/(1.+.35*max(col.r,max(col.g,col.b)));
 // Zachte rand zodat het beeld niet hard afbreekt op het doek.
 vec2 e=abs(vUV-.5)*2.;float edge=1.-smoothstep(.9,1.02,max(e.x,e.y));
 gl_FragColor=vec4(col*uBrightness*uFade*edge,1.);
}`;

// ---- Stromingsveld voor 'Energie roeren' (klein, met geheugen) ----
// rg = snelheid (−1..1, gecodeerd als 0..1), b = hoeveelheid beroerde energie. Elke frame: meevoeren met de eigen
// stroming (zodat het na de tekening nog doorwervelt), licht uitsmeren, uitdoven, en nieuwe vingerbewegingen toevoegen.
export const fieldFragment = `precision highp float;varying vec2 vUV;
uniform sampler2D uPrev;uniform vec2 uTexel;uniform float uDecay,uAdvect,uAspectF,uSegN,uRadius;
uniform vec4 uSeg[24];
vec2 vel(vec4 c){vec2 v=c.rg*2.-1.;return v*step(.008,abs(v));}  // dode zone: 8-bit nul is nooit exact nul
void main(){
 vec2 v0=vel(texture2D(uPrev,vUV));
 vec2 back=vUV-v0*vec2(1./uAspectF,1.)*uAdvect;
 vec4 a=texture2D(uPrev,back);
 vec4 n=(texture2D(uPrev,back+vec2(uTexel.x,0.))+texture2D(uPrev,back-vec2(uTexel.x,0.))+texture2D(uPrev,back+vec2(0.,uTexel.y))+texture2D(uPrev,back-vec2(0.,uTexel.y)))*.25;
 vec4 m=mix(a,n,.4);
 vec2 v=vel(m)*uDecay;float e=m.b*uDecay;
 vec2 p=vec2(vUV.x*uAspectF,vUV.y);
 for(int i=0;i<24;i++){
  if(float(i)>=uSegN)break;
  vec4 sg=uSeg[i];vec2 d=p-vec2(sg.x*uAspectF,sg.y);
  float w=exp(-dot(d,d)/(uRadius*uRadius));
  v+=sg.zw*w*.35;e+=w*.25;
 }
 v=clamp(v,-1.,1.);
 gl_FragColor=vec4(v*.5+.5,clamp(e-.003,0.,1.),1.);
}`;

// ---- Output: kopieert de scène naar één projector, met spiegeling ----
export const outputFragment = `precision highp float;varying vec2 vUV;uniform sampler2D uScene;uniform vec4 uSrc;uniform vec2 uFlip;
void main(){vec2 uv=vUV;if(uFlip.x>.5)uv.x=1.-uv.x;if(uFlip.y>.5)uv.y=1.-uv.y;gl_FragColor=vec4(texture2D(uScene,vec2(uSrc.x+uv.x*uSrc.z,uv.y)).rgb,1.);}`;
