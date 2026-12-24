# 玖弦小站设计系统

## 视觉与排版

站点采用夜间编辑部的阅读节奏。浅色纸为 `#f2f1eb`，墨为 `#1f2521`。深色纸为 `#141714`，墨为 `#e2e4dc`，信号色为 `#8b8cff`。

`packages/ui/src/styles/globals.css` 是唯一的样式入口。主题桥映射语义颜色、字体和间距。字体通过 Fontsource 自托管，中文字体使用带 Unicode 范围的子集，浏览器按需加载。标题与界面使用 Instrument Sans 和 Noto Sans SC，长文使用 Literata 和 Noto Serif SC，代码使用 JetBrains Mono。

容器最大宽度为 82rem，正文宽度为 45rem。桌面左右边距为 48px，移动端为 16px。首页桌面区块间距为 144px，移动端为 64px。空内容区块不渲染，单个项目使用专题卡。

## 层级与交互

`@hataraku/ui` 提供基础控件和语义令牌，`@hataraku/components` 组合基础控件，`apps/web` 负责页面布局和业务交互。包不得反向引用应用或服务端模块。

主题跟随系统并由 next-themes 持久化。夜间观测台保持深色实体，视图由用户通过按钮或方向键切换。动效支持 reduced-motion，内容列表和阅读正文使用不同的排版与宽度。

## 验证

运行 `pnpm run check:design` 检查设计值、依赖边界与样式入口，运行 `pnpm run ready` 检查完整交付。浏览器检查应覆盖明暗主题、320 至 1920 像素宽度、键盘与 200% 缩放。对比度以当前主题稳定后的实际计算色为准。
