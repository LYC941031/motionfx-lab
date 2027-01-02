import * as echarts from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';

/**
 * 只注册渲染器。各特效在自己的模块里 echarts.use() 注册用到的
 * 图表与组件，Rollup 才会按页拆分——竞速图不用为大屏的
 * Line/Pie/Tooltip/Legend 买单（2027-01-02 打磨：图表页瘦身）。
 */
echarts.use([CanvasRenderer]);
export { echarts };
export const isDark = () => document.documentElement.dataset.theme !== 'light';
export const axisColor = () => '#a1a1aa'; // 预览区恒深色
export const splitColor = () => 'rgba(255,255,255,.08)';
