import { FpsMeter, reducedMotion } from '../lib/perf';
import type { EffectModule, Params } from '../lib/types';

type Node = { name: string; value?: number; children?: Node[] };
type Rect = { x: number; y: number; w: number; h: number };

const DATA: Node[] = [
  { name: '云服务', children: [
    { name: '计算', children: [{ name: '虚拟机', value: 420 }, { name: '容器', value: 310 }, { name: '函数计算', value: 180 }] },
    { name: '存储', children: [{ name: '对象存储', value: 260 }, { name: '块存储', value: 150 }, { name: '归档', value: 70 }] },
    { name: '数据库', children: [{ name: '关系型', value: 300 }, { name: '缓存', value: 140 }, { name: '向量库', value: 95 }] },
  ]},
  { name: 'AI 产品', children: [
    { name: '大模型 API', children: [{ name: '对话', value: 380 }, { name: '代码', value: 240 }, { name: '多模态', value: 160 }] },
    { name: '智能体', children: [{ name: '客服', value: 130 }, { name: '办公', value: 110 }] },
    { name: '语音视觉', children: [{ name: '语音合成', value: 85 }, { name: '图像生成', value: 175 }] },
  ]},
  { name: '企业软件', children: [
    { name: '协同办公', children: [{ name: '文档', value: 200 }, { name: '会议', value: 165 }] },
    { name: '数据平台', children: [{ name: 'BI 报表', value: 145 }, { name: '数据治理', value: 90 }] },
    { name: '安全', children: [{ name: '身份认证', value: 120 }, { name: '审计', value: 65 }] },
  ]},
  { name: '硬件', children: [
    { name: '边缘盒子', value: 95 }, { name: '智能终端', value: 75 }, { name: '配件', value: 40 },
  ]},
];

const PALETTE = ['#ffd60a', '#38bdf8', '#a78bfa', '#34d399', '#fb7185', '#f59e0b', '#22d3ee', '#e879f9'];
const sum = (n: Node): number => (n.children ? n.children.reduce((a, c) => a + sum(c), 0) : (n.value ?? 0));

function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

/** Squarified treemap 布局：把 values 按面积比例切进 rect，尽量让色块接近正方形 */
function squarify(values: number[], rect: Rect): Rect[] {
  const total = values.reduce((a, b) => a + b, 0) || 1;
  const areas = values.map((v) => (v / total) * rect.w * rect.h);
  const out: Rect[] = new Array(values.length);
  let { x, y, w, h } = rect;
  let row: number[] = [];
  const worst = (idx: number[], side: number) => {
    const s = idx.reduce((a, i) => a + areas[i], 0);
    const mx = Math.max(...idx.map((i) => areas[i]));
    const mn = Math.min(...idx.map((i) => areas[i]));
    return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn));
  };
  const layoutRow = () => {
    const s = row.reduce((a, i) => a + areas[i], 0);
    if (w >= h) {
      const rw = s / h; let cy = y;
      for (const i of row) { const rh = areas[i] / rw; out[i] = { x, y: cy, w: rw, h: rh }; cy += rh; }
      x += rw; w -= rw;
    } else {
      const rh = s / w; let cx = x;
      for (const i of row) { const rw = areas[i] / rh; out[i] = { x: cx, y, w: rw, h: rh }; cx += rw; }
      y += rh; h -= rh;
    }
    row = [];
  };
  const order = values.map((_, i) => i).sort((a, b) => areas[b] - areas[a]);
  for (const i of order) {
    const side = Math.min(w, h);
    if (row.length && worst([...row, i], side) > worst(row, side)) layoutRow();
    row.push(i);
  }
  if (row.length) layoutRow();
  return out;
}

export const mount: EffectModule['mount'] = (el, p, onFps) => {
  let params = { ...p };
  let data: Node[] = DATA;
  let path: Node[] = []; // 下钻路径，空 = 全部
  el.style.overflow = 'hidden';
  const stage = document.createElement('div');
  stage.style.cssText = 'position:absolute;inset:0 0 34px 0';
  const crumb = document.createElement('div');
  crumb.style.cssText = 'position:absolute;left:0;right:0;bottom:0;height:34px;display:flex;gap:6px;align-items:center;padding:0 8px;overflow-x:auto';
  el.append(stage, crumb);

  const meter = new FpsMeter(onFps);
  let raf = 0;
  const fpsLoop = (t: number) => { meter.tick(t); raf = requestAnimationFrame(fpsLoop); };
  raf = requestAnimationFrame(fpsLoop);

  const colors = () => PALETTE.map((c, i) => (i === 0 ? String(params.color) : c));

  function renderNode(node: Node, rect: Rect, depth: number, colorIdx: number, parent: HTMLElement) {
    const gap = Number(params.gap);
    const box = document.createElement('div');
    const dur = reducedMotion() ? 0 : Number(params.duration);
    box.style.cssText = `position:absolute;left:${rect.x + gap / 2}px;top:${rect.y + gap / 2}px;` +
      `width:${Math.max(0, rect.w - gap)}px;height:${Math.max(0, rect.h - gap)}px;` +
      `border-radius:6px;overflow:hidden;transition:all ${dur}ms cubic-bezier(.22,1,.36,1);` +
      `background:${shade(colors()[colorIdx % colors().length], 1 - depth * 0.16)}`;
    const value = sum(node);
    box.title = `${node.name}：${value}`;
    const drillable = Boolean(params.drill) && Boolean(node.children?.length);
    const showChildren = Boolean(node.children?.length) && depth < Number(params.leafDepth);
    if (drillable) {
      box.style.cursor = 'zoom-in';
      box.addEventListener('click', (e) => {
        e.stopPropagation();
        path = [...path, node]; render();
      });
    }
    const label = document.createElement('div');
    label.style.cssText = 'position:absolute;left:7px;top:5px;right:4px;color:#111;font-weight:700;' +
      'font-size:12px;line-height:1.25;pointer-events:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
    label.textContent = params.labels && rect.w > 52 && rect.h > 30
      ? `${node.name} ${value}` : (rect.w > 40 && rect.h > 22 ? node.name : '');
    box.appendChild(label);
    parent.appendChild(box);
    if (showChildren && node.children) {
      const headH = rect.h > 64 ? 22 : 0;
      const inner: Rect = { x: 0, y: headH, w: rect.w - gap, h: rect.h - gap - headH };
      if (inner.w > 24 && inner.h > 24) {
        const rects = squarify(node.children.map(sum), inner);
        node.children.forEach((c, i) => renderNode(c, rects[i], depth + 1, colorIdx, box));
      }
    }
  }

  function render() {
    stage.innerHTML = '';
    const W = stage.clientWidth || el.clientWidth || 600;
    const H = stage.clientHeight || Math.max(200, el.clientHeight - 34);
    const roots = path.length ? (path[path.length - 1].children ?? []) : data;
    const topIdx = path.length ? Math.max(0, data.indexOf(path[0])) : -1;
    const rects = squarify(roots.map(sum), { x: 0, y: 0, w: W, h: H });
    roots.forEach((n, i) => renderNode(n, rects[i], 0, topIdx >= 0 ? topIdx : i, stage));
    crumb.innerHTML = '';
    const mkBtn = (text: string, onClick: () => void, active: boolean) => {
      const b = document.createElement('button');
      b.textContent = text;
      b.style.cssText = 'flex:none;padding:4px 12px;border-radius:999px;font-size:12px;font-weight:700;cursor:pointer;' +
        `border:1px solid rgba(255,255,255,.25);background:${active ? 'rgba(255,214,10,.9)' : 'rgba(255,255,255,.1)'};color:${active ? '#111' : '#e4e4e7'}`;
      b.addEventListener('click', onClick);
      crumb.appendChild(b);
    };
    mkBtn('全部', () => { path = []; render(); }, path.length === 0);
    path.forEach((n, i) => mkBtn(n.name, () => { path = path.slice(0, i + 1); render(); }, i === path.length - 1));
    const hint = document.createElement('span');
    hint.textContent = params.drill ? '点色块下钻' : '';
    hint.style.cssText = 'flex:none;font-size:12px;color:#a1a1aa';
    crumb.appendChild(hint);
  }
  render();
  const ro = new ResizeObserver(() => render()); ro.observe(el);
  return {
    update(np: Params) { params = { ...np }; render(); },
    action(name: string, payload?: unknown) {
      if (name === 'custom-data') {
        const check = (v: unknown, depth: number): Node | null => {
          if (depth > 6 || !v || typeof v !== 'object') return null;
          const o = v as any;
          if (typeof o.name !== 'string' || !o.name) return null;
          if (Array.isArray(o.children)) {
            const kids = o.children.map((c: unknown) => check(c, depth + 1));
            if (!kids.length || kids.some((k: Node | null) => !k)) return null;
            return { name: o.name, children: kids as Node[] };
          }
          const value = Number(o.value);
          if (!Number.isFinite(value) || value <= 0) return null;
          return { name: o.name, value };
        };
        const list = Array.isArray(payload) ? payload : [payload];
        const next = list.map((v) => check(v, 0));
        if (!next.length || next.some((n) => !n)) {
          throw new Error('数据格式不对：需要 [{"name":"类目","children":[{"name":"子项","value":120}]}]');
        }
        data = next as Node[]; path = []; render();
      }
    },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); el.innerHTML = ''; },
  };
};

export const snippet: EffectModule['snippet'] = (p) => `<!doctype html>
<!-- 矩形树图下钻 — 动效实验室 MotionFX Lab (MIT)。把 DATA 换成你的层级数据，叶子带 value，点色块下钻 -->
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>树图下钻</title><style>body{margin:0;background:#0c0c0e;font-family:system-ui}#c{position:relative;width:100vw;height:100vh;overflow:hidden}
#s{position:absolute;inset:0 0 34px}#b{position:absolute;left:0;right:0;bottom:0;height:34px;display:flex;gap:6px;align-items:center;padding:0 8px}
button{padding:4px 12px;border-radius:999px;font-size:12px;font-weight:700;cursor:pointer;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:#e4e4e7}</style></head>
<body><div id="c"><div id="s"></div><div id="b"></div></div><script>
const P={leafDepth:${p.leafDepth},gap:${p.gap},duration:${p.duration},labels:${p.labels},drill:${p.drill},color:'${p.color}'};
const DATA=${JSON.stringify(DATA)};
const PAL=[P.color,'#38bdf8','#a78bfa','#34d399','#fb7185','#f59e0b','#22d3ee','#e879f9'];
const sum=n=>n.children?n.children.reduce((a,c)=>a+sum(c),0):(n.value||0);
function shade(hex,f){const n=parseInt(hex.slice(1),16),c=v=>Math.max(0,Math.min(255,Math.round(v*f)));
  return 'rgb('+c(n>>16&255)+','+c(n>>8&255)+','+c(n&255)+')';}
function squarify(values,rect){const total=values.reduce((a,b)=>a+b,0)||1;
  const areas=values.map(v=>v/total*rect.w*rect.h),out=new Array(values.length);
  let{x,y,w,h}=rect,row=[];
  const worst=(idx,side)=>{const s=idx.reduce((a,i)=>a+areas[i],0);
    return Math.max(side*side*Math.max(...idx.map(i=>areas[i]))/(s*s),s*s/(side*side*Math.min(...idx.map(i=>areas[i]))));};
  const layout=()=>{const s=row.reduce((a,i)=>a+areas[i],0);
    if(w>=h){const rw=s/h;let cy=y;for(const i of row){const rh=areas[i]/rw;out[i]={x,y:cy,w:rw,h:rh};cy+=rh;}x+=rw;w-=rw;}
    else{const rh=s/w;let cx=x;for(const i of row){const rw=areas[i]/rh;out[i]={x:cx,y,w:rw,h:rh};cx+=rw;}y+=rh;h-=rh;}row=[];};
  for(const i of values.map((_,i)=>i).sort((a,b)=>areas[b]-areas[a])){
    if(row.length&&worst([...row,i],Math.min(w,h))>worst(row,Math.min(w,h)))layout();row.push(i);}
  if(row.length)layout();return out;}
let path=[];const stage=document.getElementById('s'),crumb=document.getElementById('b');
function renderNode(node,r,depth,ci,parent){const g=P.gap,box=document.createElement('div');
  box.style.cssText='position:absolute;left:'+(r.x+g/2)+'px;top:'+(r.y+g/2)+'px;width:'+Math.max(0,r.w-g)+'px;height:'+
    Math.max(0,r.h-g)+'px;border-radius:6px;overflow:hidden;transition:all '+P.duration+'ms cubic-bezier(.22,1,.36,1);background:'+
    shade(PAL[ci%PAL.length],1-depth*.16);
  box.title=node.name+'：'+sum(node);
  const show=node.children&&depth<P.leafDepth;
  if(P.drill&&node.children){box.style.cursor='zoom-in';
    box.onclick=e=>{e.stopPropagation();path=[...path,node];render();};}
  const lb=document.createElement('div');
  lb.style.cssText='position:absolute;left:7px;top:5px;right:4px;color:#111;font-weight:700;font-size:12px;pointer-events:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
  lb.textContent=P.labels&&r.w>52&&r.h>30?node.name+' '+sum(node):(r.w>40&&r.h>22?node.name:'');
  box.appendChild(lb);parent.appendChild(box);
  if(show){const head=r.h>64?22:0,inner={x:0,y:head,w:r.w-g,h:r.h-g-head};
    if(inner.w>24&&inner.h>24){const rs=squarify(node.children.map(sum),inner);
      node.children.forEach((c,i)=>renderNode(c,rs[i],depth+1,ci,box));}}}
function render(){stage.innerHTML='';const roots=path.length?path[path.length-1].children:DATA;
  const top=path.length?Math.max(0,DATA.indexOf(path[0])):-1;
  const rs=squarify(roots.map(sum),{x:0,y:0,w:stage.clientWidth,h:stage.clientHeight});
  roots.forEach((n,i)=>renderNode(n,rs[i],0,top>=0?top:i,stage));
  crumb.innerHTML='';const mk=(t,fn)=>{const b=document.createElement('button');b.textContent=t;b.onclick=fn;crumb.appendChild(b);};
  mk('全部',()=>{path=[];render();});
  path.forEach((n,i)=>mk(n.name,()=>{path=path.slice(0,i+1);render();}));}
render();addEventListener('resize',render);
<\/script></body></html>`;
