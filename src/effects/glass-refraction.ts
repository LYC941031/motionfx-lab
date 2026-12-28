import * as THREE from 'three';
import { cappedDpr, isMobile, rafLoop } from '../lib/perf';
import type { EffectModule, Params } from '../lib/types';

/**
 * 玻璃折射：背景先渲染到 RenderTarget，玻璃 shader 按法线偏移采样背景，
 * 模拟折射 + 色散 + 菲涅尔边缘光。不用 transmission（贵且要环境贴图），
 * 一次背景重绘 + 一个物体，手机也能跑。
 */
const BG_VERT = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const BG_FRAG = `
  varying vec2 vUv; uniform float uTime; uniform vec3 uTint;
  float blob(vec2 p, vec2 c, float r){ return smoothstep(r, 0.0, length(p-c)); }
  void main(){
    vec2 p = vUv; p.x *= 1.6;
    float t = uTime * 0.12;
    vec3 col = vec3(0.05, 0.05, 0.07);
    col += vec3(1.0, 0.84, 0.04) * blob(p, vec2(0.45+0.25*sin(t), 0.72+0.12*cos(t*1.3)), 0.55) * 0.85;
    col += vec3(0.15, 0.55, 1.0) * blob(p, vec2(1.15+0.2*cos(t*0.8), 0.30+0.15*sin(t)), 0.6) * 0.8;
    col += vec3(1.0, 0.30, 0.55) * blob(p, vec2(0.85+0.3*sin(t*0.6+2.0), 0.85), 0.45) * 0.7;
    col += uTint * blob(p, vec2(0.25, 0.2+0.1*sin(t*1.7)), 0.5) * 0.5;
    // 网格线让折射偏移看得见
    vec2 g = abs(fract(vUv * vec2(18.0, 11.0)) - 0.5);
    col += vec3(0.10) * smoothstep(0.48, 0.5, max(g.x, g.y));
    gl_FragColor = vec4(col, 1.0);
  }`;
const GLASS_VERT = `
  varying vec3 vNormal; varying vec3 vView; varying vec4 vClip;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    vClip = projectionMatrix * mv;
    gl_Position = vClip;
  }`;
const GLASS_FRAG = `
  varying vec3 vNormal; varying vec3 vView; varying vec4 vClip;
  uniform sampler2D uBg; uniform float uRefract; uniform float uChroma;
  uniform float uEdge; uniform vec3 uTint;
  void main(){
    vec2 uv = (vClip.xy / vClip.w) * 0.5 + 0.5;
    vec3 n = normalize(vNormal);
    float fres = pow(1.0 - abs(dot(n, normalize(vView))), 3.0);
    vec2 off = n.xy * uRefract;
    vec3 col;
    col.r = texture2D(uBg, uv + off * (1.0 + uChroma)).r;
    col.g = texture2D(uBg, uv + off).g;
    col.b = texture2D(uBg, uv + off * (1.0 - uChroma)).b;
    col = mix(col, uTint, 0.08);
    col += fres * uEdge * vec3(1.0);
    // 高光点
    vec3 hv = normalize(normalize(vView) + normalize(vec3(0.5, 0.8, 0.6)));
    col += pow(max(dot(n, hv), 0.0), 90.0) * 0.9;
    gl_FragColor = vec4(col, 1.0);
  }`;

function geometryFor(shape: string): THREE.BufferGeometry {
  if (shape === 'knot') return new THREE.TorusKnotGeometry(1.05, 0.38, 220, 36);
  if (shape === 'gem') return new THREE.IcosahedronGeometry(1.45, 0);
  return new THREE.SphereGeometry(1.45, 64, 48);
}

export const mount: EffectModule['mount'] = (el, p, onFps) => {
  let params = { ...p };
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(cappedDpr());
  el.appendChild(renderer.domElement);
  renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:none';

  const bgScene = new THREE.Scene();
  const bgCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const bgMat = new THREE.ShaderMaterial({
    vertexShader: BG_VERT, fragmentShader: BG_FRAG, depthTest: false, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uTint: { value: new THREE.Color(String(params.color)) } },
  });
  bgScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.z = 5.2;

  // 背景渲染目标：手机半分辨率，折射采样看不出差别
  let rt = new THREE.WebGLRenderTarget(2, 2);
  const glassMat = new THREE.ShaderMaterial({
    vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG,
    uniforms: {
      uBg: { value: rt.texture },
      uRefract: { value: Number(params.refraction) },
      uChroma: { value: Number(params.chroma) / 100 },
      uEdge: { value: Number(params.edge) },
      uTint: { value: new THREE.Color(String(params.color)) },
    },
  });
  const glass = new THREE.Mesh(geometryFor(String(params.shape)), glassMat);
  scene.add(glass);

  // 指针拖拽旋转 + 松手惯性
  let dragging = false, px = 0, py = 0, vx = 0, vy = 0;
  const onDown = (e: PointerEvent) => { dragging = true; px = e.clientX; py = e.clientY; };
  const onMove = (e: PointerEvent) => {
    if (!dragging) return;
    vy = (e.clientX - px) * 0.008; vx = (e.clientY - py) * 0.008;
    glass.rotation.y += vy; glass.rotation.x += vx;
    px = e.clientX; py = e.clientY;
  };
  const onUp = () => { dragging = false; };
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointerleave', onUp);

  const resize = () => {
    const w = el.clientWidth || 1, h = el.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const scale = (isMobile() ? 0.5 : 1) * cappedDpr();
    rt.dispose();
    rt = new THREE.WebGLRenderTarget(Math.max(2, Math.round(w * scale)), Math.max(2, Math.round(h * scale)));
    glassMat.uniforms.uBg.value = rt.texture;
  };
  resize();
  const ro = new ResizeObserver(resize); ro.observe(el);

  const renderFrame = (t: number) => {
    bgMat.uniforms.uTime.value = t;
    renderer.setRenderTarget(rt);
    renderer.render(bgScene, bgCam);
    renderer.setRenderTarget(null);
    renderer.render(bgScene, bgCam);
    renderer.autoClear = false;
    renderer.render(scene, camera);
    renderer.autoClear = true;
  };
  const loop = rafLoop(el, (t, dt) => {
    if (!dragging) {
      glass.rotation.y += dt * Number(params.speed) * 0.6 + vy;
      glass.rotation.x += vx;
      vx *= 0.94; vy *= 0.94;
      glass.position.y = Math.sin(t * 1.1) * 0.08;
    }
    renderFrame(t);
  }, onFps);

  return {
    update(np: Params) {
      const shapeChanged = np.shape !== params.shape;
      params = { ...np };
      glassMat.uniforms.uRefract.value = Number(params.refraction);
      glassMat.uniforms.uChroma.value = Number(params.chroma) / 100;
      glassMat.uniforms.uEdge.value = Number(params.edge);
      glassMat.uniforms.uTint.value.set(String(params.color));
      bgMat.uniforms.uTint.value.set(String(params.color));
      if (shapeChanged) {
        glass.geometry.dispose();
        glass.geometry = geometryFor(String(params.shape));
      }
      // reduced-motion 静态帧也要跟随调参
      renderFrame(performance.now() / 1000);
    },
    destroy() {
      loop.destroy(); ro.disconnect();
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointerleave', onUp);
      glass.geometry.dispose(); glassMat.dispose(); bgMat.dispose();
      rt.dispose(); renderer.dispose();
      renderer.domElement.remove();
    },
  };
};

export const snippet: EffectModule['snippet'] = (p) => `<!doctype html>
<!-- 玻璃折射 — 动效实验室 MotionFX Lab (MIT) -->
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>玻璃折射</title><style>body{margin:0;background:#0c0c0e;overflow:hidden}canvas{display:block;touch-action:none}</style>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js"}}</script>
</head><body><script type="module">
import * as THREE from 'three';
const P = { shape:'${p.shape}', refraction:${p.refraction}, chroma:${p.chroma}, edge:${p.edge}, speed:${p.speed}, color:'${p.color}' };
const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth<768?1.5:2));
renderer.setSize(innerWidth, innerHeight); document.body.appendChild(renderer.domElement);
// 背景：流动色团 + 网格（网格让折射偏移看得见）
const bgMat = new THREE.ShaderMaterial({depthTest:false,depthWrite:false,
  uniforms:{uTime:{value:0},uTint:{value:new THREE.Color(P.color)}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:\`varying vec2 vUv;uniform float uTime;uniform vec3 uTint;
    float blob(vec2 p,vec2 c,float r){return smoothstep(r,0.,length(p-c));}
    void main(){vec2 p=vUv;p.x*=1.6;float t=uTime*.12;vec3 col=vec3(.05,.05,.07);
    col+=vec3(1.,.84,.04)*blob(p,vec2(.45+.25*sin(t),.72+.12*cos(t*1.3)),.55)*.85;
    col+=vec3(.15,.55,1.)*blob(p,vec2(1.15+.2*cos(t*.8),.3+.15*sin(t)),.6)*.8;
    col+=vec3(1.,.3,.55)*blob(p,vec2(.85+.3*sin(t*.6+2.),.85),.45)*.7;
    col+=uTint*blob(p,vec2(.25,.2+.1*sin(t*1.7)),.5)*.5;
    vec2 g=abs(fract(vUv*vec2(18.,11.))-.5);
    col+=vec3(.1)*smoothstep(.48,.5,max(g.x,g.y));
    gl_FragColor=vec4(col,1.);}\`});
const bgScene = new THREE.Scene();
bgScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2), bgMat));
const bgCam = new THREE.OrthographicCamera(-1,1,1,-1,0,1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, innerWidth/innerHeight, .1, 100); camera.position.z = 5.2;
let rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight);
// 玻璃：按法线偏移采样背景 = 折射；RGB 偏移量不同 = 色散；菲涅尔 = 边缘光
const glassMat = new THREE.ShaderMaterial({
  uniforms:{uBg:{value:rt.texture},uRefract:{value:P.refraction},uChroma:{value:P.chroma/100},
    uEdge:{value:P.edge},uTint:{value:new THREE.Color(P.color)}},
  vertexShader:\`varying vec3 vNormal;varying vec3 vView;varying vec4 vClip;
    void main(){vec4 mv=modelViewMatrix*vec4(position,1.);
    vNormal=normalize(normalMatrix*normal);vView=normalize(-mv.xyz);
    vClip=projectionMatrix*mv;gl_Position=vClip;}\`,
  fragmentShader:\`varying vec3 vNormal;varying vec3 vView;varying vec4 vClip;
    uniform sampler2D uBg;uniform float uRefract;uniform float uChroma;
    uniform float uEdge;uniform vec3 uTint;
    void main(){vec2 uv=(vClip.xy/vClip.w)*.5+.5;vec3 n=normalize(vNormal);
    float fres=pow(1.-abs(dot(n,normalize(vView))),3.);
    vec2 off=n.xy*uRefract;vec3 col;
    col.r=texture2D(uBg,uv+off*(1.+uChroma)).r;
    col.g=texture2D(uBg,uv+off).g;
    col.b=texture2D(uBg,uv+off*(1.-uChroma)).b;
    col=mix(col,uTint,.08);col+=fres*uEdge;
    vec3 hv=normalize(normalize(vView)+normalize(vec3(.5,.8,.6)));
    col+=pow(max(dot(n,hv),0.),90.)*.9;
    gl_FragColor=vec4(col,1.);}\`});
const geo = P.shape==='knot' ? new THREE.TorusKnotGeometry(1.05,.38,220,36)
  : P.shape==='gem' ? new THREE.IcosahedronGeometry(1.45,0)
  : new THREE.SphereGeometry(1.45,64,48);
const glass = new THREE.Mesh(geo, glassMat); scene.add(glass);
// 拖拽旋转 + 惯性
let drag=false,px=0,py=0,vx=0,vy=0;
addEventListener('pointerdown',e=>{drag=true;px=e.clientX;py=e.clientY;});
addEventListener('pointermove',e=>{if(!drag)return;
  vy=(e.clientX-px)*.008;vx=(e.clientY-py)*.008;
  glass.rotation.y+=vy;glass.rotation.x+=vx;px=e.clientX;py=e.clientY;});
addEventListener('pointerup',()=>drag=false);
let prev=performance.now();
(function tick(now){requestAnimationFrame(tick);
  const dt=Math.min(.05,(now-prev)/1000);prev=now;const t=now/1000;
  if(!drag){glass.rotation.y+=dt*P.speed*.6+vy;glass.rotation.x+=vx;vx*=.94;vy*=.94;
    glass.position.y=Math.sin(t*1.1)*.08;}
  bgMat.uniforms.uTime.value=t;
  renderer.setRenderTarget(rt);renderer.render(bgScene,bgCam);
  renderer.setRenderTarget(null);renderer.render(bgScene,bgCam);
  renderer.autoClear=false;renderer.render(scene,camera);renderer.autoClear=true;
})(prev);
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  rt.dispose();rt=new THREE.WebGLRenderTarget(innerWidth,innerHeight);
  glassMat.uniforms.uBg.value=rt.texture;});
</script></body></html>`;
