import { echarts, axisColor, splitColor } from './echarts-core';
import { BarChart } from 'echarts/charts';
import { GridComponent } from 'echarts/components';
import { FpsMeter, reducedMotion } from '../lib/perf';
import type { EffectModule, Params } from '../lib/types';

// 只注册本页用到的：柱状图 + 网格（标题改 HTML 覆盖层，
// 不再为 TitleComponent 付体积；无 tooltip/legend/折线/环图）
echarts.use([BarChart, GridComponent]);

type Frame = { name: string; value: number }[];
const NAMES = ['星云科技', '极光出行', '蓝鲸零售', '青藤健康', '曜石游戏', '白鹭文旅', '赤焰能源', '雾岛咖啡', '长风物流', '月见家居'];
function genFrames(): Frame[] {
  const vals = NAMES.map((_, i) => 30 + i * 9 + Math.random() * 20);
  const frames: Frame[] = [];
  for (let f = 0; f < 24; f++) {
    NAMES.forEach((_, i) => { vals[i] = Math.max(5, vals[i] * (0.94 + Math.random() * 0.16)); });
    frames.push(NAMES.map((name, i) => ({ name, value: Math.round(vals[i]) })));
  }
  return frames;
}

export const mount: EffectModule['mount'] = (el, p, onFps) => {
  let params = { ...p };
  el.innerHTML = `<div style="position:relative;height:100%">
    <div data-chart style="position:absolute;inset:0"></div>
    <span data-title style="position:absolute;left:8px;top:4px;z-index:1;pointer-events:none;
      color:${axisColor()};font-size:13px;font-weight:600"></span></div>`;
  const titleEl = el.querySelector('[data-title]') as HTMLElement;
  const chart = echarts.init(el.querySelector('[data-chart]') as HTMLElement);
  let frames = genFrames();
  let idx = 0, playing = !reducedMotion(), timer = 0;
  const meter = new FpsMeter(onFps);
  let raf = 0;
  const fpsLoop = (t: number) => { meter.tick(t); raf = requestAnimationFrame(fpsLoop); };
  raf = requestAnimationFrame(fpsLoop);
  const render = () => {
    // 类目轴固定全名单、只换数值：realtimeSort 负责排序动画，
    // 每帧改 yAxis.data 会让标签与条形各自动画、互相穿插重叠
    const names = frames[0].map((d) => d.name);
    const byName = new Map(frames[idx].map((d) => [d.name, d.value]));
    const interval = 1200 / Number(params.speed);
    titleEl.textContent = `第 ${idx + 1} / ${frames.length} 期`;
    chart.setOption({
      animationDuration: 0,
      animationDurationUpdate: Math.min(interval, 1000),
      animationEasing: 'linear', animationEasingUpdate: 'linear',
      grid: { left: 8, right: 56, top: 34, bottom: 8, containLabel: true },
      xAxis: { type: 'value', max: 'dataMax', axisLabel: { color: axisColor() },
        splitLine: { lineStyle: { color: splitColor() } } },
      yAxis: { type: 'category', inverse: true, max: Number(params.topN) - 1,
        data: names,
        axisLabel: { color: axisColor(), fontSize: 12 }, axisLine: { show: false }, axisTick: { show: false },
        animationDuration: 300, animationDurationUpdate: 300 },
      series: [{
        type: 'bar', realtimeSort: true, data: names.map((n) => byName.get(n) ?? 0),
        itemStyle: { color: String(params.color), borderRadius: [0, 6, 6, 0] },
        label: { show: Boolean(params.labels), position: 'right', color: axisColor(),
          valueAnimation: true, formatter: '{c}' },
      }],
    });
  };
  const schedule = () => {
    clearInterval(timer);
    if (!playing) return;
    timer = window.setInterval(() => {
      if (document.hidden) return;
      idx = (idx + 1) % frames.length;
      render();
    }, 1200 / Number(params.speed));
  };
  if (reducedMotion()) idx = frames.length - 1;
  render(); schedule();
  const ro = new ResizeObserver(() => chart.resize()); ro.observe(el);
  return {
    update(np: Params) { params = { ...np }; render(); schedule(); },
    action(name: string, payload?: unknown) {
      if (name === 'toggle-play') { playing = !playing; schedule(); return; }
      if (name === 'custom-data') {
        const raw = payload as unknown;
        const asFrame = (v: unknown): Frame | null => {
          if (!Array.isArray(v)) return null;
          const out: Frame = [];
          for (const it of v) {
            if (it && typeof it === 'object' && 'name' in it && 'value' in it) {
              const name = String((it as any).name), value = Number((it as any).value);
              if (!name || !Number.isFinite(value)) return null;
              out.push({ name, value });
            } else return null;
          }
          return out.length ? out : null;
        };
        let next: Frame[] | null = null;
        const single = asFrame(raw);
        if (single) next = [single];
        else if (Array.isArray(raw)) {
          const multi = raw.map(asFrame);
          if (multi.every(Boolean)) next = multi as Frame[];
        }
        if (!next) throw new Error('数据格式不对：需要 [{"name":"甲","value":120}] 或多帧 [[...],[...]]');
        frames = next; idx = 0; render(); schedule();
      }
    },
    destroy() { clearInterval(timer); cancelAnimationFrame(raf); ro.disconnect(); chart.dispose(); el.innerHTML = ''; },
  };
};

export const snippet: EffectModule['snippet'] = (p) => `<!doctype html>
<!-- 动态排序竞速图 — 动效实验室 MotionFX Lab (MIT)。把 frames 换成你的多帧数据 -->
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>竞速图</title><style>body{margin:0;background:#0c0c0e}#c{width:100vw;height:100vh}</style>
<script src="https://cdn.jsdelivr.net/npm/echarts@6.1.0/dist/echarts.min.js"><\/script></head>
<body><div id="c"></div><script>
const P={speed:${p.speed},topN:${p.topN},color:'${p.color}',labels:${p.labels}};
const NAMES=['星云科技','极光出行','蓝鲸零售','青藤健康','曜石游戏','白鹭文旅','赤焰能源','雾岛咖啡','长风物流','月见家居'];
const vals=NAMES.map((_,i)=>30+i*9+Math.random()*20),frames=[];
for(let f=0;f<24;f++){NAMES.forEach((_,i)=>vals[i]=Math.max(5,vals[i]*(.94+Math.random()*.16)));
  frames.push(NAMES.map((name,i)=>({name,value:Math.round(vals[i])})));}
const chart=echarts.init(document.getElementById('c'));let idx=0;
function render(){const byName=new Map(frames[idx].map(d=>[d.name,d.value]));
  chart.setOption({animationDuration:0,animationDurationUpdate:Math.min(1200/P.speed,1000),
    animationEasing:'linear',animationEasingUpdate:'linear',
    grid:{left:8,right:56,top:34,bottom:8,containLabel:true},
    title:{text:'第 '+(idx+1)+' / '+frames.length+' 期',left:8,top:4,textStyle:{color:'#a1a1aa',fontSize:13}},
    xAxis:{type:'value',max:'dataMax',axisLabel:{color:'#a1a1aa'},splitLine:{lineStyle:{color:'rgba(255,255,255,.08)'}}},
    yAxis:{type:'category',inverse:true,max:P.topN-1,data:NAMES,
      axisLabel:{color:'#a1a1aa'},axisLine:{show:false},axisTick:{show:false}},
    series:[{type:'bar',realtimeSort:true,data:NAMES.map(n=>byName.get(n)||0),
      itemStyle:{color:P.color,borderRadius:[0,6,6,0]},
      label:{show:P.labels,position:'right',color:'#a1a1aa',valueAnimation:true}}]});}
render();setInterval(()=>{idx=(idx+1)%frames.length;render();},1200/P.speed);
addEventListener('resize',()=>chart.resize());
<\/script></body></html>`;
