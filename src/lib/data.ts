import type { EffectMeta } from './types';

export const EFFECTS: EffectMeta[] = [
  {
    slug: 'particle-nebula', title: '粒子星云 · 鼠标引力', en: 'Particle Nebula',
    category: 'three', difficulty: 2, perfRisk: '中', date: '2026-12-27',
    desc: '上万粒子组成旋转星云，鼠标/手指划过时被引力牵引、松开后弹回轨道。招牌场景。',
    tags: ['Three.js', 'Points', '引力', 'Hero 背景'],
    params: [
      { key: 'count', label: '粒子数', type: 'range', min: 1000, max: 20000, step: 500, def: 8000 },
      { key: 'gravity', label: '引力强度', type: 'range', min: 0, max: 3, step: 0.1, def: 1.2 },
      { key: 'size', label: '粒子大小', type: 'range', min: 0.5, max: 4, step: 0.1, def: 1.6 },
      { key: 'spread', label: '星云半径', type: 'range', min: 2, max: 9, step: 0.5, def: 5 },
      { key: 'color', label: '主色', type: 'color', def: '#ffd60a' },
      { key: 'spin', label: '自转速度', type: 'range', min: 0, max: 2, step: 0.1, def: 0.5 },
    ],
    breakdown: [
      '原理：用 THREE.Points 一次绘制全部粒子（一个 draw call），每个粒子保存「家位置」和速度。每一帧在 CPU 上做三件事：向家位置的弹簧力、绕中心旋转的切向力、鼠标位置的引力（带距离衰减），速度加阻尼后积分位置。8000 粒子的 CPU 更新在中档手机上约占 1–2ms/帧，这是它不用 shader 也能跑满帧的原因。',
      '坑一：鼠标坐标要先反投影到 z=0 平面，否则引力点和视觉位置对不上；坑二：粒子数改动需要重建 BufferGeometry，调参面板对 count 做了防抖重建，其余参数只改 uniform/材质属性即时生效；坑三：PointsMaterial 不带 map 时粒子是方块，必须给一张 canvas 径向渐变的圆形柔光贴图（2026-12-31 实测修复）；size 受 DPR 影响，sizeAttenuation 打开后远近有别，星云感主要来自这个。',
      '降级：DPR 桌面封顶 2、手机 1.5；手机默认粒子数减半（面板仍可手动拉满，帧率掉了自己负责）；离屏与切后台自动停 rAF；prefers-reduced-motion 只渲染一帧静态星云。',
    ],
    degrade: 'DPR 封顶 2/1.5；手机粒子减半；离屏停 rAF；reduced-motion 静态帧',
  },
  {
    slug: 'text-particles', title: '文字粒子形变', en: 'Text Particle Morph',
    category: 'three', difficulty: 2, perfRisk: '中', date: '2026-12-27',
    desc: '粒子在「FX」字、心形、星形之间形变切换，鼠标划过会把粒子推开再回弹。点击预览区切换形状。',
    tags: ['Three.js', '采样', '形变', 'Logo 动效'],
    params: [
      { key: 'shape', label: '形状', type: 'select', def: 'fx', options: [
        { value: 'fx', label: 'FX 字' }, { value: 'heart', label: '心形' }, { value: 'star', label: '星形' }] },
      { key: 'count', label: '粒子数', type: 'range', min: 1000, max: 12000, step: 500, def: 5000 },
      { key: 'size', label: '粒子大小', type: 'range', min: 0.5, max: 4, step: 0.1, def: 1.8 },
      { key: 'repel', label: '推开力度', type: 'range', min: 0, max: 3, step: 0.1, def: 1.2 },
      { key: 'color', label: '主色', type: 'color', def: '#ffd60a' },
    ],
    breakdown: [
      '原理：先把文字/形状画到离屏 canvas，逐像素采样 alpha>阈值的点，得到目标点云；粒子数多于采样点时随机复用并加抖动。形变就是每个粒子从当前点集 lerp 到新点集，配合随机延迟形成「散开再聚拢」的波浪感。鼠标推开是径向斥力 + 弹簧回位，和星云共用同一套物理。',
      '坑一：采样步长决定点数，步长太小点数爆炸、太大字形糊——按目标粒子数反推步长；坑二：文字采样依赖字体加载，用系统粗体避免等 webfont；坑三：形变中途再次切换要以当前位置为起点，否则粒子瞬移。',
      '换成你的 Logo：复制代码里把 drawShape 换成画你的图片（同源或 CORS 允许），采样逻辑不用改。降级同星云：DPR 封顶、离屏停帧、reduced-motion 静态成形。',
    ],
    degrade: 'DPR 封顶 2/1.5；采样点数封顶；离屏停 rAF；reduced-motion 直接成形',
  },
  {
    slug: 'bar-race', title: '动态排序竞速图', en: 'Bar Race',
    category: 'chart', difficulty: 1, perfRisk: '低', date: '2026-12-27',
    desc: '条形竞速排名动画，可播放/暂停、调速，并可粘贴你自己的 JSON 数据直接预览。',
    tags: ['ECharts', '排名', '数据故事', '可换数据'],
    params: [
      { key: 'speed', label: '播放速度', type: 'range', min: 0.5, max: 3, step: 0.5, def: 1, unit: 'x' },
      { key: 'topN', label: '显示条数', type: 'range', min: 3, max: 10, step: 1, def: 7 },
      { key: 'color', label: '主色', type: 'color', def: '#ffd60a' },
      { key: 'labels', label: '数值标签', type: 'toggle', def: true },
    ],
    dataHint: '粘贴 JSON：[{"name":"甲","value":120},...] 为单帧；或 [[帧1...],[帧2...]] 为多帧竞速。点「应用数据」生效。',
    breakdown: [
      '原理：ECharts 的 realtimeSort + universalTransition 是竞速图的核心——每帧只 setOption 新数据，排序动画和条形伸缩由引擎补间，不用自己写动画循环。帧推进用 setInterval，间隔 = 基础 1200ms ÷ 速度参数；切到后台自动暂停，避免回来时跳帧。',
      '坑一：y 轴类目必须固定全名单、每帧只换数值，realtimeSort 自己负责排序动画——每帧改 yAxis.data 会让标签和条形各自动画、互相穿插重叠（2026-12-31 实测修复）；animationDurationUpdate 与帧间隔对齐；坑二：数据帧里类目集合要一致，缺失类目按 0 处理；坑三：自定义数据只做 JSON.parse + 结构校验，校验失败明确报错、不清空当前图。',
      '实用性：这是离业务最近的特效——年度销售排名、城市 GDP、涨粉竞速，换数据即成片。性能上单图 Canvas 绘制，手机无压力；reduced-motion 时直接停在最后一帧。',
    ],
    degrade: '单图 Canvas；后台暂停推进；reduced-motion 停末帧',
  },
  {
    slug: 'realtime-dashboard', title: '实时流式大屏 · 多图联动', en: 'Realtime Dashboard',
    category: 'chart', difficulty: 2, perfRisk: '低', date: '2026-12-27',
    desc: '折线+柱状+环图三图联动，模拟实时数据流式刷新，悬停一图其余同步高亮。企业大屏招牌。',
    tags: ['ECharts', '大屏', '实时', '联动'],
    params: [
      { key: 'interval', label: '刷新间隔', type: 'range', min: 500, max: 4000, step: 250, def: 1500, unit: 'ms' },
      { key: 'points', label: '数据点数', type: 'range', min: 10, max: 60, step: 5, def: 30 },
      { key: 'smooth', label: '曲线平滑', type: 'toggle', def: true },
      { key: 'color', label: '主色', type: 'color', def: '#ffd60a' },
    ],
    breakdown: [
      '原理：三张图用 echarts.connect(group) 联动 tooltip 与高亮；数据用环形缓冲维护最近 N 个点，每次刷新 push 新点、shift 旧点后 setOption。模拟数据是带趋势的随机游走，接真实接口时把 generate() 换成 fetch 即可，结构不变。',
      '坑一：频繁 setOption 全量重绘在低端机掉帧——只更新 series.data 并关掉入场动画（animationDurationUpdate 短于刷新间隔）；坑二：三图各自 resize 监听要合并防抖，旋转屏幕时逐个 resize；坑三：环图占比每帧全变会抖，占比用累计值平滑。',
      '降级：页面不可见停刷新；手机上三图纵向堆叠、点数自动减半；reduced-motion 只渲染一帧静态数据。复制代码是单文件版，改 generate 即可接你的接口。',
    ],
    degrade: '不可见停刷新；手机堆叠+点数减半；reduced-motion 静态帧',
  },
  {
    slug: 'magnetic-cursor', title: '磁吸按钮 + 流体光标', en: 'Magnetic Cursor',
    category: 'interaction', difficulty: 1, perfRisk: '低', date: '2026-12-27',
    desc: '获奖站标配：按钮被鼠标磁吸偏移，光标带流体拖尾。手机上改为触摸跟随。',
    tags: ['GSAP', '光标', '按钮', '高级感'],
    params: [
      { key: 'strength', label: '磁吸强度', type: 'range', min: 0, max: 1, step: 0.05, def: 0.4 },
      { key: 'radius', label: '磁吸半径', type: 'range', min: 40, max: 200, step: 10, def: 110, unit: 'px' },
      { key: 'trail', label: '拖尾长度', type: 'range', min: 0, max: 24, step: 2, def: 12 },
      { key: 'color', label: '光标颜色', type: 'color', def: '#ffd60a' },
    ],
    breakdown: [
      '原理：磁吸是距离衰减的位移——指针进入半径后，按钮向指针方向偏移 (指针-中心)×强度，离开时 GSAP elastic 缓动弹回。流体光标用一串圆点做链式 lerp：每个点追赶前一个点的位置，天然形成拖尾的流体感，全程只动 transform，不触发重排。',
      '坑一：位移必须用 transform 而不是 left/top，否则每帧 layout；坑二：quickTo 比反复 gsap.to 省得多，指针移动事件里只更新目标值；坑三：触摸设备没有 hover，改为 touchmove 跟随且不拦截滚动（passive 监听、只在预览区内生效）。',
      '克制原则：这个特效只在预览区演示，站内导航不用——全站光标劫持是噱头。reduced-motion 时光标与磁吸全部关闭，按钮恢复普通状态。',
    ],
    degrade: '只动 transform；触摸跟随不拦滚动；reduced-motion 全关',
  },
  {
    slug: 'split-text', title: 'SplitText 文字入场套装', en: 'SplitText Reveal',
    category: 'interaction', difficulty: 1, perfRisk: '低', date: '2026-12-27',
    desc: '逐字/逐词/逐行三种文字入场，缓动、间隔、时长可调，可改文字重播。标题党刚需。',
    tags: ['GSAP', 'SplitText', '标题', '入场'],
    params: [
      { key: 'mode', label: '拆分方式', type: 'select', def: 'chars', options: [
        { value: 'chars', label: '逐字' }, { value: 'words', label: '逐词' }, { value: 'lines', label: '逐行' }] },
      { key: 'stagger', label: '间隔', type: 'range', min: 0, max: 0.2, step: 0.01, def: 0.04, unit: 's' },
      { key: 'duration', label: '时长', type: 'range', min: 0.3, max: 2, step: 0.1, def: 0.8, unit: 's' },
      { key: 'ease', label: '缓动', type: 'select', def: 'power3.out', options: [
        { value: 'power3.out', label: 'power3.out' }, { value: 'back.out(1.7)', label: 'back.out' },
        { value: 'elastic.out(1,0.5)', label: 'elastic' }, { value: 'expo.out', label: 'expo.out' }] },
    ],
    dataHint: '在下方输入框改文字，点「重播」看新文字入场。',
    breakdown: [
      '原理：GSAP SplitText（3.13 起免费）把标题拆成字/词/行 span 并加遮罩，入场是 yPercent:110→0 的 stagger 补间——文字从遮罩下升起，这是获奖站标题的标配手法。拆分前保存原文，重播时 revert 后重新拆分，避免 span 嵌套越滚越多。',
      '坑一：逐行拆分依赖布局，窗口 resize 后行数变化需重拆，本页做了防抖重播；坑二：中文逐字拆分没问题，但标点会单独成字，间隔调小更自然；坑三：拆分会破坏屏幕阅读器朗读，SplitText 自带 aria 处理，原文保留在 aria-label。',
      '性能：纯 transform 补间，几十个 span 无压力。reduced-motion 时直接显示全文不播动画。复制代码带当前参数，粘贴到你的标题上改选择器即可。',
    ],
    degrade: '纯 transform；resize 防抖重拆；reduced-motion 直接显示',
  },
  {
    slug: 'glass-refraction', title: '玻璃折射 · 色散边缘光', en: 'Glass Refraction',
    category: 'three', difficulty: 3, perfRisk: '中', date: '2026-12-28',
    desc: '玻璃球/扭结/宝石悬浮在流动色团前，背景被折射扭曲、边缘带色散彩边。可拖拽旋转，松手带惯性。',
    tags: ['Three.js', 'Shader', '折射', 'RenderTarget'],
    params: [
      { key: 'shape', label: '形状', type: 'select', def: 'sphere', options: [
        { value: 'sphere', label: '玻璃球' }, { value: 'knot', label: '扭结' }, { value: 'gem', label: '宝石切面' }] },
      { key: 'refraction', label: '折射强度', type: 'range', min: 0, max: 0.3, step: 0.01, def: 0.12 },
      { key: 'chroma', label: '色散', type: 'range', min: 0, max: 30, step: 1, def: 12 },
      { key: 'edge', label: '边缘光', type: 'range', min: 0, max: 1.5, step: 0.05, def: 0.55 },
      { key: 'speed', label: '自转速度', type: 'range', min: 0, max: 2, step: 0.1, def: 0.5 },
      { key: 'color', label: '染色', type: 'color', def: '#ffd60a' },
    ],
    breakdown: [
      '原理：不用 MeshPhysicalMaterial 的 transmission（贵、还要环境贴图），而是把背景先渲染到一张 RenderTarget 纹理，玻璃的 fragment shader 用屏幕 UV 加法线方向的偏移去采样这张背景——偏移量就是折射强度。RGB 三个通道用略不同的偏移量采样，边缘就出现彩色色散；菲涅尔项（视线与法线夹角越大越亮）给出玻璃边缘光，再叠一个高光点。背景故意带网格线，折射扭曲一眼可见。',
      '坑一：采样 UV 必须用裁剪空间坐标除以 w 还原，不能用物体自身 uv，否则玻璃一动折射就跟着贴图走；坑二：背景要画两遍（一遍进 RenderTarget 给玻璃采样、一遍上屏），第二遍画完玻璃时要关 autoClear，否则清屏把背景抹掉；坑三：宝石切面用 IcosahedronGeometry 细节 0，法线是面法线，折射会一块一块跳——这正是切面感，别平滑它。',
      '降级：DPR 桌面封顶 2、手机 1.5，且手机上 RenderTarget 再减半分辨率（折射采样本来就糊，看不出差别）；离屏与切后台停 rAF；prefers-reduced-motion 只渲染一帧，调参仍即时重绘。换成你的背景：把背景 shader 换成你的场景渲染进同一张 RenderTarget 即可，玻璃 shader 不用改。',
    ],
    degrade: 'DPR 封顶 2/1.5；手机折射纹理半分辨率；离屏停 rAF；reduced-motion 静态帧',
  },
  {
    slug: 'treemap-drilldown', title: '矩形树图 · 点击下钻', en: 'Treemap Drilldown',
    category: 'chart', difficulty: 2, perfRisk: '低', date: '2026-12-30',
    desc: '一块面积看清层级占比：点任意色块放大下钻到子级，底部面包屑一键返回上级。可粘贴你自己的层级 JSON。',
    tags: ['原创布局', '树图', '下钻', '占比', '可换数据'],
    params: [
      { key: 'leafDepth', label: '展开层数', type: 'range', min: 1, max: 3, step: 1, def: 2 },
      { key: 'gap', label: '色块间隙', type: 'range', min: 0, max: 6, step: 1, def: 2, unit: 'px' },
      { key: 'duration', label: '下钻动画', type: 'range', min: 0, max: 1500, step: 100, def: 700, unit: 'ms' },
      { key: 'labels', label: '数值标签', type: 'toggle', def: true },
      { key: 'drill', label: '点击下钻', type: 'toggle', def: true },
      { key: 'color', label: '主色', type: 'color', def: '#ffd60a' },
    ],
    dataHint: '粘贴层级 JSON：[{"name":"类目","children":[{"name":"子项","value":120}]}]，叶子节点带 value。点「应用」生效。',
    breakdown: [
      '原理：矩形树图把层级数据按数值切分面积——父级面积等于子级之和，一眼看清谁占大头。本页不用图表库，自己实现 Squarified Treemap 布局算法：把子项按面积从大到小排，每次往当前行里加一块、比较「最差长宽比」，变差就换行切分，让色块尽量接近正方形而不是细长条。色块是绝对定位的 DOM，下钻就是换一层数据重排，CSS transition 让位置和大小平滑过渡；底部面包屑记录路径，点任意一级返回。',
      '坑一：叶子 value 必须为正数，0 或负数会切出负面积，自定义数据入口做了递归校验并明确报错、不清空当前图；坑二：层级越深色块越小，展开层数默认只到第 2 层、更深的点进去才展开，标签也按色块尺寸自动隐藏，避免挤成一团；坑三：子级颜色按深度逐级压暗，层级关系不用图例也能读。',
      '实用性：营收构成、磁盘占用、预算分配、流量来源——凡是「总量拆到类目再拆到子项」的数据都能直接换。纯 DOM 零依赖，整页 JS 只有几 KB，手机无压力；reduced-motion 时下钻动画时长归零、直接到位。',
    ],
    degrade: '纯 DOM 零依赖；标签按尺寸避让；reduced-motion 下钻无动画',
  },
  {
    slug: 'flip-transition', title: 'Flip 转场 · 筛选打乱布局', en: 'FLIP Transition',
    category: 'interaction', difficulty: 2, perfRisk: '低', date: '2027-01-01',
    desc: '点筛选、打乱顺序、网格/列表互切，卡片不瞬移——用 FLIP 技术平滑飞到新位置，进出场带淡入淡出。列表动画的看家本领。',
    tags: ['FLIP', 'WAAPI', '筛选', '布局动画', '零依赖'],
    params: [
      { key: 'duration', label: '动画时长', type: 'range', min: 200, max: 1400, step: 50, def: 650, unit: 'ms' },
      { key: 'stagger', label: '逐张延迟', type: 'range', min: 0, max: 90, step: 5, def: 30, unit: 'ms' },
      { key: 'ease', label: '缓动', type: 'select', def: 'spring', options: [
        { value: 'spring', label: 'spring 轻弹' }, { value: 'smooth', label: 'smooth 顺滑' },
        { value: 'bounce', label: 'bounce 弹跳' }, { value: 'linear', label: 'linear 线性' }] },
      { key: 'scale', label: '缩放跟随尺寸', type: 'toggle', def: true },
      { key: 'fade', label: '进出场淡入淡出', type: 'toggle', def: true },
      { key: 'color', label: '主色', type: 'color', def: '#ffd60a' },
    ],
    breakdown: [
      '原理：FLIP 是四个词的缩写——First 先记录每张卡片的旧位置（getBoundingClientRect），Last 直接把新布局应用上去（筛选隐藏、重排 DOM、网格切列表），Invert 再量新位置，用 transform 把卡片「倒回」旧位置的视觉状态，Play 最后把 transform 动画到 none。浏览器只做一次布局计算，动画全程只动 transform（合成层），所以几十张卡片一起飞也不掉帧。这也是 GSAP Flip 插件背后的同一套手法，本页零依赖手写，复制代码就是完整实现。',
      '坑一：缩放要以左上角为 transform-origin，缩放比 = 旧宽高 ÷ 新宽高，网格切列表时卡片形状变化才不穿帮；关掉「缩放跟随」只平移，尺寸会瞬间跳变——调参面板里可以对比。坑二：被筛掉的卡片已经 display:none，没法原地淡出，做法是克隆一份绝对定位的「幽灵」在旧位置淡出再移除。坑三：动画中途再点筛选，先 cancel 掉所有进行中的动画再量位置，否则量到的是半路的视觉位置、卡片会漂移。',
      '实用性：商品筛选、相册分类、看板拖拽排序、表格行重排——凡是「同一批元素换位置/换布局」的场景都是 FLIP 的主场，比给每个元素写绝对定位动画简单一个量级。reduced-motion 时直接切换不播动画；纯 transform + WAAPI，手机无压力。',
    ],
    degrade: '纯 transform 合成层动画；中途点击先取消再量位；reduced-motion 直接切换',
  },
  {
    slug: 'global-attack-map', title: '全球攻击态势大屏 · 弧线打击', en: 'Global Threat Map',
    category: 'chart', difficulty: 2, perfRisk: '低', date: '2027-01-02',
    desc: '真实海岸线轮廓的世界地图上攻击弧线从各大洲飞向服务器节点，命中脉冲扩散，左上角攻击计数、底部拦截日志滚动。安全大屏招牌画面。',
    tags: ['Canvas', '世界地图', '安全大屏', '弧线动画'],
    params: [
      { key: 'density', label: '攻击密度', type: 'range', min: 0.5, max: 8, step: 0.5, def: 2.5, unit: '/s' },
      { key: 'speed', label: '弧线速度', type: 'range', min: 0.3, max: 3, step: 0.1, def: 1, unit: 'x' },
      { key: 'glow', label: '轮廓辉光', type: 'range', min: 0, max: 2, step: 0.1, def: 1 },
      { key: 'labels', label: '城市标签', type: 'toggle', def: true },
      { key: 'color', label: '主威胁色', type: 'color', def: '#facc15' },
    ],
    breakdown: [
      '原理：地图是真实海岸线轮廓——Natural Earth 110m 陆地多边形 115 个环、3408 个点，坐标×10 编码成字符串随代码走（gzip 约 13KB），不用 ECharts 地图组件也不用加载 GeoJSON。每帧把全部环拼成一个 path 填充+辉光描边。攻击弧线是二次贝塞尔：控制点取两端中点再上抬弦长的 28%，只画 head 前 32% 的尾迹段形成彗星感，命中后在目标节点扩散脉冲环。',
      '坑一：经纬度等距投影在高纬度会拉伸（格陵兰、俄罗斯北部偏大），大屏氛围图可接受，要精确就换墨卡托；坑二：3408 个点每帧投影+描边，合并成一个 path 一次 fill/stroke 才不掉帧，逐环 beginPath 手机会卡；坑三：弧线跨太平洋（如旧金山→东京）会横穿整图，真实产品要做最短路径翻转，这里保留横穿——大屏氛围反而更满。南极洲不画。',
      '数据是模拟的（IP 用文档保留段 203.0.113.x），接真实流量时把 spawn() 换成你的 WebSocket/接口事件即可，节点表加你的机房城市。降级：DPR 封顶 2/1.5、离屏停 rAF、reduced-motion 只渲染一帧静态地图。',
    ],
    degrade: '轮廓单 path 批量绘制；DPR 封顶 2/1.5；离屏停 rAF；reduced-motion 静态帧',
  },
];

export const bySlug = (slug: string) => EFFECTS.find((e) => e.slug === slug);
export const CHANGELOG = [
  { date: '2027-01-02', items: ['新增特效：全球攻击态势大屏 · 弧线打击（图表，真实海岸线轮廓世界地图+攻击弧线+命中脉冲+拦截日志，零依赖 Canvas，应用户要求把大屏做成全球攻击画面）', '打磨日 · 图表页瘦身：ECharts 改按特效按需注册（竞速图不再加载折线/环图/tooltip/图例代码），两页图表标题与环图图例改 HTML 覆盖层、去掉 Title/Legend 组件；整页 JS gzip 竞速图 196.7→169.2KB、大屏 196.8→192.5KB，均回到 200KB 线内并留出余量'] },
  { date: '2027-01-01', items: ['新增特效：Flip 转场 · 筛选打乱布局（交互，零依赖手写 FLIP：筛选/打乱/网格列表互切，卡片平滑飞到新位置）'] },
  { date: '2026-12-31', items: ['打磨日 · 复制代码逐份实测：8 个特效的单文件代码逐份在无头 Chrome 打开验证（控制台零报错），修复实测发现的 4 处——大屏复制版图例溢出遮挡柱状图、竞速图标签与条形穿插重叠（类目轴改固定名单）、粒子星云与文字粒子是方块粒子（改圆形柔光贴图）、文字粒子聚拢太散字形糊（弹簧刚度 5→9）；站内版同源一并修复'] },
  { date: '2026-12-30', items: ['新增特效：矩形树图 · 点击下钻（图表，面积看占比、点击放大下钻、面包屑返回，可粘贴层级 JSON）'] },
  { date: '2026-12-29', items: ['打磨日 · 可发现性：新增自动生成的 sitemap.xml（随特效清单更新）+ robots 指向，全站补 canonical 与 OG/Twitter 分享元信息；首页「最新特效」与特效库改为按日期倒序，最新特效置顶'] },
  { date: '2026-12-28', items: ['新增特效：玻璃折射 · 色散边缘光（Three.js，RenderTarget 折射 + 色散 + 菲涅尔边缘光，可拖拽旋转）'] },
  { date: '2026-12-27', items: ['站点首版上线：骨架 + 首发 6 个特效（Three.js 2 / 图表 2 / 交互 2）', '调参面板、复制单文件代码、FPS 实时显示、性能卡全线标配'] },
];
