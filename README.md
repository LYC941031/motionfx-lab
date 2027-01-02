# 动效实验室 MotionFX Lab

顶级前端动效，每天一个。能看、能调、能复制，帧率实测不吹。

线上：https://fx.aiunlockhub.com （AI Unlock Hub 旗下）

每个特效带三件套：

- **调参面板**：3–6 个关键参数，改完即时生效
- **一键复制**：单文件 HTML 代码，当前参数自动带入，粘贴成 `.html` 就能跑
- **性能卡**：实时 FPS + 降级手段说明，桌面目标 ≥55fps、手机 ≥30fps

## 特效清单（10 个）

| 分类 | 特效 | 路径 |
|---|---|---|
| Three.js | 粒子星云 · 鼠标引力 | `/fx/particle-nebula/` |
| Three.js | 文字粒子形变 | `/fx/text-particles/` |
| 图表 | 动态排序竞速图（可粘贴 JSON 数据） | `/fx/bar-race/` |
| 图表 | 实时流式大屏 · 多图联动 | `/fx/realtime-dashboard/` |
| 交互 | 磁吸按钮 + 流体光标 | `/fx/magnetic-cursor/` |
| 交互 | SplitText 文字入场套装 | `/fx/split-text/` |
| Three.js | 玻璃折射 · 色散边缘光 | `/fx/glass-refraction/` |
| 图表 | 矩形树图 · 点击下钻（可粘贴层级 JSON） | `/fx/treemap-drilldown/` |
| 交互 | Flip 转场 · 筛选打乱布局 | `/fx/flip-transition/` |
| 图表 | 全球攻击态势大屏 · 弧线打击 | `/fx/global-attack-map/` |

## 本地运行

需要 Node.js ≥ 20。

```bash
npm install
npm run dev      # 开发
npm run build    # 构建到 dist/
npm run preview  # 预览构建产物
```

## 技术栈（版本钉死）

- Astro 5.18.2 + TypeScript 5.9.3 + Tailwind CSS 4.3.5（静态输出）
- Three.js 0.188.0（WebGL2；WebGPU 只作实验，不押注）
- ECharts 6.1.0（`echarts/core` 按特效按需注册：每个图表特效只注册自己用到的图表/组件，标题与图例走 HTML 覆盖层）
- GSAP 3.15.1（3.13 起全部插件免费，含 SplitText）
- 部署：Cloudflare Workers Static Assets（`wrangler.toml`，项目名 `motionfx-lab`）

## 目录结构

```
src/
  lib/data.ts        特效元数据：参数 schema、拆解、性能卡（新增特效先加这里）
  lib/perf.ts        性能纪律：DPR 封顶、离屏停 rAF、reduced-motion、FPS 采样
  effects/*.ts       每个特效一个模块：mount() 挂载 + snippet() 生成复制代码
  pages/             首页 / 特效库 / 详情 / 关于 / 更新日志
```

新增一个特效 = `data.ts` 加一条元数据 + `effects/` 加一个模块 + 详情页 loaders 注册一行。

## 每日更新机制

- 每天 1 次代码提交：新特效与打磨日交替（调参补齐、性能优化、复制代码完善）
- 周配比：Three.js 2 / 图表 2 / 交互 2 / 打磨 1
- 发布前验收三件套：桌面+手机（390px）截图、帧率实测写入性能卡、复制代码粘贴到空白页能跑（2026-12-31 起复制代码逐份在无头 Chrome 打开查控制台报错+截图，不只看能生成）
- `sitemap.xml` 由构建时从特效清单自动生成（`src/pages/sitemap.xml.ts`），新增特效不用手改
- 更新日志同步写进 `src/lib/data.ts` 的 `CHANGELOG`

## 性能纪律

- DPR 封顶：桌面 2 / 手机 1.5
- 离屏与切后台自动停 rAF / 停刷新
- `prefers-reduced-motion` 静态降级
- 每特效独立 chunk，详情页懒加载；单页 JS gzip 目标：Three 页 ≤350KB、图表/交互页 ≤200KB（2027-01-02 实测：竞速图整页 169KB、大屏整页 192KB）

## License

MIT。复制特效代码去用不用打招呼，留个出处更开心。
