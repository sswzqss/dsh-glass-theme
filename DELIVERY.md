# 交付说明

## 项目仓库

- GitHub：<https://github.com/sswzqss/dsh-glass-theme>
- 可见性：**私有仓库**（`sswzqss` 账户）；确认无误后可在仓库 Settings 中改为公开
- 分支：`main`
- 主题版本：`1.3.0`
- 许可证：`AGPL-3.0-only`（沿用上游仓库根目录 `LICENSE` 原文；上游 `package.json`
  中曾标注 MIT 的元数据差异已记录在 `NOTICE`）

## 安装与使用

### 直接安装预构建版本

仓库已提交构建产物 `lib/`，无需安装依赖或重新构建：

```sh
git clone https://github.com/sswzqss/dsh-glass-theme.git
```

1. 打开 DeepSeek Harness（已验证 DSH `0.4.0-rc.2` Desktop）。
2. 进入 **插件 → 添加插件**，选择克隆下来的 `dsh-glass-theme` 目录。
3. 若 profile 未自动启用新 bundle，启用 `dsh-glass-theme`。
4. 刷新 Web 界面或重启 DSH 窗口；主题**默认开启**。

### 使用位置

- 总开关：**插件 → dsh-glass-theme → 玻璃主题**。
- 外观调节：**设置 → 通用设置 → 外观**的正下方。
- 可调项：云母 / 兼容模式、玻璃模糊、磨砂度、色调、颜色深浅、背景亮度、流体 /
  壁纸、粒子鲸鱼、小鱼、网状交互、鼠标辉光、悬停下压。

### 可选：从源码构建

```sh
npm install
npm run build
npm run verify
```

需要 Node.js `>=20`；随后同样通过 **插件 → 添加插件** 安装目录。

## 复刻对照与验证结论

- 参照基线：`WYH66666666/DSH-Transparent-UI-Plugin` 上游 **v1.3.0**，commit
  `d94431a95bd147c11ef3fe95fa1915d1e96b028b`。
- 源码核对：上游 `src/` 的 26 个文件中，**19 个逐字节一致**；**7 个仅做
  DSH 0.4 API / 包标识兼容修改**；新增 1 个 `icons.tsx`，用于替代 DSH 0.4
  移除的 16 px 对勾图标。
- 样式核对：上游全部主题声明与玻璃参数均保留；唯一新增规则是让 DSH 0.4 不透明的
  聊天中栏透明，从而露出其后的流体 / 壁纸。未改动任何模糊、透明度、磨砂、颜色、
  圆角、阴影、字体、粒子或交互参数。
- 实机验证：在 DSH `0.4.0-rc.2` Desktop（Windows 内置 Chromium）验证了总开关卡片、
  外观控件、浅色 / 深色云母、深色兼容模式、聊天中栏透明和状态恢复。
- 自动校验：`npm run verify` 通过；从 GitHub 私有仓库重新浅克隆后再次运行通过。
- 实机截图：[docs/screenshots/dsh-0.4-input-light.png](docs/screenshots/dsh-0.4-input-light.png)。

### 验证边界

以下项目未在本轮实机逐项操作：图片 / 视频壁纸的上传与播放、File System Access
重新授权，以及小鱼、网状交互、鼠标辉光、悬停下压各开关的单独切换。这些功能的
源码与参数均与上游一致；macOS、Linux 与非 Chromium 浏览器未测试。

完整逐文件清单、SHA-256、差异说明与验证记录见
[docs/REPLICATION.md](docs/REPLICATION.md)；双语使用文档见
[README.zh.md](README.zh.md) 与 [README.md](README.md)。
