import gsap from 'gsap';
import { FpsMeter, reducedMotion } from '../lib/perf';
import type { EffectModule, Params } from '../lib/types';

export const mount: EffectModule['mount'] = (el, p, onFps) => {
  let params = { ...p };
  el.innerHTML = `
    <div class="relative flex h-full flex-col items-center justify-center gap-6 overflow-hidden" style="touch-action:pan-y">
      <p class="px-4 text-center text-sm" style="color:#a1a1aa">移动鼠标 / 手指划过：按钮会被磁吸，光标带流体拖尾</p>
      <div class="flex flex-wrap items-center justify-center gap-4 px-4">
        <button data-mag class="rounded-full px-7 py-3.5 font-bold text-black" style="background:var(--accent)">磁吸按钮</button>
        <button data-mag class="rounded-full border px-7 py-3.5 font-bold" style="border-color:#3f3f46;color:#fff">另一个</button>
        <button data-mag class="rounded-2xl px-6 py-3 font-bold text-black" style="background:#fff;color:#111">方形也行</button>
      </div>
      <div data-trail class="pointer-events-none absolute inset-0"></div>
    </div>`;
  const wrap = el.firstElementChild as HTMLElement;
  const trailBox = el.querySelector('[data-trail]') as HTMLElement;
  const btns = [...el.querySelectorAll<HTMLElement>('[data-mag]')];
  const setters = btns.map((b) => ({
    x: gsap.quickTo(b, 'x', { duration: 0.4, ease: 'power3.out' }),
    y: gsap.quickTo(b, 'y', { duration: 0.4, ease: 'power3.out' }),
  }));
  let dots: HTMLElement[] = [];
  let pts: { x: number; y: number }[] = [];
  const buildTrail = () => {
    trailBox.innerHTML = '';
    const n = reducedMotion() ? 0 : Number(params.trail);
    dots = []; pts = [];
    for (let i = 0; i < n; i++) {
      const d = document.createElement('div');
      const s = 14 - (i / Math.max(1, n)) * 10;
      d.style.cssText = `position:absolute;left:0;top:0;width:${s}px;height:${s}px;border-radius:50%;background:${params.color};opacity:${0.85 - (i / Math.max(1, n)) * 0.7};transform:translate(-100px,-100px)`;
      trailBox.appendChild(d);
      dots.push(d); pts.push({ x: -100, y: -100 });
    }
  };
  buildTrail();
  const pointer = { x: -100, y: -100, active: false };
  const onMove = (e: PointerEvent) => {
    const r = wrap.getBoundingClientRect();
    pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; pointer.active = true;
    if (reducedMotion()) return;
    btns.forEach((b, i) => {
      const br = b.getBoundingClientRect();
      const cx = br.left - r.left + br.width / 2, cy = br.top - r.top + br.height / 2;
      const dx = pointer.x - cx, dy = pointer.y - cy;
      const dist = Math.hypot(dx, dy);
      const radius = Number(params.radius);
      if (dist < radius) {
        const f = Number(params.strength) * (1 - dist / radius) + Number(params.strength) * 0.35;
        setters[i].x(dx * f); setters[i].y(dy * f);
      } else { setters[i].x(0); setters[i].y(0); }
    });
  };
  const onLeave = () => {
    pointer.active = false;
    btns.forEach((b) => gsap.to(b, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1,0.4)' }));
  };
  wrap.addEventListener('pointermove', onMove);
  wrap.addEventListener('pointerleave', onLeave);
  const meter = new FpsMeter(onFps);
  let raf = 0;
  const tick = (t: number) => {
    meter.tick(t);
    let px = pointer.x, py = pointer.y;
    dots.forEach((d, i) => {
      const pt = pts[i];
      pt.x += (px - pt.x) * 0.32; pt.y += (py - pt.y) * 0.32;
      d.style.transform = `translate(${pt.x - 7}px,${pt.y - 7}px)`;
      px = pt.x; py = pt.y;
    });
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return {
    update(np: Params) {
      const trailChanged = np.trail !== params.trail || np.color !== params.color;
      params = { ...np };
      if (trailChanged) buildTrail();
    },
    destroy() {
      cancelAnimationFrame(raf);
      wrap.removeEventListener('pointermove', onMove);
      wrap.removeEventListener('pointerleave', onLeave);
      gsap.killTweensOf(btns);
      el.innerHTML = '';
    },
  };
};

export const snippet: EffectModule['snippet'] = (p) => `<!doctype html>
<!-- 磁吸按钮 + 流体光标 — 动效实验室 MotionFX Lab (MIT) -->
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>磁吸按钮</title><style>body{margin:0;background:#0c0c0e;height:100vh;display:flex;gap:16px;align-items:center;justify-content:center;overflow:hidden}
button{border:0;border-radius:999px;padding:14px 28px;font-weight:700;background:#ffd60a;cursor:pointer}
.dot{position:fixed;left:0;top:0;border-radius:50%;pointer-events:none}</style>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/gsap.min.js"><\/script></head>
<body><button data-mag>磁吸按钮</button><button data-mag>另一个</button><script>
const P={strength:${p.strength},radius:${p.radius},trail:${p.trail},color:'${p.color}'};
const btns=[...document.querySelectorAll('[data-mag]')];
const setters=btns.map(b=>({x:gsap.quickTo(b,'x',{duration:.4,ease:'power3.out'}),y:gsap.quickTo(b,'y',{duration:.4,ease:'power3.out'})}));
const dots=[],pts=[];
for(let i=0;i<P.trail;i++){const d=document.createElement('div');d.className='dot';
  const s=14-i/Math.max(1,P.trail)*10;
  d.style.cssText='width:'+s+'px;height:'+s+'px;background:'+P.color+';opacity:'+(.85-i/Math.max(1,P.trail)*.7);
  document.body.appendChild(d);dots.push(d);pts.push({x:-100,y:-100});}
const pointer={x:-100,y:-100};
addEventListener('pointermove',e=>{pointer.x=e.clientX;pointer.y=e.clientY;
  btns.forEach((b,i)=>{const r=b.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
    const dx=pointer.x-cx,dy=pointer.y-cy,dist=Math.hypot(dx,dy);
    if(dist<P.radius){const f=P.strength*(1-dist/P.radius)+P.strength*.35;setters[i].x(dx*f);setters[i].y(dy*f);}
    else{setters[i].x(0);setters[i].y(0);}});});
(function tick(){requestAnimationFrame(tick);let px=pointer.x,py=pointer.y;
  dots.forEach((d,i)=>{const pt=pts[i];pt.x+=(px-pt.x)*.32;pt.y+=(py-pt.y)*.32;
    d.style.transform='translate('+(pt.x-7)+'px,'+(pt.y-7)+'px)';px=pt.x;py=pt.y;});})();
<\/script></body></html>`;
