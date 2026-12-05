# 星渊档案 · 光环观测（Astral Vault）

> 一款以**实时光环特效、动态画面与音乐**为核心的随机抽取网页。
> 没有关卡、没有付费、没有账号，只有一个 `ROLL ×1` 按钮和一道永远在运动的星环。

## 🔗 在线游玩

**https://zouzhenghao.github.io/astral-vault/**

由 **GitHub Pages** 从 `main` 分支根目录自动发布，打开即玩，无需安装、无需登录。
仓库：<https://github.com/zouzhenghao/astral-vault>

---

## 这一版做了什么：对齐 Roblox 抽光环体验

本项目参照 Roblox 上抽光环类体验（以 **Sol's RNG** 为代表）的结构**整体重做**，不是在原版上小修小补：

| Sol's RNG 的特征 | 星渊档案的实现 |
|---|---|
| 单键 `Roll`，没有十连 | 首屏一个大 **ROLL ×1**，全站只有单抽 |
| 光环是可持续展示的 VFX | 中央**实时展示台**，抽到后自动装备，逐帧持续旋转 / 脉动 / 喷射粒子 |
| 结果标注 `1 in N` | 揭晓大字 `CHANCE OF 1 in N`，概率面板按当前运气与保护实时重算 |
| 按稀有度分级的 Opening Cutscene | 4 级开场：闪场 → 彩雾 + 符号脉冲 → 黑场 + 冲击波 + 公告 → 隐藏档多章节演出 |
| 极高稀有度全服公告 | `HAS FOUND …` 横幅 + 光柱 |
| Aura Storage / 图鉴 | 19 张光环图鉴，按稀有度筛选、未发现锁定、可重播演出、可切换装备 |
| 画面一直在动 | WebGL 着色器 + Canvas 粒子层 + Web Audio 实时合成，**全程逐帧生成，无静止帧** |

素材全部由本项目自行整合并标注授权：7 张 ESA/Hubble 真实天体照片、5 首 Kevin MacLeod 配乐、Kenney CC0 音效、原创循环 GIF，以及**自制程序化实时光环引擎与七档原创乐句**（授权零风险）。

---

## 玩法

1. 按下中央的大 **ROLL ×1**（只有单抽，没有十连）。
2. 背景乐会尝试自动播放；浏览器要求先交互时，点右上「开启声音」。
3. 揭晓时刻对齐到背景曲的**下一拍**，随后按稀有度播放分级开场。
4. 结果以大字显示 `CHANCE OF 1 in N`，并给出本次抽取的实际边际概率。
5. 光环自动装备到展示台，**持续实时旋转、脉动、喷射粒子**；也可在图鉴里手动切换装备或重播演出。
6. 传说及以上会出现全局公告横幅与光柱；隐藏档「星渊」有 12 秒以上的多章节演出，并按层数继续叠加。

右侧 / 下方 HUD 实时显示：随机运气值、十抽进度、概率保护进度、累计 ROLL 数与已发现种类。收藏保存在浏览器 `localStorage`，不上传服务器。

---

## 稀有度与概率

概率池总量 `100,000,000`，每一抽都通过 `crypto.getRandomValues` 做**无偏拒绝采样**。

| 稀有度 | 标签 | 整档概率 | 单卡分母 | 演出时长 |
|---|---|---|---|---|
| 尘埃 | 普通 COMMON | 65% | 约 `1 in 4.62`（每张） | 0.6 s |
| 辉石 | 少见 UNCOMMON | 24% | 约 `1 in 12.5` | 0.9 s |
| 极光 | 稀有 RARE | 8% | 约 `1 in 37.5` | 1.4 s |
| 星云 | 史诗 EPIC | 2.5% | `1 in 120` | 2.1 s |
| 恒星 | 传说 LEGENDARY | 0.45% | 约 `1 in 667` | 3 s |
| 奇点 | 神话 MYTHIC | 0.049999% | 约 `1 in 6000` | 4.5 s |
| 星渊 | 隐藏 TRANSCENDENT | `1 in 100,000,000` | 第 n 层 `1 in (100,000,000 × 2ⁿ)` | ≥ 12 s，逐层 +1.6 s |

概率面板会随**概率保护**与**运气状态**实时重算，揭晓处显示的是本次抽取的边际概率。非整数倒数统一标注「约」。

### 隐藏档

星渊整档基础概率为 `1 in 100,000,000`（亿分之一）。命中后用公平二选一持续加深，恰好第 n 层的独立概率为 `1 in (100,000,000 × 2ⁿ)`，例如第 1 层为 `1 in 200,000,000`。层数用 `BigInt`，**没有预设上限**，每层独立计入图鉴；演出时长随层数线性叠加，并始终提供「跳过演出」。

### 概率保护与运气

- 连续 9 次未达到史诗后触发保护：普通档 −10 个百分点、史诗档 +10 个百分点，直到抽出史诗或更高。
- 每轮随机获得 **1–50 点运气**。累计 10 次单抽后该值**翻倍**，用于第 11 抽：例如 40 点变 80 点，即有 80% 概率进入「双倍稀有率池」。
- 双倍池把非普通档权重乘二，普通档吸收差额，总概率精确为 100%；消耗后重新掷出基础运气。

---

## 分级开场（Opening Cutscene）

| 级别 | 档位 | 演出 |
|---|---|---|
| 0 | 普通 / 少见 | 半透明闪场、小幅星形脉冲、短促确认音 |
| 1 | 稀有 / 史诗 | 彩色雾场、稀有度符号二次脉冲、多声部乐句 |
| 2 | 传说 / 神话 | 全黑场、大星形旋转、冲击波、光柱、全局公告、专属高潮配乐 |
| 3 | 隐藏 | 临界静默 → 引力聚焦 → 星门碎裂 → 穿越视界 → 星河重生 → 逐层深层回响，每层追加粒子爆发与升调 |

七档各有**独立谱写的揭晓乐句**（尘光、蓝潮、极光之帆、猎户座来信、日冕序曲、引力赞歌、星河重生），档位越高声部越多：主旋律、高八度回声、低八度、和弦、低音线与琶音逐层加入，并压缩进该档演出时长内。演出室可逐档试听，不影响收藏与统计。

---

## 技术架构（全动态）

纯静态、零依赖、零构建，可离线运行（音频采样在 `file://` 下自动降级）。

| 文件 | 职责 |
|---|---|
| `index.html` | 页面结构：展示台、控制台、最近发现、图鉴、演出室、规则 |
| `aura.css` | 全新 UI：深色宇宙 + 霓虹，移动优先，分级开场与响应式 |
| `engine.js` | **实时光环引擎**：原生 WebGL 逐帧生成星尘视差、环带、射线、日冕、引力视界与冲击波；Canvas 2D 叠加轨道粒子、符号与冲击波；无 WebGL 时完整 2D 回退 |
| `audio.js` | Web Audio 混音总线：背景乐媒体时钟、踩拍、采样音效、七档合成乐句、授权高潮曲、压缩器 |
| `score.js` | 七档原创乐句数据（BPM / 旋律 / 和弦 / 音色）与实时合成器 |
| `game.js` | 概率池、无偏抽样、存档、抽取流程、演出编排、装备与图鉴 |
| `media.js` | 素材表与署名渲染 |
| `media/` | 照片、配乐、音效、原创循环 GIF |
| `.nojekyll` | 让 GitHub Pages 原样发布静态文件 |

**「实时」的具体含义**：WebGL 片元着色器每帧按时间、稀有度、卡面变体、指针视差与冲击波进度重新计算光场；Canvas 层每帧重绘上百个轨道粒子与中心符号；背景叠加原创循环 GIF；音频由振荡器实时合成。装备光环后展示台**永久持续运动**，而不是只在抽取瞬间播一段动画。

兼容与无障碍：`prefers-reduced-motion`、手动「减少动态」、「跳过演出」、静音、键盘焦点样式、`aria-live` 播报、WebGL 上下文丢失回退、移动端单列布局。

---

## 素材与授权（自行整合，全部可合法使用）

| 类别 | 来源 | 许可 |
|---|---|---|
| 7 张真实天体照片 | ESA/Hubble（创生之柱、M51、蝴蝶星云、猎户座、船底座、Westerlund 2、触须星系） | CC BY 4.0，页面内逐张署名并链接原页 |
| 5 首配乐 | Kevin MacLeod / incompetech.com | CC BY 4.0，保留 ISRC 与署名 |
| Kenney 音效采样 | *Sci-Fi Sounds*（原始归档见 `sci-fi-source.zip`） | CC0 1.0 |
| 循环星流动图 | `media/stellar-current.gif`，由 `make-motion.py` 生成 | 本项目原创 |
| 光环、粒子、星尘、乐句 | `engine.js` / `score.js` 程序化实时生成 | 本项目原创，无第三方授权问题 |

逐项署名与改动说明见 [media-credits.txt](media-credits.txt)：照片仅作背景叠加光效，配乐做片段截取与音量自动化，网页内均提供可见署名与许可链接。

---

## 本地运行

```bash
cd astral-vault
python -m http.server 8000
```

浏览器打开 `http://localhost:8000/`。建议用本地 HTTP 服务而非双击打开，以便加载音效采样与高潮曲。

---

## GitHub 完整部署

当前仓库 **已部署**，无需额外操作即可访问在线地址。部署方式：GitHub Pages → **Deploy from a branch** → `main` / `/ (root)`，推送后自动构建（约 1 分钟）。

### 已发布内容

`index.html`、样式、5 个 JS 模块、`media/` 全部素材、`.nojekyll`、README 与许可文件。仓库首页 README 即为项目介绍，页面顶部与仓库 About 中的 Website 指向同一个在线入口。

### 从零复现（换账号 / 新仓库时）

```bash
# 1. 在 GitHub 新建空仓库（不要勾选 Initialize with README）

# 2. 在项目目录执行
git init
git add -A
git commit -m "feat: 星渊档案 · 实时光环观测"
git branch -M main
git remote add origin https://github.com/<用户名>/<仓库名>.git
git push -u origin main

# 3. 仓库 Settings → Pages → Build and deployment
#    Source: Deploy from a branch
#    Branch: main / (root) → Save
```

推送成功后访问 `https://<用户名>.github.io/<仓库名>/`。

### 可选：改用 GitHub Actions 部署

若希望用 CI 产物发布，把 Pages 的 Source 改成 **GitHub Actions**，并新增 `.github/workflows/pages.yml`：

```yaml
name: Deploy Pages
on:
  push:
    branches: [main]
permissions:
  contents: read
  pages: write
  id-token: write
jobs:
  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: .
      - id: deployment
        uses: actions/deploy-pages@v4
```

两种方式**二选一**，当前仓库使用分支部署。

### 部署自检

- 打开在线地址，确认展示台持续运动、ROLL 可抽、`1 in N` 显示正确；
- 演出室七档可试听、隐藏档可输入层数；
- 手机宽度（390px）无横向溢出；
- 浏览器控制台无 404 / JS 异常。

---

## 说明

- 本版本为纯静态前端，「实时」指**客户端逐帧实时渲染与 Web Audio 实时合成**，不需要后端。若需要跨设备实时同步排行榜或真正的全服公告，需要另加服务端；当前版本以纯静态方式本地模拟公告。
- 收藏、装备与运气进度存在浏览器 `localStorage`（键 `astral-vault/v1`），清除浏览器数据会重置。
- 浏览器自动播放策略可能拦截背景乐，页面提供「开启声音」按钮，首次点击后音频总线即启动。
