# DSH 玻璃质感主题

[English](README.md) | 中文

**DeepSeek Harness 0.4 的独立玻璃质感（Glassmorphism）主题**，一比一复刻自
[WYH66666666](https://github.com/WYH66666666) 的
**Aqua / [DSH-Transparent-UI-Plugin](https://github.com/WYH66666666/DSH-Transparent-UI-Plugin) v1.3.0**。

顶栏、侧边栏、输入框、统计行、轨迹视图和设置弹窗都成为磨砂玻璃；玻璃下面是
流动的流体板，或你自己选择的图片 / 视频壁纸。关闭总开关即恢复 DSH 原生界面，
不会改动 DSH 自身任何文件。

## 效果预览

以下四张主预览来自上游 v1.3.0 原始仓库。本项目保留了上游样式表的全部声明与
数值，仅多出一条 DSH 0.4 布局兼容规则（见[与上游的一致性](#与上游的一致性)）。

| 浅色 · 云母效果 | 深色 · 云母效果 |
| --- | --- |
| ![浅色云母效果](docs/screenshots/upstream/upstream-light.png) | ![深色云母效果](docs/screenshots/upstream/upstream-dark.png) |

| 浅色输入栏 | 深色输入栏 |
| --- | --- |
| ![浅色输入栏](docs/screenshots/upstream/upstream-input-light.png) | ![深色输入栏](docs/screenshots/upstream/upstream-input-dark.png) |

**DSH 0.4.0-rc.2 实机验证**（本独立包，浅色云母模式）：

![DSH 0.4 实机输入栏](docs/screenshots/dsh-0.4-input-light.png)

## 特性

- **云母效果**：顶栏、侧边栏、发送框、统计行、轨迹窗变为悬浮玻璃卡片；玻璃
  模糊度与磨砂度可调。
- **兼容模式**：保持 DSH 原生布局，只把材质换成通用玻璃，其他插件的界面也会
  自动玻璃化。
- **背景自由**：流体板（色调、颜色深浅可调）或自定义图片 / 视频壁纸（铺满页面、
  比例不变、窗口缩放实时自适应），图片与视频分别提供模糊度、磨砂度或亮度控制。
- **背景亮度自动跟随深浅模式**：深色模式 0–50 压暗，浅色模式 50–100 提亮，
  50 保持原样。
- **粒子鲸鱼**：deepseek.com/harness 同款粒子鲸鱼的 2D 移植，位于聊天区域
  正中央；深色模式白粒子，浅色模式灰粒子。
- **环境装饰与悬停效果**：小鱼 / 气泡 / 浮游生物、交互点阵、跟随色调的鼠标
  辉光、3D 悬停下压，均可单独开关。
- **Harness 光泽铭牌**：深色模式侧边栏铭牌使用 135° 渐变描边 + 柔光的「Harness」
  药丸；浅色模式保持原生铭牌。
- **边缘渐变模糊**：页面顶部、底部各 5 px 渐变模糊带，内容滚动到边缘渐入模糊。
- **设置页玻璃化**：DSH 设置弹窗同样套用玻璃材质。
- **一键开关**：关闭即完全还原原生界面；关闭插件即移除全部注入样式。

## 兼容性

| 项目 | 值 |
| --- | --- |
| 主题版本 | `1.3.0`（对应上游 v1.3.0 视觉基线） |
| DeepSeek Harness | `>=0.4.0-rc.2 <0.5.0` |
| 已实机验证 | DSH `0.4.0-rc.2` Desktop，Windows，内置 Chromium |
| 构建环境 | Node.js `>=20`（仅重新构建时需要） |
| 许可证 | `AGPL-3.0-only` |

DSH 0.1 / 0.3 不能加载本包：本包使用 DSH 0.4 的
`@deepseek-ai/dsh-client-store` 导入、`plugins.bundle.config` 槽位，以及新版的
无固定尺寸图标组件。本次发布未在 macOS、Linux 或非 Chromium 浏览器上验证。

## 安装

### 方式一：安装本地目录（推荐）

`lib/` 已构建并提交到仓库，安装时无需 `npm install`，也无需重新构建。

1. 克隆仓库：

   ```sh
   git clone https://github.com/sswzqss/dsh-glass-theme.git
   ```

2. 打开 DeepSeek Harness，在 **插件 → 添加插件** 中选择克隆下来的
   `dsh-glass-theme` 目录。若你的 profile 不会自动启用新 bundle，请启用
   `dsh-glass-theme`。
3. 刷新 Web 界面或重启 DSH 窗口。主题**默认开启**。

> DSH 插件管理器支持把本地包目录直接作为 bundle 安装。请不要手动往 DSH
> 应用程序目录里复制文件——本项目是 profile 插件层，可正常安装、停用和卸载。

### 方式二：从源码构建

只有修改源码或想重新生成 `lib/` 时才需要：

```sh
npm install
npm run build
npm run verify
```

之后同样通过 **插件 → 添加插件** 安装 `dsh-glass-theme` 目录。

## 使用

安装后打开 **插件 → dsh-glass-theme → 玻璃主题**。该卡片与其他 DSH 插件卡片
形状一致，里面是总开关 **开启 / 关闭**。

其余全部调节位于 **设置 → 通用设置 → 外观** 的正下方：

| 控件 | 默认值 | 作用 |
| --- | --- | --- |
| 模式 | 云母效果 | **云母效果**（悬浮玻璃卡片）或**兼容模式**（原生布局 + 通用玻璃） |
| 玻璃模糊度 | `20 px` | 玻璃面板的背景模糊半径 |
| 磨砂度 | `7%` | 磨砂白 / 灰罩强度 |
| 色调 | `320°` | 流体与鼠标辉光的色相，0–360° 连续调节 |
| 颜色深浅 | `25` | 流体颜色的浓淡，0–100 |
| 背景亮度 | `50` | 深色 0–50 压暗，浅色 50–100 提亮 |
| 背景 | 流体 | **流体**或**壁纸** |
| 壁纸 | — | 选择图片 / 视频、删除；图片有模糊度 / 磨砂度，视频有模糊度 / 亮度 |
| 粒子鲸鱼 | 开 | 聊天区域正中央的粒子鲸鱼 |
| 小鱼 | 开 | 背景鱼群、气泡、浮游生物 |
| 网状交互 | 开 | 跟随鼠标排斥的交互点阵 |
| 鼠标辉光 | 开 | 与色调匹配、从玻璃下透出的辉光 |
| 悬停下压 | 开 | 玻璃面板悬停时的 3D 下压倾斜 |

总开关关闭时，外观下方的整块主题控件自动隐藏，界面恢复原生；重新打开总开关
后控件恢复。

视频壁纸通过浏览器的 File System Access 权限“记住”已选文件；若刷新后视频未
自动播放，再点一次 **选择视频** 即可恢复授权。不支持 File System Access 的
浏览器会退回浏览器内存储。

## 与上游的一致性

本项目不是“仿制外观”或重新设计，而是直接使用上游 v1.3.0 的源码、CSS、
着色器、字体、粒子与交互逻辑：

- 上游 **26 个源文件中有 19 个与本项目逐字节一致**；
- **7 个文件仅因 DSH 0.4 API 与包名变化而修改**；
- **新增 1 个文件**（`src/client/icons.tsx`，16 px 对勾图标兼容包装）；
- **唯一的 CSS 改动**：让 DSH 0.4 中原本不透明的聊天中栏透明，露出其后的
  流体 / 壁纸；
- 没有修改任何模糊、透明度、磨砂、颜色、圆角、阴影、动画时长、字体、
  粒子参数或交互参数；
- 上游 `LICENSE`、署名与完整 v1.3.0 更新日志均已保留。

完整的逐文件核对、差异内容和实机验证记录见
[docs/REPLICATION.md](docs/REPLICATION.md)。

## 校验

```sh
npm run verify
```

离线校验会检查包清单与 Cordis 补丁、`__ModuleLoader__` 封装、允许外置的
模块、两个设置槽位、上游 CSS token 与精确的玻璃卡片混合值，并在模拟
module loader 中执行编译后的客户端，确认注入 4 份样式且不再引用被移除的
旧图标。

DSH 0.4.0-rc.2 实机验证覆盖：插件总开关卡片、通用设置中全部控制项、浅色与
深色云母模式、深色兼容模式、聊天中栏透明和流体背景，以及恢复初始浅色云母
状态。验证细节与未覆盖项见 [docs/REPLICATION.md](docs/REPLICATION.md)。

## 目录结构

```text
dsh-glass-theme/
├─ src/                 上游 v1.3.0 主题源码 + DSH 0.4 兼容层
├─ lib/                 预构建运行时：client.js、index.js、invariant.js
├─ scripts/build.mjs    独立 esbuild + PostCSS 构建脚本
├─ scripts/verify.mjs   离线契约与回归校验
├─ docs/                复刻核对记录与截图
├─ cordis.patch.yml     DSH bundle 补丁，注册 ui-glass-theme
├─ package.json
├─ CHANGELOG.md         上游更新日志 + 本次移植说明
├─ LICENSE              上游 AGPL-3.0 原文，未改动
└─ NOTICE               署名与修改记录
```

## 许可证与署名

本项目以 **GNU Affero General Public License v3.0** 发布，见 [LICENSE](LICENSE)
与 [NOTICE](NOTICE)。

原始主题与实现：**WYH66666666（John Wu）**及贡献者，
<https://github.com/WYH66666666/DSH-Transparent-UI-Plugin>，v1.3.0，提交
`d94431a95bd147c11ef3fe95fa1915d1e96b028b`。

本独立版本：重新打包、DSH 0.4 兼容适配与发行。上游 `package.json` 的
`license` 字段写的是 MIT，而上游仓库根目录的 `LICENSE` 为 AGPL-3.0；本版本
按仓库根许可证采用 `AGPL-3.0-only`。完整说明见 [NOTICE](NOTICE)。
