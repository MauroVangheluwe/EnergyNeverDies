// Achtergrond van de telefoonpagina: een rustige, kleine versie van het energieveld van de projectie
// (blauwe wolken, stromende lijnen, enkele lichtjes), in de kleuren van het deel van Breath dat nu speelt.
// Lage resolutie en max. 30 beelden per seconde: zuinig voor de batterij. Zonder WebGL: effen donker.
const VERT = 'attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
const FRAG = `precision mediump float;varying vec2 v;uniform vec2 uR;uniform float uT;uniform vec3 uA,uB,uC;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=mat2(1.6,-1.2,1.2,1.6)*p+3.1;a*=.5;}return s;}
void main(){
 vec2 p=(v-.5)*vec2(uR.x/uR.y,1.)*2.;float t=uT;
 vec2 q=vec2(fbm(p*1.2+vec2(t*.05,-t*.03)),fbm(p*1.4-vec2(t*.04,t*.05)));
 float cloud=pow(smoothstep(.3,.8,fbm(p*1.3+(q-.5)*1.6+t*.02)),1.6);
 vec2 w=p*.8+vec2(1.,.28)*t*.05;float f=fbm(w*vec2(1.1,2.3));
 float cells=sin(w.x*3.6+f*7.+t*.18)*cos(w.y*6.2-f*5.-t*.12);
 float line=exp(-abs(fract(cells*1.5+f*2.4)-.5)*40.)*smoothstep(.3,.7,fbm(w*1.5-t*.2));
 vec3 col=uA*(.09+cloud*1.05);
 col+=uB*line*.6;
 vec2 g=floor(p*7.);float spark=step(.985,h(g))*smoothstep(.12,0.,length(fract(p*7.)-.5))*(.5+.5*sin(t*1.5+h(g)*30.));
 col+=uC*spark;
 gl_FragColor=vec4(col,1.);
}`;
const hex = c => c.slice(1).match(/../g).map(x => parseInt(x, 16) / 255);

export class Field {
  constructor(canvas) {
    this.canvas = canvas; this.gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    // Startkleuren: deel 1 (Demo2). Daarna komen de kleuren van de installatie mee met haar 'ik leef'-bericht.
    this.cur = [hex('#1345CF'), hex('#FF4A1C'), hex('#FFD52B')]; this.target = this.cur.map(c => [...c]);
    if (!this.gl) return;
    const gl = this.gl, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const p = this.p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { this.gl = null; return; }
    gl.useProgram(p); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    this.u = { R: gl.getUniformLocation(p, 'uR'), T: gl.getUniformLocation(p, 'uT'), A: gl.getUniformLocation(p, 'uA'), B: gl.getUniformLocation(p, 'uB'), C: gl.getUniformLocation(p, 'uC') };
    this.t0 = performance.now(); this.last = 0;
    const loop = now => { requestAnimationFrame(loop); if (now - this.last < 33 || document.hidden) return; this.last = now; this.draw(now); };
    requestAnimationFrame(loop);
  }
  /** Kleuren van de installatie: { blue, orange, yellow } als '#RRGGBB' (of [r,g,b] 0–1). Wisselt zacht. */
  setColors(c) {
    const get = k => Array.isArray(c[k]) ? c[k] : (typeof c[k] === 'string' && /^#[0-9a-f]{6}$/i.test(c[k]) ? hex(c[k]) : null);
    const t = [get('blue'), get('orange'), get('yellow')]; if (t.every(Boolean)) this.target = t;
  }
  draw(now) {
    const gl = this.gl, c = this.canvas, s = 0.35, w = Math.round(c.clientWidth * s), h = Math.round(c.clientHeight * s);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; gl.viewport(0, 0, w, h); }
    this.cur = this.cur.map((col, i) => col.map((v, k) => v + (this.target[i][k] - v) * 0.02));
    gl.uniform2f(this.u.R, w, h); gl.uniform1f(this.u.T, (now - this.t0) / 1000);
    gl.uniform3fv(this.u.A, this.cur[0]); gl.uniform3fv(this.u.B, this.cur[1]); gl.uniform3fv(this.u.C, this.cur[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
}
