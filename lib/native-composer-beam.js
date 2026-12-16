// 输入框工作流光（精简版）。
// 在 .surface-composer-card 内叠加一块 WebGL 画布，沿卡片圆角边框跑一条三色光带；
// 配色跟随设置里的「流光配色」，与侧栏运行态用同一组颜色。
// 拿不到 WebGL、编译失败或上下文丢失时退化为 CSS 渐变边框动画。只在当前会话有运行时启动 RAF。
const AGY_CB_STYLE = `.agy-composer-beam-fallback{--agy-cb-c1:#4285F4;--agy-cb-c2:#9B72CB;--agy-cb-c3:#D96570;position:absolute;inset:-1px;pointer-events:none;border-radius:inherit;padding:1px;background:conic-gradient(from 0deg,var(--agy-cb-c1),var(--agy-cb-c2),var(--agy-cb-c3),var(--agy-cb-c1));-webkit-mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:agy-cb-pulse 2.8s ease-in-out infinite;opacity:.85;z-index:3}
@keyframes agy-cb-pulse{0%,100%{opacity:.35}50%{opacity:.9}}
@media (prefers-reduced-motion: reduce){.agy-composer-beam-fallback{animation:none;opacity:.55}}
.agy-composer-beam-fallback[data-agy-cb-palette="aurora"]{--agy-cb-c1:#22D3EE;--agy-cb-c2:#A78BFA;--agy-cb-c3:#F472B6}`;
const CB_VERT = 'attribute vec2 a_pos;void main(){gl_Position=vec4(a_pos,0.0,1.0);}';
// 与上游 ComposerWorkingBeam 同一套圆角盒 SDF / 周长参数，只保留一条光带与三色调色板。
const CB_FRAG = `precision mediump float;
const float PI=3.14159265359;
uniform vec2 u_res;uniform float u_dpr;uniform vec2 u_size;uniform float u_pad;uniform float u_radius;
uniform float u_phase;uniform float u_arc;uniform float u_glow;uniform float u_intensity;uniform float u_fade;uniform float u_dark;
uniform vec4 u_colors[3];uniform int u_count;
float sdRoundedBox(vec2 p,vec2 hs,float r){vec2 q=abs(p)-(hs-r);return length(max(q,vec2(0.0)))+min(max(q.x,q.y),0.0)-r;}
float perimeterParam(vec2 p,vec2 hs,float r){
vec2 ih=max(hs-r,vec2(0.0));float q=PI*r*0.5;float L=4.0*ih.x+4.0*ih.y+4.0*q;
float baseBL=ih.y+q+2.0*ih.x;float baseL=baseBL+q;float baseTL=baseL+2.0*ih.y;float baseTR=baseTL+q+2.0*ih.x;
vec2 ap=abs(p);float s;
if(ap.x>ih.x&&ap.y>ih.y){vec2 v=ap-ih;float ang=atan(v.y,v.x);
if(p.x>=0.0&&p.y>=0.0)s=ih.y+r*ang;else if(p.x<0.0&&p.y>=0.0)s=baseBL+r*(PI*0.5-ang);else if(p.x<0.0)s=baseTL+r*ang;else s=baseTR+r*(PI*0.5-ang);
}else if((hs.x-ap.x)<(hs.y-ap.y)){
if(p.x>=0.0)s=p.y>=0.0?p.y:L+p.y;else s=baseL+(ih.y-p.y);
}else{
if(p.y>=0.0)s=ih.y+q+(ih.x-p.x);else s=baseTL+q+(p.x+ih.x);
}
return fract(s/max(L,0.001));}
vec4 getColor(int idx){if(idx<=0)return u_colors[0];if(idx==1)return u_colors[1];return u_colors[2];}
vec4 samplePalette(float t){if(u_count<=1)return u_colors[0];float x=clamp(t,0.0,1.0)*float(u_count-1);int i=int(floor(x));if(i>u_count-2)i=u_count-2;return mix(getColor(i),getColor(i+1),x-float(i));}
void main(){
if(u_fade<=0.001){gl_FragColor=vec4(0.0);return;}
vec2 pos=vec2(gl_FragCoord.x,u_res.y-gl_FragCoord.y)/u_dpr;vec2 hs=u_size*0.5;float r=min(u_radius,min(hs.x,hs.y));
vec2 p=pos-(vec2(u_pad)+hs);float sd=sdRoundedBox(p,hs,r);
if(sd>u_pad){gl_FragColor=vec4(0.0);return;}
float tt=(fract(perimeterParam(p,hs,r)-u_phase)-(1.0-u_arc))/u_arc;vec4 acc=vec4(0.0);
if(tt>=0.0){float profile=pow(sin(PI*clamp(tt,0.0,1.0)),1.2);
float crisp=1.0-smoothstep(0.55,max(2.0,u_pad),abs(sd));
float halo=0.55*exp(-max(0.0,-sd)/max(u_glow*0.14,0.25))*(1.0-smoothstep(0.0,max(2.0,u_pad),max(0.0,sd)));
vec4 c4=samplePalette(tt);float w=(crisp+halo)*profile*clamp(c4.a,0.0,1.0);acc=vec4(c4.rgb*w,w);}
float alpha=clamp(acc.a*u_intensity*u_fade,0.0,1.0);gl_FragColor=vec4(acc.rgb*alpha,alpha);}`;
// 两套三色：gemini #4285F4 → #9B72CB → #D96570；极光 #22D3EE → #A78BFA → #F472B6（与侧栏一致）。
const CB_PALETTES = Object.freeze({
  gemini: new Float32Array([0.259, 0.522, 0.957, 1, 0.608, 0.447, 0.796, 1, 0.851, 0.396, 0.439, 1]),
  aurora: new Float32Array([0.133, 0.827, 0.933, 1, 0.655, 0.545, 0.980, 1, 0.957, 0.447, 0.714, 1])
});
export function createComposerBeam(env = {}) {
  const doc = env.document || (typeof document !== 'undefined' ? document : null);
  const win = env.window || (typeof window !== 'undefined' ? window : globalThis);
  const adapter = env.adapter || {};
  const optionsOf = typeof env.options === 'function' ? env.options : () => env.settings || {};
  const activeIdOf = typeof env.activeId === 'function' ? env.activeId : () => '';
  const getStyle = env.getComputedStyle || (typeof getComputedStyle === 'function' ? getComputedStyle : null);
  const rafOf = env.requestAnimationFrame || globalThis.requestAnimationFrame;
  const cafOf = env.cancelAnimationFrame || globalThis.cancelAnimationFrame;
  const PAD = 8;
  let canvas = null, card = null, fallback = null, glState = null, styleEl = null;
  let glFailed = false, active = false, paused = false, disposed = false, bound = false;
  let raf = 0, lastTs = 0, phase = 0.62, width = 0, height = 0, radius = 16, timer = 0;
  let styledCard = false, originalPosition = '';
  const readOptions = () => {
    try { const value = optionsOf(); return value && typeof value === 'object' ? value : {}; } catch { return {}; }
  };
  const paletteName = () => (readOptions().sidebarBeamPalette === 'aurora' ? 'aurora' : 'gemini');
  function ensureStyle() {
    if (styleEl || !doc) return styleEl;
    try {
      const host = doc.head || doc.documentElement;
      if (!host || typeof doc.createElement !== 'function') return null;
      const el = doc.createElement('style');
      el.setAttribute?.('data-agy-cb-style', '');
      el.textContent = AGY_CB_STYLE;
      if (typeof host.append === 'function') host.append(el); else host.appendChild?.(el);
      styleEl = el;
    } catch { styleEl = null; }
    return styleEl;
  }
  function positionCard() {
    if (!card || !card.style) return;
    let position = '';
    try { position = getStyle?.(card)?.position || ''; } catch {}
    if (position && position !== 'static') return;
    try { originalPosition = card.style.position || ''; card.style.position = 'relative'; styledCard = true; } catch {}
  }
  function ensureFallback() {
    if (fallback && fallback.isConnected !== false) return;
    fallback = null;
    if (!card || typeof doc?.createElement !== 'function') return;
    ensureStyle();
    try {
      const el = doc.createElement('span');
      el.className = 'agy-composer-beam-fallback';
      el.setAttribute?.('aria-hidden', 'true');
      el.style.cssText = 'display:none';
      if (typeof card.append === 'function') card.append(el); else card.appendChild?.(el);
      fallback = el;
    } catch { fallback = null; }
  }
  function toggleFallback(on) {
    if (!fallback?.style) return;
    try { fallback.style.cssText = on ? '' : 'display:none'; } catch {}
  }
  function initGl(el) {
    const gl = el.getContext?.('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, depth: false, stencil: false })
      || el.getContext?.('experimental-webgl', { alpha: true, antialias: false, premultipliedAlpha: true, depth: false, stencil: false });
    if (!gl) return null;
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return sh;
      gl.deleteShader(sh);
      return null;
    };
    const vs = compile(gl.VERTEX_SHADER, CB_VERT), fs = compile(gl.FRAGMENT_SHADER, CB_FRAG);
    if (!vs || !fs) { if (vs) gl.deleteShader(vs); if (fs) gl.deleteShader(fs); return null; }
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl.deleteProgram(prog); return null; }
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(pos); gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(prog);
    const u = name => gl.getUniformLocation(prog, name);
    return { gl, prog, buf, loc: {
      res: u('u_res'), dpr: u('u_dpr'), size: u('u_size'), pad: u('u_pad'), radius: u('u_radius'),
      phase: u('u_phase'), arc: u('u_arc'), glow: u('u_glow'), intensity: u('u_intensity'),
      fade: u('u_fade'), dark: u('u_dark'), colors: u('u_colors[0]'), count: u('u_count')
    } };
  }
  function disposeGl() {
    const state = glState;
    glState = null;
    if (!state) return;
    try { state.gl.deleteBuffer(state.buf); state.gl.deleteProgram(state.prog); } catch {}
  }
  function stopRaf() {
    if (raf && typeof cafOf === 'function') cafOf(raf);
    raf = 0;
    lastTs = 0;
  }
  function isPaused() {
    if (paused) return true;
    try { return Boolean(doc?.hidden); } catch { return false; }
  }
  function draw() {
    const state = glState;
    if (!state || !canvas) return;
    const { gl } = state;
    try {
      if (gl.isContextLost?.()) { onContextLost(); return; }
      const dpr = Math.min(2, Math.max(1, globalThis.devicePixelRatio || 1));
      const pxW = Math.max(1, Math.round((width + PAD * 2) * dpr)), pxH = Math.max(1, Math.round((height + PAD * 2) * dpr));
      if (canvas.width !== pxW || canvas.height !== pxH) { canvas.width = pxW; canvas.height = pxH; gl.viewport(0, 0, pxW, pxH); }
      const dark = Boolean(doc?.documentElement?.classList?.contains?.('dark'));
      const u = state.loc;
      gl.useProgram(state.prog);
      gl.uniform2f(u.res, pxW, pxH);
      gl.uniform2f(u.size, width, height);
      for (const [key, value] of Object.entries({ dpr, pad: PAD, phase, arc: 0.34, glow: dark ? 12.5 : 9, intensity: dark ? 0.96 : 0.9, fade: 1, dark: dark ? 1 : 0 })) gl.uniform1f(u[key], value);
      gl.uniform1f(u.radius, Math.max(4, Math.min(radius, width / 2, height / 2)));
      gl.uniform4fv(u.colors, CB_PALETTES[paletteName()]);
      gl.uniform1i(u.count, 3);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } catch { fallbackFromGl(); }
  }
  function frame(ts) {
    raf = 0;
    if (disposed || !active || isPaused()) return;
    const dt = lastTs ? Math.min(0.1, Math.max(0, (ts - lastTs) / 1000)) : 0.016;
    lastTs = ts;
    phase = (phase + dt / 2.8) % 1;
    draw();
    if (active && !isPaused()) raf = rafOf(frame);
  }
  function ensureRaf() {
    if (raf || !active || isPaused()) return;
    if (typeof rafOf !== 'function') { draw(); return; }
    lastTs = 0;
    raf = rafOf(frame);
  }
  function fallbackFromGl() {
    const wasActive = active;
    active = false; glFailed = true;
    stopRaf(); disposeGl();
    try { canvas?.remove?.(); } catch {}
    canvas = null;
    ensureFallback();
    toggleFallback(wasActive);
  }
  function onContextLost(event) {
    event?.preventDefault?.();
    fallbackFromGl();
  }
  // 运行结束必须真的消失：只停 RAF 会把最后一帧定格在输入框上
  function showCanvas() {
    try { if (canvas?.style) canvas.style.display = ''; } catch {}
  }
  function hideCanvas() {
    stopRaf();
    const state = glState;
    if (state && canvas) {
      try { state.gl.clearColor(0, 0, 0, 0); state.gl.clear(state.gl.COLOR_BUFFER_BIT); } catch {}
    }
    try { if (canvas?.style) canvas.style.display = 'none'; } catch {}
  }
  function setActive(on) {
    if (glFailed) { active = false; toggleFallback(Boolean(on) && !disposed); return; }
    const next = Boolean(on) && !disposed && Boolean(canvas) && width >= 20 && height >= 20;
    if (next === active) {
      if (next) { showCanvas(); ensureRaf(); }
      else hideCanvas();
      return;
    }
    active = next;
    if (active) { showCanvas(); ensureRaf(); } else { hideCanvas(); }
  }
  function measure() {
    if (!card) return false;
    let rect = null;
    try { rect = card.getBoundingClientRect?.(); } catch {}
    const w = rect?.width || card.clientWidth || card.offsetWidth || 0;
    const h = rect?.height || card.clientHeight || card.offsetHeight || 0;
    if (w < 20 || h < 20) return false;
    width = w; height = h;
    try {
      const style = getStyle?.(card);
      const raw = style?.borderTopLeftRadius || style?.borderRadius || style?.getPropertyValue?.('border-radius') || '';
      const parsed = parseFloat(raw);
      if (Number.isFinite(parsed)) radius = parsed;
    } catch {}
    return true;
  }
  function ensureCanvas() {
    if (glFailed) { ensureFallback(); return; }
    if (canvas && canvas.isConnected !== false) return;
    if (canvas) { try { canvas.remove?.(); } catch {} canvas = null; disposeGl(); }
    if (!card || typeof doc?.createElement !== 'function') return;
    ensureStyle();
    const el = doc.createElement('canvas');
    el.className = 'agy-composer-beam';
    el.setAttribute?.('aria-hidden', 'true');
    el.style.cssText = `position:absolute;left:-${PAD}px;top:-${PAD}px;width:calc(100% + ${PAD * 2}px);height:calc(100% + ${PAD * 2}px);pointer-events:none;z-index:3;background:transparent;display:none`;
    positionCard();
    if (typeof card.append === 'function') card.append(el); else card.appendChild?.(el);
    el.addEventListener?.('webglcontextlost', onContextLost, false);
    canvas = el;
    glState = initGl(el);
    if (!glState) fallbackFromGl();
  }
  function runningIds() {
    try { return (adapter.runningConversations?.() || []).map(item => item?.id).filter(Boolean); } catch { return []; }
  }
  function teardown() {
    stopRaf();
    active = false;
    try { fallback?.remove?.(); } catch {}
    fallback = null;
    try { canvas?.remove?.(); } catch {}
    canvas = null;
    disposeGl();
    if (card && styledCard && card.style) { try { card.style.position = originalPosition; } catch {} }
    styledCard = false; originalPosition = ''; card = null;
  }
  function sync() {
    if (disposed || !doc) return;
    const options = readOptions();
    const enabled = options.enabled !== false && options.composerBeam !== false;
    const target = enabled ? doc.querySelector?.('.surface-composer-card') || null : null;
    if (!target) { teardown(); return; }
    if (card !== target) { teardown(); card = target; }
    ensureCanvas();
    // 退化路径没有逐帧重绘，切配色时同步给 CSS 变量所在的元素
    try {
      const look = paletteName();
      if (fallback?.getAttribute?.('data-agy-cb-palette') !== look) fallback.setAttribute?.('data-agy-cb-palette', look);
    } catch {}
    if (!measure()) { setActive(false); return; }
    const ids = runningIds(), activeId = activeIdOf() || '';
    // 已知当前会话时只看它；拿不到会话 id 时退化为"任意会话在运行"。
    setActive(activeId ? ids.includes(activeId) : ids.length > 0);
  }
  function onVisibility() {
    paused = Boolean(doc?.hidden);
    if (paused) stopRaf(); else if (active) ensureRaf();
  }
  function onBlur() { paused = true; stopRaf(); }
  function onFocus() { paused = false; if (active) ensureRaf(); }
  function bindEvents() {
    if (bound) return;
    bound = true;
    doc?.addEventListener?.('visibilitychange', onVisibility);
    win?.addEventListener?.('blur', onBlur);
    win?.addEventListener?.('focus', onFocus);
    win?.addEventListener?.('resize', sync);
  }
  function unbindEvents() {
    if (!bound) return;
    bound = false;
    doc?.removeEventListener?.('visibilitychange', onVisibility);
    win?.removeEventListener?.('blur', onBlur);
    win?.removeEventListener?.('focus', onFocus);
    win?.removeEventListener?.('resize', sync);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    active = false;
    stopRaf();
    if (timer) { clearInterval(timer); timer = 0; }
    unbindEvents();
    teardown();
    try { styleEl?.remove?.(); } catch {}
    styleEl = null;
  }
  ensureStyle();
  bindEvents();
  if (typeof setInterval === 'function') timer = setInterval(sync, 1000);
  sync();
  return { sync, dispose };
}
