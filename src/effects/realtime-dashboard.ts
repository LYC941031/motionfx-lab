import { echarts, axisColor, splitColor } from './echarts-core';
import { BarChart, LineChart, PieChart } from 'echarts/charts';
import {
  GridComponent, TooltipComponent,
} from 'echarts/components';
import { FpsMeter, isMobile, reducedMotion } from '../lib/perf';
import type { EffectModule, Params } from '../lib/types';

// 三图联动：折线 + 环图 + 柱状 + tooltip 联动
// （三图标题与环图图例改 HTML 覆盖层，不再注册 Title/Legend 组件）
echarts.use([
  BarChart, LineChart, PieChart,
  GridComponent, TooltipComponent,
]);

const CATS = ['华东', '华北', '华南', '西南', '西北'];
const PALETTE = ['#5b7fe0', '#b5d33d', '#5a5f7a', '#f59a5c', '#1fb6d5'];

export const mount: EffectModule['mount'] = (el, p, onFps) => {
  let params = { ...p };
  const title = (t: string) =>
    `<span style="position:absolute;left:4px;top:2px;z-index:1;pointer-events:none;
      color:${axisColor()};font-size:13px">${t}</span>`;
  const legend = `<div style="position:absolute;left:0;right:0;bottom:0;z-index:1;pointer-events:none;
      display:flex;justify-content:center;gap:10px;flex-wrap:wrap;color:${axisColor()};font-size:10px">
    ${CATS.map((c, i) => `<span style="display:inline-flex;align-items:center;gap:4px">
      <i style="width:10px;height:10px;border-radius:2px;background:${PALETTE[i]}"></i>${c}</span>`).join('')}
    </div>`;
  el.innerHTML = `
    <div class="grid h-full grid-cols-1 gap-2 p-2 sm:grid-cols-3">
      <div class="relative min-h-[150px] sm:col-span-2">${title('实时流量')}<div data-c="line" class="absolute inset-0"></div></div>
      <div class="relative min-h-[150px]">${title('区域占比')}<div data-c="pie" class="absolute inset-0"></div>${legend}</div>
      <div class="relative min-h-[130px] sm:col-span-3">${title('区域累计')}<div data-c="bar" class="absolute inset-0"></div></div>
    </div>`;
  const mk = (k: string) => echarts.init(el.querySelector(`[data-c="${k}"]`) as HTMLElement);
  const line = mk('line'), pie = mk('pie'), bar = mk('bar');
  [line, pie, bar].forEach((c) => { c.group = 'fx-dash'; });
  echarts.connect('fx-dash');
  const cats = CATS;
  let t = 0;
  let series: number[] = [];
  let totals = cats.map(() => 100 + Math.random() * 100);
  const gen = () => {
    t++;
    const v = 60 + Math.sin(t / 4) * 25 + Math.random() * 18;
    totals = totals.map((x) => x + Math.random() * 12);
    return Math.round(v);
  };
  const points = () => Math.round(Number(params.points) * (isMobile() ? 0.6 : 1));
  const seed = () => { series = Array.from({ length: points() }, gen); };
  seed();
  const render = () => {
    const color = String(params.color);
    const labels = series.map((_, i) => `${i + 1}`);
    line.setOption({
      animationDurationUpdate: 400,
      tooltip: { trigger: 'axis' },
      grid: { left: 6, right: 10, top: 32, bottom: 4, containLabel: true },
      xAxis: { type: 'category', data: labels, axisLabel: { color: axisColor(), fontSize: 10 } },
      yAxis: { type: 'value', axisLabel: { color: axisColor(), fontSize: 10 },
        splitLine: { lineStyle: { color: splitColor() } } },
      series: [{ type: 'line', data: series, smooth: Boolean(params.smooth), symbol: 'none',
        lineStyle: { color, width: 2.5 },
        areaStyle: { color, opacity: 0.14 } }],
    });
    pie.setOption({
      tooltip: { trigger: 'item' },
      series: [{ type: 'pie', radius: ['42%', '68%'], center: ['50%', '46%'],
        label: { show: false },
        data: cats.map((name, i) => ({ name, value: Math.round(totals[i]),
          itemStyle: { color: PALETTE[i] } })),
        itemStyle: { borderWidth: 2, borderColor: 'transparent' } }],
    });
    bar.setOption({
      animationDurationUpdate: 400,
      tooltip: { trigger: 'axis' },
      grid: { left: 6, right: 10, top: 32, bottom: 4, containLabel: true },
      xAxis: { type: 'category', data: cats, axisLabel: { color: axisColor(), fontSize: 11 } },
      yAxis: { type: 'value', axisLabel: { color: axisColor(), fontSize: 10 },
        splitLine: { lineStyle: { color: splitColor() } } },
      series: [{ type: 'bar', data: totals.map(Math.round),
        itemStyle: { color, borderRadius: [5, 5, 0, 0] }, barWidth: '46%' }],
    });
  };
  render();
  let timer = 0;
  const schedule = () => {
    clearInterval(timer);
    if (reducedMotion()) return;
    timer = window.setInterval(() => {
      if (document.hidden) return;
      series.push(gen());
      while (series.length > points()) series.shift();
      render();
    }, Number(params.interval));
  };
  schedule();
  const meter = new FpsMeter(onFps);
  let raf = 0;
  const fpsLoop = (tt: number) => { meter.tick(tt); raf = requestAnimationFrame(fpsLoop); };
  raf = requestAnimationFrame(fpsLoop);
  let roTimer = 0;
  const ro = new ResizeObserver(() => {
    clearTimeout(roTimer);
    roTimer = window.setTimeout(() => [line, pie, bar].forEach((c) => c.resize()), 80);
  });
  ro.observe(el);
  return {
    update(np: Params) {
      const ptsChanged = np.points !== params.points;
      params = { ...np };
      if (ptsChanged) seed();
      render(); schedule();
    },
    destroy() {
      clearInterval(timer); cancelAnimationFrame(raf); ro.disconnect();
      [line, pie, bar].forEach((c) => c.dispose());
      el.innerHTML = '';
    },
  };
};

export const snippet: EffectModule['snippet'] = (p) => `<!doctype html>
<!-- 实时流式大屏 · 多图联动 — 动效实验室 MotionFX Lab (MIT)。把 gen() 换成你的接口数据 -->
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>实时大屏</title><style>body{margin:0;background:#0c0c0e;color:#a1a1aa;font-family:system-ui}
.grid{display:grid;grid-template-columns:2fr 1fr;grid-template-rows:3fr 2fr;gap:8px;padding:8px;height:calc(100vh - 16px);box-sizing:border-box}
#c3{grid-column:1/-1}.grid>div{min-height:0;min-width:0}</style>
<script src="https://cdn.jsdelivr.net/npm/echarts@6.1.0/dist/echarts.min.js"><\/script></head>
<body><div class="grid"><div id="c1"></div><div id="c2"></div><div id="c3"></div></div><script>
const P={interval:${p.interval},points:${p.points},smooth:${p.smooth},color:'${p.color}'};
const cats=['华东','华北','华南','西南','西北'];
let t=0,totals=cats.map(()=>100+Math.random()*100);
const gen=()=>{t++;totals=totals.map(x=>x+Math.random()*12);return Math.round(60+Math.sin(t/4)*25+Math.random()*18);};
let series=Array.from({length:P.points},gen);
const line=echarts.init(c1),pie=echarts.init(c2),bar=echarts.init(c3);
[line,pie,bar].forEach(c=>c.group='dash');echarts.connect('dash');
const ax='#a1a1aa',sp='rgba(255,255,255,.08)';
function render(){
  line.setOption({title:{text:'实时流量',textStyle:{color:ax,fontSize:13}},tooltip:{trigger:'axis'},
    grid:{left:6,right:10,top:32,bottom:4,containLabel:true},
    xAxis:{type:'category',data:series.map((_,i)=>i+1),axisLabel:{color:ax,fontSize:10}},
    yAxis:{type:'value',axisLabel:{color:ax,fontSize:10},splitLine:{lineStyle:{color:sp}}},
    series:[{type:'line',data:series,smooth:P.smooth,symbol:'none',lineStyle:{color:P.color,width:2.5},areaStyle:{color:P.color,opacity:.14}}]});
  pie.setOption({title:{text:'区域占比',textStyle:{color:ax,fontSize:13}},tooltip:{trigger:'item'},
    legend:{bottom:0,textStyle:{color:ax,fontSize:10}},
    series:[{type:'pie',radius:['42%','68%'],center:['50%','46%'],label:{show:false},
      data:cats.map((name,i)=>({name,value:Math.round(totals[i])}))}]});
  bar.setOption({title:{text:'区域累计',textStyle:{color:ax,fontSize:13}},tooltip:{trigger:'axis'},
    grid:{left:6,right:10,top:32,bottom:4,containLabel:true},
    xAxis:{type:'category',data:cats,axisLabel:{color:ax}},
    yAxis:{type:'value',axisLabel:{color:ax,fontSize:10},splitLine:{lineStyle:{color:sp}}},
    series:[{type:'bar',data:totals.map(Math.round),itemStyle:{color:P.color,borderRadius:[5,5,0,0]},barWidth:'46%'}]});}
render();
setInterval(()=>{if(document.hidden)return;series.push(gen());while(series.length>P.points)series.shift();render();},P.interval);
addEventListener('resize',()=>[line,pie,bar].forEach(c=>c.resize()));
<\/script></body></html>`;
