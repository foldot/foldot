# Foldot 产品路线

[English](roadmap.md) · [开始使用](../README.zh-CN.md) · [工作流与已知差距](workflows.md)

**Unfold your ideas.** The open-source canvas you can build on.

Foldot 的名字来自 Fold 和 Dot。Foldot 是一款开源、可扩展的画布，让每个人都能把想法变成可交互、可交接的作品，也让开发者在同一张画布上构建专业工具。我们以 Miro 和 Figma 的工作流、交互和完成度为参照。产品仍处于 Alpha 阶段，[这些差距](workflows.md)还需要补齐。

## 开发分支

[输入标签时继续画流程](guide.md#continue-from-a-label)。直接点工具栏续画、切换下一形状或增加同级分支。横竖屏切换时保留文字选区和缩放比例。

[指定缩放定位点](guide.md#keep-a-point-fixed)。在属性面板固定一个角、边中点或中心，再调整宽高。React 宿主可向 `planMatchSize` 传入 `origin`。

[单个对象的尺寸编辑](guide.md#resize-one-object)与多选共用同一套输入方式。曲线的控制柄和点击区域随尺寸变化，单张图片默认等比缩放。

[按各自尺寸增减或缩放](guide.md#resize-by-an-amount-or-percentage)。在宽高不一致时也能按方向键微调，在 **Match size** 中可预览整批修改，确认后一次撤销。

[多选后直接修改宽高](guide.md#edit-selected-dimensions)，可保留各自的比例、原间距和连线。React 宿主可用 `measureMatchSize` 读取每一轴是否等值。

[筛选原型变化](guide.md#find-prototype-changes)。可按屏幕、属性和文字查找，只应用当前勾选的结果及列出的关联项。

[分批应用原型更新](guide.md#apply-selected-prototype-changes)。新增屏幕及关联跳转一起生效，接手人可离线处理剩余变化。

[核对按钮跳转的变化](guide.md#redirect-linked-choices)。调整分支目的地后，沿用与连线关联的按钮，保留手工配色和位置。没有对应屏幕的目标需要先纳入更新。

[新建节点时选择路径和线型](guide.md#choose-a-connector-path-in-quick-create)，可连续沿用或从同一来源再拉出分支。React 宿主通过 `connectionRule` 检查本次连线的路径和线型。

[连接已有步骤](guide.md#connect-to-an-existing-step)可以从快速创建面板搜索节点，让分支汇合或连回上一步。确认前可[拖动两端或输入精确位置](guide.md#adjust-the-connection-points)，实时预览路径。React 宿主通过 `reviewQuickLinks` 获取目标并校验连接。

[按出现位置替换文字](guide.md#replace-selected-matches)支持文本、表格单元格和连接线标签。画板和 React SDK 共用同一套匹配、替换与撤销逻辑。

[跨屏对比样式](guide.md#compare-screen-styles)支持按关联屏幕或属性筛选，预览恢复效果，一次应用和撤销。画板和 SDK 复用同一套操作。

[单独恢复样式](guide.md#reset-a-single-style)可以让字号、颜色等属性重新跟随原稿，保留其他本地修改。React SDK 提供相同的字段查询与恢复操作。

[选择相似对象](guide.md#select-matching-objects)可以在本页、当前画框或同级图层中组合条件，逐项核对后再批量编辑。React SDK 提供相同的查询能力。

[导出前检查](guide.md#review-before-export)会列出当前演示范围涉及的原型更新、保留的修改和新增步骤。SDK 提供相同的 `prototypeUpdates` 接口。

[选择原型起点](guide.md#choose-a-starting-step)让你在输入最后一步文字时直接预览流程。多条路线汇合时可以自己选起点。宿主可通过 `prototypeStarts` 获取相同的候选项。

[保留手调折点](guide.md#keep-manual-points)。移动或移除中间步骤时可比较保留与重置两种路线，确认前查看被图形覆盖的点数。SDK 通过 `routePoints` 提供相同能力。

[移动已连接的步骤](guide.md#move-a-connected-step)。将中间步骤拖到另一条线上，预览原位置如何接回、新位置如何接入。React 宿主可使用 `stepDestinations` 和 `planStepMove`。

[移除步骤并重新连接](guide.md#remove-and-reconnect)。先预览跳过中间步骤后的路线。关联原型按钮可以同步改向，原画面保留在画布上。React 宿主使用 `planStepRemoval`。

[在相连的步骤之间插入节点](guide.md#insert-between-steps)。直接选中图形，按标签选择一条入线或出线。插入后可核对关联原型的变化。React 宿主可以组合使用 `stepConnections` 和 `planConnectorStep`。

[预览自动布局中的新步骤](guide.md#preview-a-step-in-its-layout)。在选择形状时就能看到相邻图形和连线的位置变化。宿主可用 `planFramedStep` 返回的 `previewScene()` 读取预览坐标。

[在自动布局末尾连续输入](guide.md#keep-typing-at-the-end-of-a-layout)。在末尾按 **Ctrl/⌘ + Enter** 可创建同类图形并直接输入。移动其他图层、调整固定尺寸或遮挡已有内容时仍会显示预览。React 宿主可通过 `plan.canAppend` 复用这一判断。

[在自动布局中继续画流程](guide.md#continue-in-auto-layout)。横排、竖排和自动换行网格中可预览新增步骤的位置与画框尺寸。React 宿主可给 `planFramedStep` 传入 `order`，复用相同的布局和撤销行为。

[在画框边缘继续画流程](guide.md#continue-past-a-frame-edge)。快速创建时可以预览扩框，也可以把下一步放到页面顶层。React 宿主可通过 `planFramedStep` 查看同样的方案。

[移入画框](guide.md#move-to-frame)。搜索同页自由布局画框，预览空位或指定坐标，也可以把选区原地移回页面顶层。React 宿主可用 `reviewFrameMove` 实现同样的操作。

[跨画框统一位置](guide.md#match-positions-across-frames)。可以套用某个画框的坐标，或输入各画框内的统一目标位置。也可以按页面坐标整组平移。图层留在原画框中，一次撤销恢复原布局。

[精确移动选区](guide.md#move-a-selection-precisely)。输入偏移量，或把选区的角、边中点或中心放到指定坐标。画板和 React 宿主使用同一套移动逻辑，两个坐标可一起撤销。

[沿用连线样式](guide.md#continue-a-styled-connector)。快速创建时可以预览和沿用入线的路径、颜色、粗细、线型和两端标记，也可以互换标记。新增同级分支会在同一条边上寻找空位。离线可编辑文件也支持这些操作。

[预览新增连线的样式](guide.md#style-new-connectors)。续画时，如果进入选中节点的可见连线样式一致，新线会沿用这套样式。批量创建、按顺序连接也能预设新线的路径、线型、颜色、粗细和两端标记。React 应用可用 `incomingConnectorStyle` 读取入线样式。

[续画流程](guide.md#extend-flow)可以把清单接到选中的便签或图形上，生成顺序步骤、并行分支或汇合到同一终点的分支。起点和原有连线保留原来的 ID。React 应用可向 `planBulkCreate` 传入 `fromId` 和 `direction`。

[批量创建](guide.md#bulk-create)能把文字列表、段落或粘贴的单元格变成可编辑的卡片，也可同时生成连线，接着预览原型。画板和第三方应用共用 SDK 的布局与连线规则。

[便签和图形双向转换](guide.md#turn-a-sticky-note-into-a-decision)保留对象 ID、评论、连线端点和原型来源。配套服务支持合并同时发生的换形和图形参数修改。

[画框布局网格](guide.md#layout-grids)支持列、行和方格。画框设置可共享，整个编辑器的显示开关只影响自己。预览、吸附和 SDK 使用同一套尺寸计算。

[标尺与参考线](guide.md#rulers-and-guides)可以为同一页的作品设置共享边距。可编辑文件保留参考线，演示和图片不显示。

[批量重命名图层](guide.md#rename-layers)支持预览名称和智能动画配对变化。编辑器和 React SDK 共用同一套匹配规则，整批修改可一次撤销。

[统一尺寸](guide.md#match-size)可以沿用对齐时选定的基准对象，调整一组图层并保留原间距。编辑器和 React SDK 共用同一套尺寸计算和撤销操作。

在开发分支可以[对齐到基准对象](guide.md#align-to-a-key-object)，也可以把多个对象作为整体对齐到父画框。

开发分支的[连线标签整理](guide.md#arrange-labels)支持预览与批量移动标签，保留连线路径和原有画板格式。

[具名分支](guide.md#named-branches)支持在画流程时给连线命名。生成原型后，标签会变成可点击的按钮。SDK 允许宿主在新建步骤和连线之前校验拟用的文字。

开发分支可以试用[连续选形](guide.md#choose-next-shape)和[批量复制](guide.md#repeat-copies)。画流程时，输入文字后能直接选下一个图形和方向。做排版时，可以沿用上一次拖动的距离，或指定份数和网格间距。

本开发分支已支持[原型按钮与连线双向定位](guide.md#trace-a-prototype-button)、并行选项关联持久化和旧原型按需补关联。三个仓库请使用配套版本。这些变更仍在等待合并。

## main 已支持

- [寻找图层空位](guide.md#find-space-for-a-layer)。在预览里检查图形重叠，让新增图层避开单屏手改内容。

- [复核设计图层](guide.md#review-design-layers)。逐屏对比新增和移动，检查重叠，保留本地副本或明确选择删除。

- [跟随屏幕布局](guide.md#follow-screen-layout)。跨页同步已有图层的相对坐标和尺寸，可按字段或整屏恢复，支持固定单屏布局。

- [关联屏幕样式](guide.md#link-screen-appearance)。从样板更新字体、颜色和圆角，保留单屏手改内容，支持单独重置或解除关联。

- [用自己的画框生成原型](guide.md#use-a-frame-design)。跨页选取设计，映射标题、按钮、序号和颜色，逐屏预览并追加新屏。

- [从便签更新已有原型](guide.md#update-from-notes)。预览差异、保留手改标题、追加新画框，一次撤销整批更新。

- 在画布上收集便签、连接图形、排列画框，使用共享样式、组件变体和原型演示。
- [按外观或指定属性选中多条连线](guide.md#select-matching-connectors)，精确调整带小数的线宽。

- [批量编辑连线](guide.md#edit-multiple-connectors)，查看混合属性、输入十六进制颜色，或把一条线的外观粘贴到多条线。每次操作可以一次撤销。

- [分别选择连线起止标记](guide.md#style-each-end-of-a-connector)。可以只交换标记，也可以反转连接关系。离线播放与 SVG 导出保留两端样式。

- 用 ⌘ / Ctrl Enter [连续输入](guide.md#keep-typing)，快速记下多张独立便签或创建一行相连的流程图形。

- 拖动连接点或用键盘[接出下一个图形](guide.md#connect-to-a-new-shape)。对象和连线一起提交，可以一次撤销，宿主规则可以拒绝整次创建。

- 在[印刷审稿模板](../examples/print-desk.foldot)里拖动贝塞尔连线，分开往返路径。在线协作与离线交接保留手动调整的曲线。
- 为连线选择线型、粗细、颜色和箭头。用右下角 Help 搜索快捷键，按 F2 查看可见按钮的按键提示。

- [在图形轮廓上指定落点](../examples/signal-flow.foldot)，支持拖动、按百分比微调、协作和离线交接。

- [从图形边缘拖出连线](../examples/review-loop.foldot)，单独固定或释放两端，移动和旋转图形时保留边的选择。

- [曲线和折线自动避障](../examples/dispatch.foldot)会跟随卡片移动。遇到堵塞可以改用手动途经点。

- [多点连线与沿线标签](../examples/route-map.foldot)支持拖动、按键微调、反向和撤销。路径在编辑、SVG 和离线演示中保持一致。

- 从所选便签生成可编辑画框和按钮，保留连线分支。可导出用于播放的单个 HTML，可选择命名流程或当前页所有可见画框。文件中仍可读取播放数据和原图。
- 可在[选区颜色](../examples/seed-swap.foldot)中预览和批量替换多种颜色，也能把重复的填充色保存为共享样式。
- 支持[多步操作与复合条件](../examples/side-a.foldot)、作者试填值和布尔值文案。
- 通过[原型变量](../examples/pulp.foldot)记住选择，修改文字、加减数字、切换布尔值，按条件跳转到两个画框。在线和离线播放时，每位访客单独操作。
- 在本机编辑，交换 .foldot 数据，或导出单个可编辑 HTML。接手人断网也能继续修改并另存副本。原型支持淡入、缩放、四向移动和同名图层之间的智能动画，可配置时长与缓动。可编辑文件包含源数据，包括评论和隐藏图层。请只打开可信来源的 HTML。
- 用 Docker 自托管多人协作。编辑者可以提供独立的在线查看链接。查看者看不到评论、隐藏图层和编辑历史，但能收到可见内容和原始图片，包括裁剪范围外的像素。
- 在 React 中嵌入编辑器，自定义有类型的组件、属性面板、命令、文件读取器和导出器。可参考[可运行的宿主示例](https://github.com/foldot/foldot-sdk/tree/main/examples)。

## 接下来的顺序

| 优先级 | 范围 | 验收方式 |
| --- | --- | --- |
| 第一阶段 | 白板、精细设计、原型和协作 | 从便签整理流程，制作可点击原型。交付单个离线文件时，能明确选择仅演示或带源数据。接手人无需账号即可修改可编辑文件并另存。 |
| 第二阶段 | 产品自用的 React SDK | 开发者无需修改核心就能扩展对象、属性、渲染、交互、关系、规则和导入导出。扩展支持撤销、多人协作、保存重开，并兼容旧文档和未知组件。 |
| 第三阶段 | AI Native 和外部平台 | 前两阶段的工作流稳定后再投入。 |

未来会用服装换料和物料清单复核、电路元件引脚连接等场景检验扩展性。现阶段暂不开发完整行业软件。

## 开源和商业边界

[前端](../LICENSE)、[协作后端](https://github.com/foldot/foldot-server/blob/main/LICENSE)和完整自托管画板所需的[基础 SDK](https://github.com/foldot/foldot-sdk/blob/main/LICENSE)长期保持 MIT 开源。现有 MIT 能力继续开放，完整自托管不需要购买任何组件。

未来新增的独立专业能力可以收费。商业支持、全功能云服务、企业定制和行业模块也在考虑范围内。具体定价和商业条款尚未确定。产品共用一条代码主线，行业模块可复用，客户专属规则与集成单独隔离。

## 兼容和维护

[Foldot 组织](https://github.com/foldot)下的三个开源仓库是 foldot、foldot-sdk 和 foldot-server。使用 `@foldot/react`、`Foldot` 组件、.foldot 文件和新的浏览器数据库。详见[升级说明](../README.zh-CN.md#数据与恢复)。画板、SDK 和数据库使用 `foldot.board/1` 统一描述对象、属性和关系。本体格式在基础 SDK 中维护，不另拆包。

编辑器和服务端应配套升级。新增数据可能无法由旧版读取。合入前验证旧画板、多人协作、撤销、导出以及真实浏览器布局。工作流上线时同步更新中英文路线文档。常规改动推送到 main，重要里程碑再打标签发版。
