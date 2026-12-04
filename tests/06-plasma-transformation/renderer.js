const VERTEX = `attribute vec2 aPosition; varying vec2 vUV;
void main(){vUV=aPosition*.5+.5;gl_Position=vec4(aPosition,0.,1.);}`;
const EFFECT = `precision highp float; varying vec2 vUV;
uniform sampler2D uSource,uHistory; uniform vec2 uPixel;
uniform vec3 uTint; uniform float uCustom,uIntensity,uSpeed,uDt,uPhase,uActivity; uniform int uMode;
vec3 paint(vec3 c){return mix(c,uTint*max(c.r,max(c.g,c.b)),uCustom);}
vec3 source(vec2 uv){if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)return vec3(0.);return texture2D(uSource,uv).rgb;}
vec3 halo(vec2 uv){vec2 p=uPixel*(1.+uIntensity*3.);return source(uv)*.20+
 (source(uv+vec2(p.x,0.))+source(uv-vec2(p.x,0.))+source(uv+vec2(0.,p.y))+source(uv-vec2(0.,p.y)))*.12+
 (source(uv+p*1.6)+source(uv-p*1.6)+source(uv+vec2(p.x,-p.y)*1.6)+source(uv+vec2(-p.x,p.y)*1.6))*.08;}
void main(){
 vec3 base=source(vUV),glow=halo(vUV),c=paint(base);
 if(uIntensity<.001){gl_FragColor=vec4(c,1.);return;}
 if(uMode==0){c=paint(base*(1.+uIntensity*.5)+glow*uIntensity*2.);}
 if(uMode==1){vec3 old=texture2D(uHistory,vUV).rgb*exp(-uDt*(3./(.3+uIntensity))*(.2+uSpeed));c=max(paint(base+glow*.5*uIntensity),old);}
 if(uMode==2){c=paint(base*.12+glow*.2)*(.5+uIntensity*.5);}
 if(uMode==3){
  vec2 q=vUV-.5;float r=length(q*vec2(1.7778,1.));
  vec2 offset=vec2(sin(q.y*19.+uPhase+base.b*3.),cos(q.x*24.-uPhase+base.r*3.));
  offset*=vec2(.5625,1.)*.045*uIntensity*(.35+min(1.,uActivity*8.));
  vec2 warped=.5+vec2(q.x*cos(r*uIntensity*.5)-q.y*sin(r*uIntensity*.5)*.5625,q.x*sin(r*uIntensity*.5)*1.7778+q.y*cos(r*uIntensity*.5))+offset;
  c=paint(source(warped)*(1.+uIntensity*.35)+halo(warped)*uIntensity);}
 if(uMode==4){
  vec2 previous=.5+(vUV-.5)/(1.+uDt*uSpeed*(.3+uIntensity*.8));
  vec3 old=texture2D(uHistory,previous).rgb*exp(-uDt*(.7/(.4+uIntensity)));
  c=max(paint(base+glow*.8*uIntensity),old);}
 gl_FragColor=vec4(c,1.);
}`;
const DISPLAY=`precision mediump float; varying vec2 vUV; uniform sampler2D uImage; void main(){gl_FragColor=vec4(texture2D(uImage,vUV).rgb,1.);}`;
const POINT_VERTEX=`attribute vec2 aPosition; attribute vec4 aColor; varying vec4 vColor; uniform float uSize;
void main(){gl_Position=vec4(aPosition*2.-1.,0.,1.);gl_PointSize=uSize;vColor=aColor;}`;
const POINT_FRAGMENT=`precision mediump float; varying vec4 vColor; uniform vec3 uTint; uniform float uCustom;
void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-d),2.)*vColor.a;vec3 c=mix(vColor.rgb,uTint*max(vColor.r,max(vColor.g,vColor.b)),uCustom);gl_FragColor=vec4(c,a);}`;
export const EFFECTS = Object.freeze({glow:0,trails:1,particles:2,distortion:3,expansion:4});
export class PlasmaRenderer {
  constructor(canvas) {
    this.gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,preserveDrawingBuffer:true});
    if(!this.gl)throw new Error('WebGL is niet beschikbaar in deze browser.');
    const gl=this.gl; this.attributeCount=gl.getParameter(gl.MAX_VERTEX_ATTRIBS); this.canvas=canvas; this.width=960;this.height=540;this.particles=[];this.phase=0;this.activity=0;this.cursor=0;
    this.programs=[this.program(VERTEX,EFFECT),this.program(VERTEX,DISPLAY),this.program(POINT_VERTEX,POINT_FRAGMENT)];
    this.quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    this.points=gl.createBuffer();this.colors=gl.createBuffer();this.source=this.texture(1,1);
    this.targets=Array.from({length:2},()=>{
      const texture=this.texture(this.width,this.height),buffer=gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('Effectbuffer is niet beschikbaar.');
      return {texture,buffer};
    });this.front=0;this.reset();
  }
  program(vertex,fragment) {
    const gl=this.gl;
    const compile=(type,source)=>{const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){const error=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw new Error(error)}return shader};
    const vs=compile(gl.VERTEX_SHADER,vertex),fs=compile(gl.FRAGMENT_SHADER,fragment),program=gl.createProgram();
    gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));return program;
  }
  texture(width,height) {
    const gl=this.gl,texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
    for(const parameter of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,parameter,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);return texture;
  }
  reset() {
    const gl=this.gl;this.particles=[];this.phase=0;this.activity=0;
    for(const target of this.targets){gl.bindFramebuffer(gl.FRAMEBUFFER,target.buffer);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT)}
    gl.bindTexture(gl.TEXTURE_2D,this.source);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,this.canvas.width,this.canvas.height);gl.clear(gl.COLOR_BUFFER_BIT);
  }
  updateSource(canvas,{samples,motion,activity},settings) {
    const gl=this.gl;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.source);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
    this.activity=activity;
    // De vervormingsfase verandert uitsluitend met gemeten cameraverandering.
    this.phase+=activity*settings.speed*2.;
    if(settings.effect!=='particles'||settings.intensity<=0||!samples.length)return;
    const emit=Math.min(samples.length,Math.round(20+settings.intensity*50));
    for(let i=0;i<emit;i++){
      const sample=samples[(this.cursor+Math.floor(i*samples.length/emit))%samples.length];
      const dx=sample.x-320,dy=sample.y-180,length=Math.max(1,Math.hypot(dx,dy));
      this.particles.push({x:sample.x,y:sample.y,vx:dx/length*18+motion.x*18,vy:dy/length*18+motion.y*18,
        r:sample.r,g:sample.g,b:sample.b,age:0,life:.6+settings.intensity*.5});
    }
    this.cursor=(this.cursor+emit)%Math.max(1,samples.length);
    if(this.particles.length>2200)this.particles.splice(0,this.particles.length-2200);
  }
  useQuad(program) {
    const gl=this.gl;for(let i=0;i<this.attributeCount;i++)gl.disableVertexAttribArray(i);gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);
    const position=gl.getAttribLocation(program,'aPosition');gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
  }
  render(dt,settings) {
    const gl=this.gl,[effect,display,point]=this.programs;dt=Math.max(0,Math.min(.05,dt));
    const back=1-this.front;gl.bindFramebuffer(gl.FRAMEBUFFER,this.targets[back].buffer);gl.viewport(0,0,this.width,this.height);gl.disable(gl.BLEND);this.useQuad(effect);
    const loc=name=>gl.getUniformLocation(effect,name);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.source);gl.uniform1i(loc('uSource'),0);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.targets[this.front].texture);gl.uniform1i(loc('uHistory'),1);
    gl.uniform2f(loc('uPixel'),1/640,1/360);gl.uniform3fv(loc('uTint'),settings.tint);gl.uniform1f(loc('uCustom'),settings.custom?1:0);
    for(const [name,value] of Object.entries({uIntensity:settings.intensity,uSpeed:settings.speed,uDt:dt,uPhase:this.phase,uActivity:this.activity}))gl.uniform1f(loc(name),value);
    gl.uniform1i(loc('uMode'),EFFECTS[settings.effect]);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    if(settings.effect==='particles'&&settings.intensity>0){
      this.particles=this.particles.filter(p=>{p.age+=dt;p.x+=p.vx*dt*settings.speed;p.y+=p.vy*dt*settings.speed;return p.age<p.life&&p.x>-20&&p.x<660&&p.y>-20&&p.y<380});
      if(this.particles.length){
        const positions=new Float32Array(this.particles.length*2),colors=new Float32Array(this.particles.length*4);
        this.particles.forEach((p,i)=>{positions[i*2]=p.x/640;positions[i*2+1]=1-p.y/360;colors.set([p.r,p.g,p.b,1-p.age/p.life],i*4)});
        gl.useProgram(point);
        for(const [buffer,name,size,data] of [[this.points,'aPosition',2,positions],[this.colors,'aColor',4,colors]]){
          gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);const attribute=gl.getAttribLocation(point,name);gl.enableVertexAttribArray(attribute);gl.vertexAttribPointer(attribute,size,gl.FLOAT,false,0,0);
        }
        gl.uniform1f(gl.getUniformLocation(point,'uSize'),3+settings.intensity*5);gl.uniform3fv(gl.getUniformLocation(point,'uTint'),settings.tint);gl.uniform1f(gl.getUniformLocation(point,'uCustom'),settings.custom?1:0);
        gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.drawArrays(gl.POINTS,0,this.particles.length);gl.disable(gl.BLEND);
      }
    }
    this.front=back;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,this.canvas.width,this.canvas.height);this.useQuad(display);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.targets[this.front].texture);gl.uniform1i(gl.getUniformLocation(display,'uImage'),0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
  dispose() {
    const gl=this.gl;this.targets.forEach(t=>{gl.deleteFramebuffer(t.buffer);gl.deleteTexture(t.texture)});gl.deleteTexture(this.source);
    [this.quad,this.points,this.colors].forEach(b=>gl.deleteBuffer(b));this.programs.forEach(p=>gl.deleteProgram(p));
  }
}
