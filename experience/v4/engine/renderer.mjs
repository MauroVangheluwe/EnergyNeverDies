// V4-renderer: drie passes per frame, ongeacht het aantal projectoren.
//  1. Sparks (halve resolutie, met geheugen voor lichtsporen)
//  2. Scène (interne resolutie, alle lagen in één shader)
//  3. Output per projector (alleen kopiëren, spiegelen of draaien)
import { vertex, sparksFragment, sceneFragment, outputFragment, fieldFragment } from './shaders.mjs';
import { outputPlan, outputCount } from '../output-layout.mjs';

const hex = h => h.slice(1).match(/../g).map(v => parseInt(v, 16) / 255);

export class Renderer {
  constructor(canvas, onError = () => {}) {
    this.canvas = canvas; this.onError = onError;
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false,
      preserveDrawingBuffer: false, powerPreference: 'high-performance', desynchronized: false });
    if (!gl) throw Error('WebGL is niet beschikbaar op deze computer.');
    this.gl = gl;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; onError('Grafische context verloren; wordt hersteld…'); });
    canvas.addEventListener('webglcontextrestored', () => { this.init(); this.lost = false; onError(''); });
    this.init();
  }
  init() {
    const gl = this.gl;
    this.half = gl.getExtension('OES_texture_half_float');
    gl.getExtension('EXT_color_buffer_half_float');
    this.halfLinear = !!gl.getExtension('OES_texture_half_float_linear'); // zonder deze extensie is lineair filteren van half-float ongeldig
    this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    this.sparks = this.program(sparksFragment);
    this.scene = this.program(sceneFragment);
    this.output = this.program(outputFragment);
    this.fieldProg = this.program(fieldFragment); this.fieldFlip = 0; this.fieldOn = false;
    this.targets = null; this.size = null; this.flip = 0;
    // Stralen: twee kleine textures (vorige en nieuwste camerabeeld) om vloeiend tussen te mengen.
    this.rays = [0, 1].map(() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array(1)); return t; });
    this.raysNewest = 1;
    this.spoor = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.spoor);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    // Lichtsporen van telefoons (2D-canvas, elke frame bijgewerkt zolang er iets te tonen is).
    this.trails = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.trails);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.dirTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.dirTex);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }
  /** E · jouw spoor (2D-canvas). */
  setSpoor(canvas) {
    if (this.lost) return;
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.spoor);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }
  fx(p, u) {
    const gl = this.gl, g = u.gestures;
    gl.uniform1f(p.u.uFingN, g ? g.nF : 0); gl.uniform1f(p.u.uEvtN, g ? g.nE : 0);
    if (g) { gl.uniform4fv(p.u.uFing, g.fing); gl.uniform4fv(p.u.uEvt, g.evt); gl.uniform4fv(p.u.uEvtD, g.evtD); }
  }
  /** Nieuwe inhoud van de sporen- en richtingscanvassen. */
  setTrails(canvas, dir) {
    if (this.lost) return;
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.trails);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    if (dir) { gl.bindTexture(gl.TEXTURE_2D, this.dirTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, dir); }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }
  /** Nieuw stralenbeeld van de camera (M×M, 0–255). */
  setRays(data, M) {
    if (this.lost || !data) return;
    const gl = this.gl; this.raysNewest ^= 1;
    gl.bindTexture(gl.TEXTURE_2D, this.rays[this.raysNewest]); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, M, M, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, data);
  }
  program(fragment) {
    const gl = this.gl, compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram(); gl.attachShader(p, compile(gl.VERTEX_SHADER, vertex)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    // Locaties worden opgezocht bij eerste gebruik; door de compiler verwijderde uniforms geven null (geen fout).
    const u = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = gl.getUniformLocation(p, k))) });
    return { p, u, a: gl.getAttribLocation(p, 'aPosition') };
  }
  target(w, h, half) {
    const gl = this.gl, tex = gl.createTexture(), useHalf = half && this.half && this.halfLinear;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    const type = useHalf ? this.half.HALF_FLOAT_OES : gl.UNSIGNED_BYTE;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, type, null);
    const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      gl.deleteFramebuffer(fbo); gl.deleteTexture(tex);
      if (half) return this.target(w, h, false);
      throw Error('Renderbuffer kon niet worden gemaakt.');
    }
    return { tex, fbo, w, h };
  }
  freeTargets() {
    const gl = this.gl;
    for (const t of this.targets || []) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); }
    this.targets = null;
  }
  /** Zorgt dat canvas en buffers de juiste grootte hebben. Alleen bij een wijziging wordt er iets aangemaakt. */
  resize(layout, quality) {
    const c = this.canvas, dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const W = Math.round(c.clientWidth * dpr), H = Math.round(c.clientHeight * dpr);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const n = outputCount(W, H), wide = layout.mode === 'continuous' && n === 2;
    const sw = Math.max(64, Math.round(W / n * (wide ? 2 : 1) * quality)), sh = Math.max(36, Math.round(H * quality));
    const key = `${sw}x${sh}`;
    if (key !== this.size) {
      this.freeTargets();
      // 8-bit buffers overal: werkt op elke GPU; de sparks-buffer slaat waarden geschaald op.
      this.targets = [this.target(sw, sh, false), this.target(sw >> 1, sh >> 1, false), this.target(sw >> 1, sh >> 1, false)];
      // Stromingsveld (Energie roeren): klein, half-float waar mogelijk (vloeiender uitdoven), anders 8-bit.
      const fw = 224, fh = Math.max(36, Math.round(fw / (sw / sh)));
      this.targets.push(this.target(fw, fh, true), this.target(fw, fh, true));
      for (const t of this.targets.slice(3)) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.clearColor(.5, .5, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
      this.gl.clearColor(0, 0, 0, 1); this.fieldOn = false;
      this.size = key;
    }
    return { sw, sh, aspect: sw / sh, n };
  }
  bind(prog) { const gl = this.gl; gl.useProgram(prog.p); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(prog.a); gl.vertexAttribPointer(prog.a, 2, gl.FLOAT, false, 0, 0); }
  tex(unit, t, loc) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); }

  /** u = alle waarden voor dit frame (zie output.js). */
  render(u, layout, settings) {
    if (this.lost) return null;
    const gl = this.gl, { sw, sh, aspect } = this.resize(layout, settings.quality);
    const [scene, sA, sB] = this.targets, read = this.flip ? sB : sA, write = this.flip ? sA : sB; this.flip ^= 1;
    gl.disable(gl.BLEND);

    // 1 · Sparks
    let p = this.sparks; this.bind(p); gl.bindFramebuffer(gl.FRAMEBUFFER, write.fbo); gl.viewport(0, 0, write.w, write.h);
    this.tex(0, read.tex, p.u.uPrev);
    gl.uniform2f(p.u.uAspect, aspect, 1); gl.uniform1f(p.u.uTime, u.time);
    gl.uniform1f(p.u.uDensity, u.sparksDensity); gl.uniform1f(p.u.uFlash, u.flash); gl.uniform1f(p.u.uFlux, u.flux);
    gl.uniform1f(p.u.uDecay, u.sparksDecay); gl.uniform1f(p.u.uSpeed, u.speedState); gl.uniform1f(p.u.uHuman, u.human);
    this.fx(p, u);
    gl.uniform1f(p.u.uSeed, u.seed); gl.uniform1f(p.u.uPx, 2 / write.h); gl.uniform2f(p.u.uHumanPos, u.humanX, u.humanY);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // 1b · Stromingsveld, alleen zolang er geroerd wordt of nog iets nawervelt
    const [, , , fA, fB] = this.targets;
    let fieldTex = fA.tex;
    if (u.fieldActive) {
      const fr = this.fieldFlip ? fB : fA, fw_ = this.fieldFlip ? fA : fB; this.fieldFlip ^= 1;
      p = this.fieldProg; this.bind(p); gl.bindFramebuffer(gl.FRAMEBUFFER, fw_.fbo); gl.viewport(0, 0, fw_.w, fw_.h);
      this.tex(0, fr.tex, p.u.uPrev);
      gl.uniform2f(p.u.uTexel, 1 / fw_.w, 1 / fw_.h); gl.uniform1f(p.u.uAspectF, aspect);
      gl.uniform1f(p.u.uDecay, u.fieldDecay); gl.uniform1f(p.u.uAdvect, u.fieldAdvect); gl.uniform1f(p.u.uRadius, 0.07);
      gl.uniform1f(p.u.uSegN, u.segN || 0); if (u.segN) gl.uniform4fv(p.u.uSeg, u.segs);
      gl.drawArrays(gl.TRIANGLES, 0, 6); fieldTex = fw_.tex; this.fieldOn = true;
    } else if (this.fieldOn) fieldTex = (this.fieldFlip ? fB : fA).tex; // laatst geschreven veld

    // 2 · Scène
    p = this.scene; this.bind(p); gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fbo); gl.viewport(0, 0, sw, sh);
    this.tex(0, write.tex, p.u.uSparks);
    gl.uniform2f(p.u.uAspect, aspect, 1); gl.uniform1f(p.u.uTime, u.time); gl.uniform1f(p.u.uFade, u.fade);
    gl.uniform1f(p.u.uBrightness, u.brightness); gl.uniform1f(p.u.uIntensity, settings.intensity); gl.uniform1f(p.u.uMinLight, settings.minLight);
    gl.uniform1f(p.u.uAmbient, u.ambient); gl.uniform1f(p.u.uFlow, u.flow); gl.uniform1f(p.u.uElectric, u.electric); gl.uniform1f(p.u.uSparksW, u.sparks);
    gl.uniform1f(p.u.uTemp, u.temp); gl.uniform1f(p.u.uTurb, u.turbulence); gl.uniform1f(p.u.uSub, u.sub); gl.uniform1f(p.u.uBass, u.bass);
    gl.uniform1f(p.u.uMid, u.mid); gl.uniform1f(p.u.uOnset, u.onset); gl.uniform1f(p.u.uFlux, u.flux);
    const pc = u.colors; // kleuren per deel (al gemengd), anders de vaste kleuren
    gl.uniform3f(p.u.uBlue, ...(pc?.blue ?? hex(settings.colors.blue))); gl.uniform3f(p.u.uOrange, ...(pc?.orange ?? hex(settings.colors.orange)));
    gl.uniform3f(p.u.uYellow, ...(pc?.yellow ?? hex(settings.colors.yellow))); gl.uniform3f(p.u.uWhite, ...(pc?.human ?? hex(settings.colors.human)));
    gl.uniform1f(p.u.uHuman, u.human); gl.uniform1f(p.u.uDeform, settings.human.deform); gl.uniform2f(p.u.uHumanPos, u.humanX, u.humanY);
    this.tex(1, this.rays[this.raysNewest ^ 1], p.u.uRaysA); this.tex(2, this.rays[this.raysNewest], p.u.uRaysB);
    this.tex(3, this.trails, p.u.uTrails); gl.uniform1f(p.u.uTrailsW, u.trails || 0);
    this.tex(4, this.dirTex, p.u.uDir); gl.uniform1f(p.u.uTrailMode, settings.phones?.style === 'roeren' ? 2 : 1);
    this.tex(5, fieldTex, p.u.uField); gl.uniform1f(p.u.uFieldW, u.field || 0);
    this.tex(6, this.spoor, p.u.uSpoor); gl.uniform1f(p.u.uSpoorW, u.spoor || 0); this.fx(p, u);
    gl.uniform1f(p.u.uRaysMix, u.raysMix ?? 1); gl.uniform1f(p.u.uRays, u.rays || 0);
    gl.uniform1f(p.u.uRaysSize, settings.human.raysSize || 0.9); gl.uniform1f(p.u.uRaysMirror, settings.human.mirror ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // 3 · Output per projector: enkel kopiëren
    p = this.output; this.bind(p); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.tex(0, scene.tex, p.u.uScene);
    for (const o of outputPlan(layout, this.canvas.width, this.canvas.height)) {
      gl.viewport(Math.round(o.dest.x), 0, Math.round(o.dest.w), o.dest.h);
      gl.uniform4f(p.u.uSrc, o.src.x, 0, o.src.w, 1); gl.uniform2f(p.u.uFlip, o.flipH ? 1 : 0, o.flipV ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    return { sw, sh };
  }
}
