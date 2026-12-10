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
 // Human Energy: draaiende vervorming rond het contactpunt.
 vec2 dh=p-uHumanPos;float hl=exp(-dot(dh,dh)*.45);
 p+=vec2(-dh.y,dh.x)*uHuman*uDeform*.35*hl;
 p-=dh*uHuman*uDeform*.12*hl;
 // Subbass: de ruimte zwelt op; bass: korte pulsatie.
 p/=1.+.10*uSub+.035*uBass;
 vec2 q=p+vec2(fbm3(p*2.+t*.08),fbm3(p*2.-t*.06))*(.25+.35*uTurb+.4*uHuman*uDeform);

 float amb=energyField(p*.9,t)*uAmbient;
 // Kleurgloed van telefoons: waar iemand tekent, licht het veld zacht op.
 vec3 tr=uTrailsW>.001?texture2D(uTrails,vUV).rgb*uTrailsW:vec3(0.);
 float trl=max(tr.r,max(tr.g,tr.b));
 amb+=trl*.25*(.4+amb);
 float flw=uFlow>.01?living(q,t)*uFlow:0.;
 float ele=uElectric>.01?filament(q*vec2(.8,1.),t)*uElectric:0.;
 vec2 sp=texture2D(uSparks,vUV).rg*4.;

 vec3 deep=uBlue*.22;
 vec3 col=mix(deep,uBlue,.35+.65*amb)*(uMinLight+amb*1.1);
 vec3 warm=mix(mix(uOrange*.55,uOrange,uTemp),uWhite,uHuman*hl*.85);
 col=screen(col,warm*flw*(.45+.75*uTemp));
 col=screen(col,mix(uBlue,uWhite,.35)*ele*.55);
 // De bestaande lagen kleuren in de kleur van de bezoeker (geen lijn erbovenop).
 if(trl>.002){
  vec3 tc=tr/trl;float m=smoothstep(0.,.7,trl);
  col=screen(col,tc*m*(.05+.7*amb+.75*flw+.6*ele));
  col=screen(col,tr*.42);                     // een zweem eigen licht, zodat de partikels zichtbaar zijn
 }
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
 col*=uIntensity;
 col=col/(1.+.35*max(col.r,max(col.g,col.b)));
 // Zachte rand zodat het beeld niet hard afbreekt op het doek.
 vec2 e=abs(vUV-.5)*2.;float edge=1.-smoothstep(.9,1.02,max(e.x,e.y));
 gl_FragColor=vec4(col*uBrightness*uFade*edge,1.);
}`;

// ---- Output: kopieert de scène naar één projector, met spiegeling ----
export const outputFragment = `precision highp float;varying vec2 vUV;uniform sampler2D uScene;uniform vec4 uSrc;uniform vec2 uFlip;
void main(){vec2 uv=vUV;if(uFlip.x>.5)uv.x=1.-uv.x;if(uFlip.y>.5)uv.y=1.-uv.y;gl_FragColor=vec4(texture2D(uScene,vec2(uSrc.x+uv.x*uSrc.z,uv.y)).rgb,1.);}`;
