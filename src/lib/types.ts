export type ParamType = 'range' | 'color' | 'select' | 'toggle';
export interface ParamDef {
  key: string;
  label: string;
  type: ParamType;
  min?: number; max?: number; step?: number;
  options?: { value: string; label: string }[];
  def: number | string | boolean;
  unit?: string;
}
export type Params = Record<string, number | string | boolean>;
export interface EffectHandle {
  update: (p: Params) => void;
  destroy: () => void;
  /** 可选的额外动作，如重播/播放暂停/应用自定义数据 */
  action?: (name: string, payload?: unknown) => void;
}
export interface EffectModule {
  mount: (el: HTMLElement, p: Params, onFps: (fps: number) => void) => EffectHandle;
  snippet: (p: Params) => string;
}
export type Category = 'three' | 'chart' | 'interaction';
export interface EffectMeta {
  slug: string;
  title: string;
  en: string;
  category: Category;
  desc: string;
  difficulty: 1 | 2 | 3;
  perfRisk: '低' | '中' | '高';
  date: string;
  tags: string[];
  params: ParamDef[];
  breakdown: string[];
  degrade: string;
  /** 自定义数据入口说明（图表类） */
  dataHint?: string;
}
export const CATS: Record<Category, { label: string; en: string; blurb: string }> = {
  three: { label: 'Three.js 场景', en: 'WebGL / 3D', blurb: '粒子、形变、滚动相机——吸睛的招牌场景，帧率实测说话。' },
  chart: { label: '高级图表动态', en: 'Data Viz', blurb: '竞速排名、实时大屏、联动下钻——能换成你的数据直接用。' },
  interaction: { label: '高级交互动画', en: 'Interaction', blurb: '磁吸、文字入场、转场——高级感成本最低的一类，手机也能跑。' },
};
export const defaults = (m: EffectMeta): Params =>
  Object.fromEntries(m.params.map((p) => [p.key, p.def]));
