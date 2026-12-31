/** 性能纪律工具：DPR 封顶、离屏暂停、reduced-motion、FPS 采样 */
export const isMobile = () =>
  typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 768;
export const cappedDpr = () => Math.min(window.devicePixelRatio || 1, isMobile() ? 1.5 : 2);
export const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 圆形柔光粒子贴图（canvas 径向渐变）：PointsMaterial 不带 map 时粒子是方块 */
export function softDotCanvas(size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,.85)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  return c;
}

export class FpsMeter {
  private frames = 0;
  private last = performance.now();
  constructor(private cb: (fps: number) => void) {}
  tick(now = performance.now()) {
    this.frames++;
    if (now - this.last >= 500) {
      this.cb(Math.round((this.frames * 1000) / (now - this.last)));
      this.frames = 0;
      this.last = now;
    }
  }
}

/**
 * 统一 rAF 循环：元素离屏或页面后台时自动暂停，
 * reduced-motion 时只渲染一帧静态画面。
 */
export function rafLoop(
  el: HTMLElement,
  frame: (t: number, dt: number) => void,
  onFps?: (fps: number) => void,
) {
  const meter = onFps ? new FpsMeter(onFps) : null;
  let raf = 0;
  let running = false;
  let visible = true;
  let prev = performance.now();
  const step = (t: number) => {
    if (!running) return;
    const dt = Math.min(0.05, (t - prev) / 1000);
    prev = t;
    frame(t / 1000, dt);
    meter?.tick(t);
    raf = requestAnimationFrame(step);
  };
  const start = () => {
    if (running || !visible || document.hidden) return;
    running = true;
    prev = performance.now();
    raf = requestAnimationFrame(step);
  };
  const stop = () => { running = false; cancelAnimationFrame(raf); };
  if (reducedMotion()) {
    frame(0, 0);
    onFps?.(0);
    return { destroy() {} };
  }
  const io = new IntersectionObserver(
    ([e]) => { visible = e.isIntersecting; visible ? start() : stop(); },
    { threshold: 0.02 },
  );
  io.observe(el);
  const onVis = () => (document.hidden ? stop() : start());
  document.addEventListener('visibilitychange', onVis);
  start();
  return {
    destroy() {
      stop();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    },
  };
}
