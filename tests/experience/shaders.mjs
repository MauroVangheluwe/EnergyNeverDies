export const vertex=`attribute vec2 aPosition;varying vec2 vUV;void main(){vUV=aPosition*.5+.5;gl_Position=vec4(aPosition,0.,1.);}`;
export const fragment=`precision highp float;
varying vec2 vUV;
uniform vec2 uResolution;
uniform float uTime,uMode,uNext,uBlend,uTwo,uLayout,uMirror,uSymmetry;
uniform vec3 uColor;
uniform vec4 uState; // speed, warp, density, growth
uniform vec4 uEnergy; // light, branch, transform, contact
uniform vec2 uSource;
uniform float uReaction;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=mat2(1.6,-1.2,1.2,1.6)*p+3.1;a*=.5;}return v;}
float filament(vec2 p,float t){float energy=0.;for(int i=0;i<8;i++){float k=float(i),seed=k*9.73;float y=(k-3.5)*.24;float bend=(fbm(vec2(p.x*1.6+t*.13,seed+t*.09))-.5)*(.35+uState.y*.65);
 float mainY=y+bend+.08*sin(p.x*3.+t+seed);float d=abs(p.y-mainY);float beam=exp(-d*170.)+exp(-d*22.)*.13;
 float branchY=mainY+sin(p.x*4.+seed+t*.3)*(.08+.18*uEnergy.y);float bd=abs(p.y-branchY);beam+=exp(-bd*220.)*.55*uEnergy.y*(.3+.7*noise(vec2(p.x*4.-t,seed)));
 float pulse=.4+.6*pow(.5+.5*sin(p.x*3.-t*1.5+seed),4.);energy+=beam*pulse;
 }return energy;}
float trails(vec2 p,float t){float value=0.;for(int i=0;i<48;i++){float k=float(i),seed=hash(vec2(k,7.));float life=fract(t*(.05+seed*.035)+seed);float x=life*4.4-2.2;float y=(hash(vec2(k,3.))-.5)*2.1;
 y+=sin(x*1.7+t*.18+k)*(.1+uState.y*.18)+sin(x*3.1+k*.7)*.06;
 vec2 d=p-vec2(x,y);d.y+=d.x*cos(x*1.7+t*.18+k)*(.1+uState.y*.18)*1.7;
 float length=.025+uState.x*.07;float path=exp(-d.y*d.y*10000.)*exp(-abs(d.x)/length);float glow=exp(-dot(d,d)*700.);float alive=smoothstep(0.,.08,life)*(1.-smoothstep(.88,1.,life));
 value+=(path*.8+glow*.35)*alive*step(seed,clamp(uState.z,.12,1.));}return value;}
float effect(vec2 p,float mode,float t){
 vec2 q=p;float active=uEnergy.w;vec2 source=uSource*vec2(3.55,2.)-vec2(1.775,1.);
 if(uReaction<.5)q=mix(q,source+(q-source)*1.55,active*.5); // verzamelen
 else if(uReaction<1.5)q=mix(q,source+(q-source)*.65,active*.7);
 else if(uReaction<2.5)q.y+=sin(q.x*2.+t)*active*.45;
 else if(uReaction<3.5)q+=vec2(fbm(q*3.+t*.2),fbm(q*3.-t*.2))*.4*active;
 else if(uReaction<4.5)q=mix(q,q.yx+vec2(.6,0),active*.6);
 else if(uReaction<5.5)q.x+=sin(t*.4)*active*.8;
 float warp=fbm(q*1.6+vec2(t*.06,-t*.04));q+=(vec2(warp,fbm(q*2.-t*.08))-.5)*uState.y*.5;
 float outV=0.;
 if(mode<.5)outV=filament(q,t);
 else if(mode<1.5){vec2 v=q*(1.8+uState.z*1.4);float f=fbm(v+vec2(fbm(v+t*.12),fbm(v-t*.09))*2.);float vein=abs(sin((f*8.+q.x*.65-t*.12)*10.));outV=pow(1.-vein,14.)*.8+pow(1.-vein,3.)*.06;outV*=.3+.7*fbm(q*2.+t*.07);}
 else if(mode<2.5)outV=trails(q,t);
 else if(mode<3.5){vec2 z=q/(.7+uState.w*.3);float f=fbm(z*2.+vec2(sin(t*.15),t*.06));float cells=sin(z.x*6.+f*8.+t*.3)*cos(z.y*5.-f*6.-t*.2);float contour=abs(fract(cells*2.+f*3.)-.5);outV=exp(-contour*70.)*(.25+.75*fbm(z*2.-t*.04));}
 else if(mode<4.5){float a=sin(q.x*7.+q.y*2.+warp*5.-t*.7),b=sin(q.y*8.-q.x*3.-warp*4.+t*.45);outV=pow(clamp((a+b)*.5,0.,1.),9.)*.8+pow(abs(a*b),18.)*.25;}
 else{float dissolve=.5+.5*sin(t*.23+uEnergy.z*2.);float lines=filament(q,t);float particles=trails(q+vec2(warp*.25,0),t);float mask=smoothstep(dissolve-.15,dissolve+.15,fbm(q*3.+t*.04));outV=mix(lines,particles,mask)+exp(-abs(warp-dissolve)*70.)*.15;}
 // Ook Calm heeft zichtbare energie; geen permanente lege toestand.
 return outV*(.6+uState.z*.65);
}
void main(){vec2 uv=vUV;float panel=0.;if(uTwo>.5){panel=step(.5,uv.x);uv.x=fract(uv.x*2.);if(abs(vUV.x-.5)<.007){gl_FragColor=vec4(0,0,0,1);return;}}
 if(uMirror>.5)uv.x=1.-uv.x;
 if(uTwo>.5&&panel>.5&&uLayout<.5)uv.x=1.-uv.x;
 vec2 p=(uv-.5)*vec2(uTwo>.5?1.7778:3.5556,2.);if(uSymmetry>.5)p.x=abs(p.x);
 if(uTwo>.5&&uLayout>1.5&&uLayout<2.5)p.x=(panel<.5?1.:-1.)*(p.x+uTime*.08);
 if(uTwo>.5&&uLayout>2.5&&uLayout<3.5)p.x=(panel<.5?-1.:1.)*(p.x+uTime*.08);
 if(uTwo>.5&&uLayout>3.5)p.x+=sin(uTime*.4+panel*3.14159)*uEnergy.w;
 float t=uTime;if(uTwo>.5&&uLayout>.5)t+=panel*4.;
 float first=effect(p,uMode,t),second=effect(p,uNext,t);float e=mix(first,second,uBlend)*uEnergy.x;
 if(uReaction>5.5)e*=1.+uEnergy.w*.7;
 float edge=1.-smoothstep(.78,1.5,abs(p.y));e*=edge;
 vec3 color=uColor*e*1.8+vec3(.3,.45,.6)*pow(max(0.,e-.7),2.)*.4;
 color=vec3(1.)-exp(-color*1.3);gl_FragColor=vec4(color,1.);
}`;
