import * as echarts from 'echarts/core';
import { BarChart, LineChart, PieChart } from 'echarts/charts';
import {
  GridComponent, TooltipComponent, LegendComponent, TitleComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';


echarts.use([
  BarChart, LineChart, PieChart,
  GridComponent, TooltipComponent, LegendComponent, TitleComponent,
  CanvasRenderer,
]);
export { echarts };
export const isDark = () => document.documentElement.dataset.theme !== 'light';
export const axisColor = () => '#a1a1aa'; // 预览区恒深色
export const splitColor = () => 'rgba(255,255,255,.08)';
