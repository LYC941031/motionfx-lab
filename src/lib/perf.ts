/** 性能纪律工具：DPR 封顶、离屏暂停、reduced-motion、FPS 采样 */
export const isMobile = () =>
  typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 768;
export const cappedDpr = () => Math.min(window.devicePixelRatio || 1, isMobile() ? 1.5 : 2);
export const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
