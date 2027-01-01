import { rafLoop, reducedMotion } from '../lib/perf';
import type { EffectModule, Params } from '../lib/types';

type Item = { id: string; title: string; cat: string; catLabel: string; hue: string; note: string };
const ITEMS: Item[] = [
  { id: 'nebula', title: '粒子星云', cat: 'three', catLabel: 'Three.js', hue: '#ffd60a', note: '上万粒子 · 鼠标引力' },
  { id: 'glass', title: '玻璃折射', cat: 'three', catLabel: 'Three.js', hue: '#38bdf8', note: '色散边缘光 · 可拖拽' },
  { id: 'textfx', title: '文字粒子', cat: 'three', catLabel: 'Three.js', hue: '#a78bfa', note: '采样形变 · 推开回弹' },
  { id: 'race', title: '竞速图', cat: 'chart', catLabel: '图表', hue: '#34d399', note: '排名动画 · 可换数据' },
  { id: 'dash', title: '实时大屏', cat: 'chart', catLabel: '图表', hue: '#fb7185', note: '三图联动 · 流式刷新' },
  { id: 'tree', title: '树图下钻', cat: 'chart', catLabel: '图表', hue: '#f59e0b', note: '面积占比 · 点击下钻' },
  { id: 'magnet', title: '磁吸光标', cat: 'interaction', catLabel: '交互', hue: '#22d3ee', note: '流体拖尾 · 弹性回位' },
  { id: 'split', title: '文字入场', cat: 'interaction', catLabel: '交互', hue: '#e879f9', note: '逐字升起 · 遮罩' },
  { id: 'flip', title: 'Flip 转场', cat: 'interaction', catLabel: '交互', hue: '#facc15', note: '就是你现在看的这个' },
];
const FILTERS = [
  { key: 'all', label: '全部' }, { key: 'three', label: 'Three.js' },
  { key: 'chart', label: '图表' }, { key: 'interaction', label: '交互' },
];
const EASES: Record<string, string> = {
  spring: 'cubic-bezier(.22,1.35,.36,1)',
  smooth: 'cubic-bezier(.22,1,.36,1)',
  bounce: 'cubic-bezier(.34,1.56,.64,1)',
  linear: 'linear',
};

export const mount: EffectModule['mount'] = (el, p, onFps) => {
  let params = { ...p };
  let filter = 'all';
  let layout: 'grid' | 'list' = 'grid';
  let order = ITEMS.map((i) => i.id);
  el.style.overflow = 'hidden';

  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;padding:14px;gap:12px;box-sizing:border-box';
  const bar = document.createElement('div');
  // padding-right 避开预览区右上角的 FPS/全屏浮层，按钮不被挡
  bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;flex:none;padding-right:150px';
  const stage = document.createElement('div');
  stage.style.cssText = 'position:relative;flex:1;overflow:auto;min-height:0;padding:2px';
  const grid = document.createElement('div');
  wrap.append(bar, stage);
  stage.appendChild(grid);
  el.appendChild(wrap);

  const cards = new Map<string, HTMLElement>();
  for (const item of ITEMS) {
    const card = document.createElement('article');
    card.dataset.id = item.id;
    card.style.cssText = 'border-radius:16px;padding:14px;box-sizing:border-box;color:#111;overflow:hidden;' +
      `background:linear-gradient(140deg,${item.hue},${item.hue}99);transform-origin:top left;will-change:transform`;
    card.innerHTML = `<div style="font-size:11px;font-weight:800;letter-spacing:.12em;opacity:.65">${item.catLabel.toUpperCase()}</div>` +
      `<div style="font-size:20px;font-weight:900;margin-top:4px">${item.title}</div>` +
      `<div style="font-size:12px;font-weight:600;opacity:.75;margin-top:3px">${item.note}</div>`;
    cards.set(item.id, card);
  }

  const btnStyle = (active: boolean) =>
    'padding:7px 14px;border-radius:999px;font-size:13px;font-weight:800;cursor:pointer;flex:none;' +
    `border:1px solid rgba(255,255,255,.28);background:${active ? String(params.color) : 'rgba(255,255,255,.09)'};color:${active ? '#111' : '#e4e4e7'}`;
  const filterBtns = new Map<string, HTMLButtonElement>();
  for (const f of FILTERS) {
    const b = document.createElement('button');
    b.textContent = f.label;
    b.addEventListener('click', () => { if (filter !== f.key) flip(() => { filter = f.key; apply(); }); });
    filterBtns.set(f.key, b);
    bar.appendChild(b);
  }
  const spacer = document.createElement('span');
  spacer.style.flex = '1';
  const shuffleBtn = document.createElement('button');
  shuffleBtn.textContent = '打乱顺序';
  shuffleBtn.addEventListener('click', () => flip(() => {
    order = [...order].sort(() => Math.random() - 0.5);
    apply();
  }));
  const layoutBtn = document.createElement('button');
  layoutBtn.addEventListener('click', () => flip(() => {
    layout = layout === 'grid' ? 'list' : 'grid';
    apply();
  }));
  bar.append(spacer, shuffleBtn, layoutBtn);

  function paintBar() {
    filterBtns.forEach((b, k) => { b.style.cssText = btnStyle(k === filter); });
    shuffleBtn.style.cssText = btnStyle(false);
    layoutBtn.style.cssText = btnStyle(false);
    layoutBtn.textContent = layout === 'grid' ? '切到列表' : '切到网格';
  }

  function apply() {
    paintBar();
    grid.style.cssText = layout === 'grid'
      ? 'display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(140px,1fr))'
      : 'display:flex;flex-direction:column;gap:10px';
    for (const id of order) {
      const item = ITEMS.find((i) => i.id === id)!;
      const card = cards.get(id)!;
      card.style.height = layout === 'grid' ? '118px' : '72px';
      card.style.display = filter === 'all' || item.cat === filter ? '' : 'none';
      grid.appendChild(card);
    }
  }

  /** FLIP 四步：First 记录旧位置 → Last 应用新布局 → Invert 用 transform 倒回旧位置 → Play 播到原位 */
  function flip(mutate: () => void) {
    const dur = reducedMotion() ? 0 : Number(params.duration);
    cards.forEach((c) => c.getAnimations().forEach((a) => a.cancel()));
    const first = new Map<string, DOMRect>();
    cards.forEach((c, id) => { if (c.style.display !== 'none') first.set(id, c.getBoundingClientRect()); });
    mutate();
    if (!dur) return;
    const ease = EASES[String(params.ease)] ?? EASES.spring;
    const stagger = Number(params.stagger);
    const wrapRect = wrap.getBoundingClientRect();
    let i = 0;
    cards.forEach((card, id) => {
      const before = first.get(id);
      const visible = card.style.display !== 'none';
      if (before && !visible) {
        if (!params.fade) return;
        const ghost = card.cloneNode(true) as HTMLElement;
        ghost.style.cssText += `;position:absolute;left:${before.left - wrapRect.left}px;top:${before.top - wrapRect.top}px;` +
          `width:${before.width}px;height:${before.height}px;margin:0;pointer-events:none;z-index:5;display:block`;
        wrap.appendChild(ghost);
        ghost.animate(
          [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.88)' }],
          { duration: dur * 0.55, easing: 'ease-in', fill: 'forwards' },
        ).onfinish = () => ghost.remove();
        return;
      }
      if (!visible) return;
      const after = card.getBoundingClientRect();
      const delay = i++ * stagger;
      if (!before) {
        if (params.fade) {
          card.animate(
            [{ opacity: 0, transform: 'scale(.82) translateY(14px)' }, { opacity: 1, transform: 'none' }],
            { duration: dur, delay, easing: ease, fill: 'backwards' },
          );
        }
        return;
      }
      const dx = before.left - after.left;
      const dy = before.top - after.top;
      const sx = params.scale ? Math.max(0.4, Math.min(2.5, before.width / after.width)) : 1;
      const sy = params.scale ? Math.max(0.4, Math.min(2.5, before.height / after.height)) : 1;
      if (!dx && !dy && sx === 1 && sy === 1) return;
      card.animate(
        [{ transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})` }, { transform: 'none' }],
        { duration: dur, delay, easing: ease, fill: 'backwards' },
      );
    });
  }

  apply();
  const loop = rafLoop(el, () => {}, onFps);
  return {
    update(np: Params) { params = { ...np }; paintBar(); },
    destroy() { loop.destroy(); el.innerHTML = ''; },
  };
};

export const snippet: EffectModule['snippet'] = (p) => `<!doctype html>
<!-- Flip 转场 — 动效实验室 MotionFX Lab (MIT)。点筛选/打乱/切布局，卡片用 FLIP 技术平滑飞到新位置；把 ITEMS 换成你的数据 -->
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Flip 转场</title><style>body{margin:0;background:#0c0c0e;font-family:system-ui;color:#e4e4e7}
#w{position:relative;max-width:960px;margin:0 auto;padding:18px;box-sizing:border-box}
#bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:14px}
button{padding:7px 14px;border-radius:999px;font-size:13px;font-weight:800;cursor:pointer;border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.09);color:#e4e4e7}
button.on{background:${p.color};color:#111}
#g.grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(140px,1fr))}
#g.list{display:flex;flex-direction:column;gap:10px}
.card{border-radius:16px;padding:14px;box-sizing:border-box;color:#111;overflow:hidden;transform-origin:top left;will-change:transform}
.cat{font-size:11px;font-weight:800;letter-spacing:.12em;opacity:.65}.t{font-size:20px;font-weight:900;margin-top:4px}
.n{font-size:12px;font-weight:600;opacity:.75;margin-top:3px}</style></head>
<body><div id="w"><div id="bar"></div><div id="g" class="grid"></div></div><script>
const P={duration:${p.duration},stagger:${p.stagger},ease:'${p.ease}',scale:${p.scale},fade:${p.fade}};
const EASES={spring:'cubic-bezier(.22,1.35,.36,1)',smooth:'cubic-bezier(.22,1,.36,1)',bounce:'cubic-bezier(.34,1.56,.64,1)',linear:'linear'};
const ITEMS=${JSON.stringify(ITEMS)};
let filter='all',layout='grid',order=ITEMS.map(i=>i.id);
const wrap=document.getElementById('w'),bar=document.getElementById('bar'),grid=document.getElementById('g');
const cards=new Map();
for(const item of ITEMS){const c=document.createElement('article');c.className='card';
  c.style.background='linear-gradient(140deg,'+item.hue+','+item.hue+'99)';
  c.innerHTML='<div class="cat">'+item.catLabel.toUpperCase()+'</div><div class="t">'+item.title+'</div><div class="n">'+item.note+'</div>';
  cards.set(item.id,c);}
const fBtns=new Map();
for(const f of [{k:'all',l:'全部'},{k:'three',l:'Three.js'},{k:'chart',l:'图表'},{k:'interaction',l:'交互'}]){
  const b=document.createElement('button');b.textContent=f.l;
  b.onclick=()=>{if(filter!==f.k)flip(()=>{filter=f.k;apply();});};fBtns.set(f.k,b);bar.appendChild(b);}
const sp=document.createElement('span');sp.style.flex='1';bar.appendChild(sp);
const sh=document.createElement('button');sh.textContent='打乱顺序';
sh.onclick=()=>flip(()=>{order=[...order].sort(()=>Math.random()-.5);apply();});bar.appendChild(sh);
const lb=document.createElement('button');
lb.onclick=()=>flip(()=>{layout=layout==='grid'?'list':'grid';apply();});bar.appendChild(lb);
function apply(){fBtns.forEach((b,k)=>b.classList.toggle('on',k===filter));
  lb.textContent=layout==='grid'?'切到列表':'切到网格';grid.className=layout;
  for(const id of order){const item=ITEMS.find(i=>i.id===id),c=cards.get(id);
    c.style.height=layout==='grid'?'118px':'72px';
    c.style.display=filter==='all'||item.cat===filter?'':'none';grid.appendChild(c);}}
function flip(mutate){const dur=matchMedia('(prefers-reduced-motion: reduce)').matches?0:P.duration;
  cards.forEach(c=>c.getAnimations().forEach(a=>a.cancel()));
  const first=new Map();cards.forEach((c,id)=>{if(c.style.display!=='none')first.set(id,c.getBoundingClientRect());});
  mutate();if(!dur)return;
  const ease=EASES[P.ease]||EASES.spring,wr=wrap.getBoundingClientRect();let i=0;
  cards.forEach((card,id)=>{const before=first.get(id),visible=card.style.display!=='none';
    if(before&&!visible){if(!P.fade)return;const g=card.cloneNode(true);
      g.style.cssText+=';position:absolute;left:'+(before.left-wr.left)+'px;top:'+(before.top-wr.top)+
        'px;width:'+before.width+'px;height:'+before.height+'px;margin:0;pointer-events:none;z-index:5;display:block';
      wrap.appendChild(g);
      g.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(.88)'}],
        {duration:dur*.55,easing:'ease-in',fill:'forwards'}).onfinish=()=>g.remove();return;}
    if(!visible)return;const after=card.getBoundingClientRect(),delay=i++*P.stagger;
    if(!before){if(P.fade)card.animate([{opacity:0,transform:'scale(.82) translateY(14px)'},{opacity:1,transform:'none'}],
      {duration:dur,delay,easing:ease,fill:'backwards'});return;}
    const dx=before.left-after.left,dy=before.top-after.top;
    const sx=P.scale?Math.max(.4,Math.min(2.5,before.width/after.width)):1;
    const sy=P.scale?Math.max(.4,Math.min(2.5,before.height/after.height)):1;
    if(!dx&&!dy&&sx===1&&sy===1)return;
    card.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+sx+','+sy+')'},{transform:'none'}],
      {duration:dur,delay,easing:ease,fill:'backwards'});});}
apply();
<\/script></body></html>`;
