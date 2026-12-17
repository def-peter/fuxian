# Infographic 渲染验证

正文应当立即可读，信息图在后台完成渲染。

```infographic
infographic list-row-horizontal-icon-arrow
data
  title 浮现发布流程
  desc 从需求确认到稳定交付
  lists
    - label 需求确认
      desc 明确范围与阅读目标
      icon lucide/clipboard-check
    - label 安全渲染
      desc 保留官方排版与中文换行
      icon lucide/shield-check
    - label 稳定导出
      desc 预览与 PDF 使用相同快照
      icon mdi/file-check-outline
```

```infographic
infographic list-row-simple-horizontal-arrow
theme dark
  colorPrimary #61DDAA
  colorBg #1F1F1F
data
  title 深色主题
  desc 官方内置主题与作者颜色保持不变
  lists
    - label 本地渲染
      desc 不依赖远程渲染服务
    - label 可选择文字
      desc 保留 foreignObject 文本结构
```

```infographic
infographic compare-quadrant-quarter-simple-card
data
  compares
    - label 未授权图标
      icon ref:remote:https://example.test/icon.svg
```

## 官方扩展模板

```infographic
infographic chart-wordcloud
data
  items
    - label 完整保留官方词云布局
      value 100
    - label 中文排版
      value 72
    - label 可复制文字
      value 58
    - label 同一份 SVG
      value 44
    - label 屏幕 全屏 复制 PDF
      value 30
```

```infographic
infographic sequence-interaction-default-badge-card
data
  title 发布时序
  relations
    author[文档作者] -->|写入一段需要验证自动换行与宽度计算的较长中文内容| fuxian[浮现]
    fuxian -->|呈现经过安全清理且仍可选择的官方信息图| reader[阅读者]
```

```infographic
infographic list-row-simple-illus
data
  title 可信插图资源
  desc 插图在进入文档前完成净化并嵌入 SVG
  lists
    - label 本地插图
      desc 明确指定 Lucide 资源时不访问网络
      illus lucide/coffee
    - label 同源输出
      desc 正文 全屏 复制与 PDF 使用同一快照
      illus mdi/shield-check
```

```infographic
infographic relation-dagre-flow-tb-animated-badge-card
data
  relations
    source[Markdown 源文档] -> snapshot[安全 SVG 快照] -> output[屏幕与 PDF]
```

## 官方完整配置

```infographic
infographic
width 720
height 360
design
  structure
    type list-row
    gap 24
  item
    type compact-card
  title
    type default
data
  title 自定义设计与完整主题
  lists
    - label Alpha
      desc 保留官方设计能力
      attributes
        opacity 0.85
    - label Beta
      desc 保留官方主题能力
theme light
  title
    fill #0052CC
    font-size 30
    font-style italic
  item
    label
      fill #D4380D
      font-weight 900
  stylize
    type rough
    roughness 1
    bowing 1
```

## 官方命名色板与可信资源

```infographic
infographic quadrant-quarter-circular
data
  title 企业优势列表
  desc 展示企业在不同维度上的核心优势与表现值
  compares
    - label 品牌影响力
      value 85
      desc 在目标用户群中具备较强认知与信任度
      time 2021
      icon mingcute/diamond-2-fill
      illus creative-experiment
    - label 技术研发力
      value 90
      desc 拥有自研核心系统与持续创新能力
      time 2022
      icon mingcute/code-fill
      illus code-thinking
    - label 市场增长快
      value 78
      desc 近一年用户规模实现快速增长
      time 2023
      icon mingcute/wallet-4-line
      illus business-analytics
    - label 服务满意度
      value 88
      desc 用户对服务体系整体评分较高
      time 2020
      icon mingcute/happy-line
      illus feeling-happy
    - label 数据资产全
      value 92
      desc 构建了完整用户标签与画像体系
      time 2022
      icon mingcute/user-4-line
      illus mobile-photos
    - label 创新能力强
      value 83
      desc 新产品上线频率高于行业平均
      time 2023
      icon mingcute/rocket-line
      illus creativity
theme light
  palette antv
```

## 中英文混排与全角空格

```infographic
infographic list-grid-badge-card
data
  title 09　架构现状与风险
  desc 2026-12-17 核对　·　区分计算、验证和发布
  lists
    - label 计算
    - label 验证
    - label 发布
design
  structure
    type list-grid
    columns 3
  item
    type badge-card
    width 282
```
