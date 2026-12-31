import * as THREE from 'three';
import { cappedDpr, isMobile, rafLoop, softDotCanvas } from '../lib/perf';
import type { EffectModule, Params } from '../lib/types';

const SHAPES = ['fx', 'heart', 'star'];
function sampleShape(shape: string, count: number): Float32Array {
  const S = 220;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff';
  if (shape === 'fx') {
    x.font = '900 120px system-ui, sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('FX', S / 2, S / 2 + 6);
  } else if (shape === 'heart') {
    x.beginPath();
    x.moveTo(S / 2, S * 0.86);
    x.bezierCurveTo(S * 0.05, S * 0.55, S * 0.12, S * 0.12, S * 0.34, S * 0.14);
    x.bezierCurveTo(S * 0.46, S * 0.16, S / 2, S * 0.26, S / 2, S * 0.34);
    x.bezierCurveTo(S / 2, S * 0.26, S * 0.54, S * 0.16, S * 0.66, S * 0.14);
    x.bezierCurveTo(S * 0.88, S * 0.12, S * 0.95, S * 0.55, S / 2, S * 0.86);
    x.fill();
  } else {
    x.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? S * 0.2 : S * 0.44;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const px = S / 2 + Math.cos(a) * r, py = S / 2 + Math.sin(a) * r;
      i ? x.lineTo(px, py) : x.moveTo(px, py);
    }
    x.closePath(); x.fill();
  }
  const data = x.getImageData(0, 0, S, S).data;
  const pts: number[] = [];
  const step = 3;
  for (let yy = 0; yy < S; yy += step)
    for (let xx = 0; xx < S; xx += step)
      if (data[(yy * S + xx) * 4 + 3] > 128) pts.push(xx, yy);
  const out = new Float32Array(count * 3);
  const scale = 8.4 / S;
  for (let i = 0; i < count; i++) {
    const j = Math.floor(Math.random() * (pts.length / 2)) * 2;
    out[i * 3] = (pts[j] - S / 2) * scale + (Math.random() - 0.5) * 0.05;
    out[i * 3 + 1] = -(pts[j + 1] - S / 2) * scale + (Math.random() - 0.5) * 0.05;
    out[i * 3 + 2] = (Math.random() - 0.5) * 0.4;
  }
  return out;
}

export const mount: EffectModule['mount'] = (el, p, onFps) => {
  let params = { ...p };
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
  renderer.setPixelRatio(cappedDpr());
  el.appendChild(renderer.domElement);
  renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:none;cursor:pointer';
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
  camera.position.z = 10;
  const material = new THREE.PointsMaterial({
    size: Number(params.size) * 0.075, color: String(params.color),
    map: new THREE.CanvasTexture(softDotCanvas()),
    transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  let points: THREE.Points | null = null;
  let count = 0, pos = new Float32Array(0), vel = new Float32Array(0), target = new Float32Array(0);
  const build = (shape: string) => {
    count = Math.round(Number(params.count) * (isMobile() ? 0.6 : 1));
    target = sampleShape(shape, count);
    if (pos.length !== count * 3) {
      pos = new Float32Array(count * 3); vel = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        pos[i * 3] = target[i * 3] + (Math.random() - 0.5) * 5;
        pos[i * 3 + 1] = target[i * 3 + 1] + (Math.random() - 0.5) * 5;
        pos[i * 3 + 2] = target[i * 3 + 2];
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (points) { points.geometry.dispose(); points.geometry = geo; }
    else { points = new THREE.Points(geo, material); scene.add(points); }
  };
  build(String(params.shape));
  const mouse = new THREE.Vector3(999, 999, 0);
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const onMove = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    ray.ray.intersectPlane(plane, mouse);
  };
  const onLeave = () => mouse.set(999, 999, 0);
  const onClick = () => {
    const next = SHAPES[(SHAPES.indexOf(String(params.shape)) + 1) % SHAPES.length];
    params.shape = next;
    target = sampleShape(next, count);
    el.dispatchEvent(new CustomEvent('fx-param', { detail: { key: 'shape', value: next } }));
  };
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerleave', onLeave);
  el.addEventListener('click', onClick);
  const resize = () => {
    const w = el.clientWidth || 1, h = el.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize); ro.observe(el);
  const loop = rafLoop(el, (_t, dt) => {
    const repel = Number(params.repel) * 22;
    for (let i = 0; i < count; i++) {
      const ix = i * 3;
      let ax = (target[ix] - pos[ix]) * 9, ay = (target[ix + 1] - pos[ix + 1]) * 9, az = (target[ix + 2] - pos[ix + 2]) * 9;
      const dx = pos[ix] - mouse.x, dy = pos[ix + 1] - mouse.y;
      const d2 = dx * dx + dy * dy + 0.25;
      if (d2 < 4) { const f = repel / d2; ax += dx * f; ay += dy * f; }
      vel[ix] = (vel[ix] + ax * dt) * 0.86;
      vel[ix + 1] = (vel[ix + 1] + ay * dt) * 0.86;
      vel[ix + 2] = (vel[ix + 2] + az * dt) * 0.86;
      pos[ix] += vel[ix] * dt; pos[ix + 1] += vel[ix + 1] * dt; pos[ix + 2] += vel[ix + 2] * dt;
    }
    if (points) (points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    renderer.render(scene, camera);
  }, onFps);
  let timer = 0;
  return {
    update(np: Params) {
      const shapeChanged = np.shape !== params.shape;
      const countChanged = np.count !== params.count;
      params = { ...np };
      material.size = Number(params.size) * 0.075;
      material.color.set(String(params.color));
      if (countChanged) { clearTimeout(timer); timer = window.setTimeout(() => build(String(params.shape)), 180); }
      else if (shapeChanged) target = sampleShape(String(params.shape), count);
    },
    destroy() {
      loop.destroy(); ro.disconnect();
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('click', onClick);
      points?.geometry.dispose(); material.dispose(); renderer.dispose();
      renderer.domElement.remove();
    },
  };
};

export const snippet: EffectModule['snippet'] = (p) => `<!doctype html>
<!-- 文字粒子形变 — 动效实验室 MotionFX Lab (MIT)。点击切换形状；把 draw() 换成画你的 Logo 图片即可采样 -->
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>文字粒子形变</title><style>body{margin:0;background:#0c0c0e;overflow:hidden}canvas{display:block;cursor:pointer}</style>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js"}}</script>
</head><body><script type="module">
import * as THREE from 'three';
const P={shape:'${p.shape}',count:${p.count},size:${p.size},repel:${p.repel},color:'${p.color}'};
const SHAPES=['fx','heart','star'];
function sample(shape,count){const S=220,c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d');x.fillStyle='#fff';
  if(shape==='fx'){x.font='900 120px system-ui';x.textAlign='center';x.textBaseline='middle';x.fillText('FX',S/2,S/2+6);}
  else if(shape==='heart'){x.beginPath();x.moveTo(S/2,S*.86);x.bezierCurveTo(S*.05,S*.55,S*.12,S*.12,S*.34,S*.14);x.bezierCurveTo(S*.46,S*.16,S/2,S*.26,S/2,S*.34);x.bezierCurveTo(S/2,S*.26,S*.54,S*.16,S*.66,S*.14);x.bezierCurveTo(S*.88,S*.12,S*.95,S*.55,S/2,S*.86);x.fill();}
  else{x.beginPath();for(let i=0;i<10;i++){const r=i%2?S*.2:S*.44,a=i/10*6.283-1.571,px=S/2+Math.cos(a)*r,py=S/2+Math.sin(a)*r;i?x.lineTo(px,py):x.moveTo(px,py);}x.closePath();x.fill();}
  const d=x.getImageData(0,0,S,S).data,pts=[];
  for(let yy=0;yy<S;yy+=3)for(let xx=0;xx<S;xx+=3)if(d[(yy*S+xx)*4+3]>128)pts.push(xx,yy);
  const out=new Float32Array(count*3),sc=8.4/S;
  for(let i=0;i<count;i++){const j=Math.floor(Math.random()*(pts.length/2))*2;
    out[i*3]=(pts[j]-S/2)*sc;out[i*3+1]=-(pts[j+1]-S/2)*sc;out[i*3+2]=(Math.random()-.5)*.4;}
  return out;}
const renderer=new THREE.WebGLRenderer({antialias:false,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<768?1.5:2));
renderer.setSize(innerWidth,innerHeight);document.body.appendChild(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,.1,100);camera.position.z=10;
const N=innerWidth<768?P.count*.6:P.count;
let target=sample(P.shape,N);const pos=new Float32Array(N*3),vel=new Float32Array(N*3);
for(let i=0;i<N;i++){pos[i*3]=(Math.random()-.5)*14;pos[i*3+1]=(Math.random()-.5)*8;}
const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
const dot=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');
  const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');
  g.addColorStop(.4,'rgba(255,255,255,.85)');g.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
scene.add(new THREE.Points(geo,new THREE.PointsMaterial({size:P.size*.075,color:P.color,map:dot,transparent:true,opacity:.95,depthWrite:false,blending:THREE.AdditiveBlending})));
const mouse=new THREE.Vector3(999,999,0),ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,0,1),0);
addEventListener('pointermove',e=>{ray.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1),camera);ray.ray.intersectPlane(plane,mouse);});
addEventListener('click',()=>{P.shape=SHAPES[(SHAPES.indexOf(P.shape)+1)%3];target=sample(P.shape,N);});
let prev=performance.now();
(function tick(now){requestAnimationFrame(tick);const dt=Math.min(.05,(now-prev)/1000);prev=now;
  for(let i=0;i<N;i++){const ix=i*3;let ax=(target[ix]-pos[ix])*9,ay=(target[ix+1]-pos[ix+1])*9,az=(target[ix+2]-pos[ix+2])*9;
    const dx=pos[ix]-mouse.x,dy=pos[ix+1]-mouse.y,d2=dx*dx+dy*dy+.25;
    if(d2<4){const f=P.repel*22/d2;ax+=dx*f;ay+=dy*f;}
    vel[ix]=(vel[ix]+ax*dt)*.86;vel[ix+1]=(vel[ix+1]+ay*dt)*.86;vel[ix+2]=(vel[ix+2]+az*dt)*.86;
    pos[ix]+=vel[ix]*dt;pos[ix+1]+=vel[ix+1]*dt;pos[ix+2]+=vel[ix+2]*dt;}
  geo.attributes.position.needsUpdate=true;renderer.render(scene,camera);})(prev);
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();});
</script></body></html>`;
