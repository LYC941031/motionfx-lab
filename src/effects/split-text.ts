import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { FpsMeter, reducedMotion } from '../lib/perf';
import type { EffectModule, Params } from '../lib/types';

gsap.registerPlugin(SplitText);

export const mount: EffectModule['mount'] = (el, p, onFps) => {
  let params = { ...p };
  let text = '顶级动效，每天一个';
  el.innerHTML = `
    <div class="flex h-full flex-col items-center justify-center gap-5 px-5 text-center">
      <h2 data-title class="max-w-full text-4xl font-black leading-tight sm:text-6xl" style="color:#fff"></h2>
      <p class="text-sm" style="color:#a1a1aa">改参数或点「重播」再看一遍</p>
    </div>`;
  const title = el.querySelector('[data-title]') as HTMLElement;
  let split: SplitText | null = null;
  const play = () => {
    split?.revert();
    title.textContent = text;
    if (reducedMotion()) return;
    const mode = String(params.mode);
    split = new SplitText(title, {
      type: mode, mask: mode === 'lines' ? 'lines' : mode,
      aria: 'auto',
    } as any);
    const targets = (split as any)[mode] as HTMLElement[];
    gsap.fromTo(targets,
      { yPercent: 115, opacity: 0 },
      { yPercent: 0, opacity: 1, duration: Number(params.duration),
        ease: String(params.ease), stagger: Number(params.stagger), overwrite: true });
  };
  play();
  const meter = new FpsMeter(onFps);
  let raf = 0;
  const tick = (t: number) => { meter.tick(t); raf = requestAnimationFrame(tick); };
  raf = requestAnimationFrame(tick);
  let roTimer = 0;
  const ro = new ResizeObserver(() => {
    clearTimeout(roTimer);
    roTimer = window.setTimeout(() => { if (params.mode === 'lines') play(); }, 250);
  });
  ro.observe(el);
  return {
    update(np: Params) { params = { ...np }; play(); },
    action(name: string, payload?: unknown) {
      if (name === 'replay') play();
      if (name === 'custom-text' && typeof payload === 'string' && payload.trim()) {
        text = payload.trim().slice(0, 40);
        play();
      }
    },
    destroy() {
      cancelAnimationFrame(raf); ro.disconnect();
      split?.revert();
      el.innerHTML = '';
    },
  };
};

export const snippet: EffectModule['snippet'] = (p) => `<!doctype html>
<!-- SplitText 文字入场 — 动效实验室 MotionFX Lab (MIT)。GSAP 3.13 起 SplitText 免费 -->
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>文字入场</title><style>body{margin:0;background:#0c0c0e;color:#fff;height:100vh;display:flex;flex-direction:column;gap:20px;align-items:center;justify-content:center;font-family:system-ui}
h1{font-size:clamp(36px,8vw,72px);margin:0;text-align:center;padding:0 16px}
button{border:0;border-radius:999px;padding:10px 22px;font-weight:700;background:#ffd60a;cursor:pointer}</style>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/gsap.min.js"><\/script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/SplitText.min.js"><\/script></head>
<body><h1 id="t">顶级动效，每天一个</h1><button id="r">重播</button><script>
const P={mode:'${p.mode}',stagger:${p.stagger},duration:${p.duration},ease:'${p.ease}'};
gsap.registerPlugin(SplitText);
let split;
function play(){split&&split.revert();
  split=new SplitText('#t',{type:P.mode,mask:P.mode,aria:'auto'});
  gsap.fromTo(split[P.mode],{yPercent:115,opacity:0},
    {yPercent:0,opacity:1,duration:P.duration,ease:P.ease,stagger:P.stagger});}
play();document.getElementById('r').onclick=play;
<\/script></body></html>`;
