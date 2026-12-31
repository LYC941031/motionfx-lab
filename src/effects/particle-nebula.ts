import * as THREE from 'three';
import { cappedDpr, isMobile, rafLoop, softDotCanvas } from '../lib/perf';
import type { EffectModule, Params } from '../lib/types';

export const mount: EffectModule['mount'] = (el, p, onFps) => {
  let params = { ...p };
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
  renderer.setPixelRatio(cappedDpr());
  el.appendChild(renderer.domElement);
  renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:none';
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  camera.position.z = 10;
  const material = new THREE.PointsMaterial({
    size: Number(params.size) * 0.085, color: String(params.color),
    map: new THREE.CanvasTexture(softDotCanvas()),
    transparent: true, opacity: 0.9, depthWrite: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  let points: THREE.Points | null = null;
  let home = new Float32Array(0), pos = new Float32Array(0), vel = new Float32Array(0);
  let count = 0;
  const build = () => {
    count = Math.round(Number(params.count) * (isMobile() ? 0.5 : 1));
    home = new Float32Array(count * 3); pos = new Float32Array(count * 3); vel = new Float32Array(count * 3);
    const R = Number(params.spread);
    for (let i = 0; i < count; i++) {
      const r = R * Math.pow(Math.random(), 0.6);
      const a = Math.random() * Math.PI * 2;
      home[i * 3] = Math.cos(a) * r;
      home[i * 3 + 1] = (Math.random() - 0.5) * R * 0.85 * (1 - r / (R * 1.8));
      home[i * 3 + 2] = Math.sin(a) * r;
      pos.set(home.subarray(i * 3, i * 3 + 3), i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (points) { points.geometry.dispose(); points.geometry = geo; }
    else { points = new THREE.Points(geo, material); scene.add(points); }
  };
  build();
  const mouse = new THREE.Vector3(999, 999, 0);
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const onMove = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    ray.ray.intersectPlane(plane, mouse);
  };
  const onLeave = () => mouse.set(999, 999, 0);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerleave', onLeave);
  const resize = () => {
    const w = el.clientWidth || 1, h = el.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize); ro.observe(el);
  let angle = 0;
  const loop = rafLoop(el, (_t, dt) => {
    const g = Number(params.gravity) * 14;
    angle += dt * Number(params.spin) * 0.12;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    for (let i = 0; i < count; i++) {
      const ix = i * 3;
      const hx = home[ix] * cos - home[ix + 2] * sin;
      const hz = home[ix] * sin + home[ix + 2] * cos;
      let ax = (hx - pos[ix]) * 2.2, ay = (home[ix + 1] - pos[ix + 1]) * 2.2, az = (hz - pos[ix + 2]) * 2.2;
      const dx = mouse.x - pos[ix], dy = mouse.y - pos[ix + 1];
      const d2 = dx * dx + dy * dy + 0.6;
      if (d2 < 30) { const f = g / d2; ax += dx * f; ay += dy * f; }
      vel[ix] = (vel[ix] + ax * dt) * 0.92;
      vel[ix + 1] = (vel[ix + 1] + ay * dt) * 0.92;
      vel[ix + 2] = (vel[ix + 2] + az * dt) * 0.92;
      pos[ix] += vel[ix] * dt; pos[ix + 1] += vel[ix + 1] * dt; pos[ix + 2] += vel[ix + 2] * dt;
    }
    if (points) (points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    renderer.render(scene, camera);
  }, onFps);
  let rebuildTimer = 0;
  return {
    update(np: Params) {
      const needRebuild = np.count !== params.count || np.spread !== params.spread;
      params = { ...np };
      material.size = Number(params.size) * 0.085;
      material.color.set(String(params.color));
      if (needRebuild) { clearTimeout(rebuildTimer); rebuildTimer = window.setTimeout(build, 180); }
    },
    destroy() {
      loop.destroy(); ro.disconnect();
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      points?.geometry.dispose(); material.dispose(); renderer.dispose();
      renderer.domElement.remove();
    },
  };
};

export const snippet: EffectModule['snippet'] = (p) => `<!doctype html>
<!-- 粒子星云 · 鼠标引力 — 动效实验室 MotionFX Lab (MIT) -->
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>粒子星云</title><style>body{margin:0;background:#0c0c0e;overflow:hidden}canvas{display:block}</style>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js"}}</script>
</head><body><script type="module">
import * as THREE from 'three';
const P = { count:${p.count}, gravity:${p.gravity}, size:${p.size}, spread:${p.spread}, color:'${p.color}', spin:${p.spin} };
const renderer = new THREE.WebGLRenderer({antialias:false,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth<768?1.5:2));
renderer.setSize(innerWidth, innerHeight); document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth/innerHeight, .1, 100); camera.position.z = 10;
const N = innerWidth<768 ? P.count/2 : P.count;
const home=new Float32Array(N*3), pos=new Float32Array(N*3), vel=new Float32Array(N*3);
for(let i=0;i<N;i++){const r=P.spread*Math.pow(Math.random(),.6),a=Math.random()*6.283;
  home[i*3]=Math.cos(a)*r; home[i*3+1]=(Math.random()-.5)*P.spread*.45; home[i*3+2]=Math.sin(a)*r;
  pos.set(home.subarray(i*3,i*3+3),i*3);}
const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
const dot=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');
  const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');
  g.addColorStop(.4,'rgba(255,255,255,.85)');g.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
scene.add(new THREE.Points(geo,new THREE.PointsMaterial({size:P.size*.085,color:P.color,map:dot,transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending})));
const mouse=new THREE.Vector3(999,999,0), ray=new THREE.Raycaster(), plane=new THREE.Plane(new THREE.Vector3(0,0,1),0);
addEventListener('pointermove',e=>{ray.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1),camera);ray.ray.intersectPlane(plane,mouse);});
let angle=0,prev=performance.now();
(function tick(now){requestAnimationFrame(tick);const dt=Math.min(.05,(now-prev)/1000);prev=now;angle+=dt*P.spin*.12;
  const cos=Math.cos(angle),sin=Math.sin(angle);
  for(let i=0;i<N;i++){const ix=i*3,hx=home[ix]*cos-home[ix+2]*sin,hz=home[ix]*sin+home[ix+2]*cos;
    let ax=(hx-pos[ix])*2.2,ay=(home[ix+1]-pos[ix+1])*2.2,az=(hz-pos[ix+2])*2.2;
    const dx=mouse.x-pos[ix],dy=mouse.y-pos[ix+1],d2=dx*dx+dy*dy+.6;
    if(d2<30){const f=P.gravity*14/d2;ax+=dx*f;ay+=dy*f;}
    vel[ix]=(vel[ix]+ax*dt)*.92;vel[ix+1]=(vel[ix+1]+ay*dt)*.92;vel[ix+2]=(vel[ix+2]+az*dt)*.92;
    pos[ix]+=vel[ix]*dt;pos[ix+1]+=vel[ix+1]*dt;pos[ix+2]+=vel[ix+2]*dt;}
  geo.attributes.position.needsUpdate=true;renderer.render(scene,camera);})(prev);
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();});
</script></body></html>`;
