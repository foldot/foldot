# <img src="src/foldot.svg" width="40" height="40" alt=""> Foldot Canvas

**Unfold your ideas.** The open-source canvas you can build on.

Foldot 是一款开源、可扩展的画布，让每个人都能把想法变成可交互、可交接的作品，也让开发者在同一张画布上构建专业工具。

[本地运行](#单机使用) · [产品路线与开源边界](docs/roadmap.zh-CN.md) · [下载 HTML](https://github.com/foldot/foldot/releases) · [英文文档](README.md) · [React SDK](https://github.com/foldot/foldot-sdk) · [协作服务](https://github.com/foldot/foldot-server) · MIT · Alpha

![可编辑的徒步预订流程](docs/board.png)

**[下载 Foldot alpha.80](https://github.com/foldot/foldot/releases/tag/v0.1.0-alpha.80)**，打开 `foldot-alpha.80.html` 即可离线使用。画板和选区使用 **.foldot**，整机备份使用 **.foldot-backup**。旧文件请保留原始后缀导入。升级前请关闭旧标签页并阅读下方迁移说明。此前克隆的前端仓库可以运行 `git remote set-url origin https://github.com/foldot/foldot.git` 更新地址。

## 筛选原型改动

在开发分支打开[开放日签到画板](examples/open-house.foldot)，选中 **Welcome** 后按 **Shift + F**。在审核面板中按 **Ctrl/⌘ + F**，[搜索 East reception](docs/guide.md#find-prototype-changes)，只更新东侧接待处的标题。接手人可以在可编辑 HTML 中继续处理其余七项。

## 分批更新原型

在开发分支中可以[只应用选中的原型改动](docs/guide.md#apply-selected-prototype-changes)。接手人打开可编辑 HTML，选中来源节点按 **Shift + F**，就能离线核对剩余变化。

## 预览分支跳转的变化

在本开发分支打开[访客签到示例](examples/visitor-desks.foldot)，选中 **Check in**，按 **Alt/Option + Shift + T** 交换两条分支的目的地。保存后可以[核对每个按钮原来和即将打开的屏幕](docs/guide.md#redirect-linked-choices)。按钮保留原来的颜色和位置，接手人也能在可编辑 HTML 里继续审核。

## 连续创建时沿用连线路径

在本开发分支打开[印前评审](examples/return-flow.foldot)，选中 **Brief**，按 **Ctrl/⌘ + Shift + Enter**，选择 **Elbow**，从线型样例中选择 **Dashed**，再选择 **Diamond**。输入文字后按 **Ctrl/⌘ + Enter**，即可[沿用虚线折线创建下一步](docs/guide.md#choose-a-connector-path-in-quick-create)。

## 边写边连回已有步骤

在本开发分支打开[印前评审](examples/return-flow.foldot)，选中 **Review**。按 **Ctrl/⌘ + Shift + Enter**，再按 **E**，搜索 **Brief**，将起点和终点都设为 **Bottom**，可预览曲线、直线和折线。点击 **Connect** 前，可拖动圆点或[输入起点和终点的百分比](docs/guide.md#adjust-the-connection-points)。确认后只增加一条返回线。[为返回线命名并离线演示整个流程](docs/guide.md#connect-to-an-existing-step)。

## 只替换勾选的文字

在本开发分支打开[印前校对示例](examples/print-copy.foldot)，按 **Ctrl/⌘ + F** 查找 `proof`。[勾选同一句里的第二处和连接线标签](docs/guide.md#replace-selected-matches)，一次替换。第一处仍为粗体，第二处保留斜体。一次撤销可恢复两处。

## 跨屏对比样式

在本开发分支选中关联屏幕里的标题，按 **Ctrl/⌘ + Alt/Option + L**，即可[对比多屏样式](docs/guide.md#compare-screen-styles)。按属性筛选，核对前后效果后再恢复勾选的字段。整批修改可以一次撤销。

## 单独恢复样式

在本开发分支打开[山径俱乐部](examples/ridge-layout.foldot)，选中第二屏标题 **Choose a date**。在属性面板点[字号 26 → 32](docs/guide.md#reset-a-single-style)，让字号重新跟随原稿，同时保留当前颜色、不透明度和排版。离线文件也能继续编辑。

## 选择相似对象

在本开发分支打开[周末旅行](examples/weekend-escapes.foldot)，选中 **Reserve**，按 **Ctrl/⌘ + Alt/Option + A**，再勾选填充和尺寸。取消勾选 **Add cruise**，就能一起修改两个页面设计中的主按钮。[试试按画框筛选和批量修改流程图配色](docs/guide.md#select-matching-objects)。

## 画框布局网格

在本开发分支打开[海岸漫步](examples/coast-grid.foldot)，选中两个画框，按 **Alt/Option + G**。设置四列并保留相同的边距、间隔，宽封面每列为 132 个画板单位，窄路线卡每列为 60。可以分别预览，一次应用。[试试行、方格和吸附](docs/guide.md#layout-grids)。

## 标尺与参考线

在本开发分支打开[回旋海报](examples/print-guides.foldot)。按 **Shift + R**，从左侧标尺拖出一条参考线，对齐第一张海报的深色竖条左缘。把 **Daylight** 标题拖到这条线上，就能让它也留出 40 个画板单位的左边距。[设置精确坐标、锁定参考线并离线交接](docs/guide.md#rulers-and-guides)。

## 导出 PDF

在本开发分支打开[海岸漫步](examples/coast-grid.foldot)，选择 **Export → Export PDF**。每个顶层画框按阅读顺序生成一页 PDF。隐藏图层、评论、参考线和布局网格不会进入文件，作品文字和外观会保留，适合交给评审人。

## 批量创建

在本开发分支按 **Alt/Option + Shift + Z**，选择 **Try a decision**。四行文字会生成自取和寄送两条路线。勾选 **Preview prototype next**，按 **Ctrl/⌘ + Enter**，即可预览四屏原型。两个选项最后都进入确认订单页。[试试自己的列表或表格](docs/guide.md#bulk-create)。

## 把便签变成判断节点

在本开发分支打开[画展开幕](examples/gallery-check.foldot)，选中黄色的 **Level?** 便签。按 **Alt/Option + Shift + S**，再按 **D**，原便签就变成菱形。两条分支和评论仍连在原来的对象上。在同一菜单里按 **N** 可以换回便签。[试试交接四屏原型](docs/guide.md#turn-a-sticky-note-into-a-decision)。

## 批量重命名图层

在本开发分支打开[海湾信号](examples/harbor-signals.foldot)。按 **Alt/Option + O**，搜索 `ellipse`，点 **Rename matches (6)**。输入 `信号 {nn}`，勾选 **Restart per frame**。预览会显示两屏之间新增了三对动画匹配。应用后播放原型，就能看到圆点从早晨到傍晚的变化。[试试离线交接](docs/guide.md#rename-layers)。

## 调整曲线尺寸

在[贝塞尔曲线示例](examples/curve-study.foldot)中选中蓝线，按 **Alt/Option + Q**，点亮链条后输入 `175%`。曲线会从 240 × 120 放大到 420 × 210，控制柄随之缩放，线宽保持不变。[试试离线编辑](docs/guide.md#resize-one-object)。

## 统一尺寸

多选图形后按 **Alt/Option + Q**，输入 `240` 并回车，即可把每个图形的宽度设为 240。需要保留各自的宽高比时，先点亮链条按钮。[在属性面板直接修改宽高](docs/guide.md#edit-selected-dimensions)。输入 `+16` 可以让每个图形各加宽 16，输入 `125%` 可以按各自原宽度放大四分之一。手机上可在 **Match size → Scale each** 中[预览缩放效果](docs/guide.md#resize-by-an-amount-or-percentage)。

在本开发分支打开[印刷排期](examples/match-size.foldot)，全选三个步骤，按 **Alt/Option + Shift + Q**，在 **Match to** 中选择 **Proof**。左右两张卡会匹配中间的尺寸，两个间距保持不变。[查看等宽、等高与等比缩放操作](docs/guide.md#match-size)。

## 对齐到基准对象

在本开发分支打开[设计交付示例](examples/align-key.foldot)，全选三个步骤。按 **Alt/Option + Shift + V** 后点击 **Review**，再按 **Alt/Option + V**。中间的菱形保持原位，左右两步会移到同一水平线上。[查看六种对齐操作](docs/guide.md#align-to-a-key-object)。

## 分开交叉线上的标签

在本开发分支打开[博物馆入馆路线](examples/museum-arrivals.foldot)。两条线的文字叠在交叉点。按 **Alt/Option + Shift + Y**，对比整理前后，再点 **Apply positions**。文字会沿线移动，曲线和箭头保持原位。[查看操作说明](docs/guide.md#arrange-labels)

## 画分支时直接给箭头命名

在本开发分支打开[印前评审示例](examples/named-branches.foldot)，选中 **Ready?**。按 **Ctrl/⌘ + Shift + Enter** 打开快速创建，按 **L**，输入「通过」并按 Enter。按 **R** 接一个矩形，输入「印刷」。再按 **Ctrl/⌘ + Alt/Option + Enter**，就能从同一个判断节点接出「退回」分支。[用两条线的标签生成原型按钮](docs/guide.md#named-branches)

![预览从判断节点接出的第二条分支](docs/named-branches.png)

## 一边打字，一边选下一个图形

在本开发分支画一个矩形，输入「接单」。按 **Ctrl/⌘ + Enter**，输入「打样」。再按 **Ctrl/⌘ + Shift + Enter** 打开选形菜单，按 **O** 接一个椭圆。光标已经在椭圆里，可以直接输入「送审」。用 **Shift + 方向键** 在菜单里转向，再按 **Ctrl/⌘ + Enter** 就能沿新方向继续。[查看操作步骤](docs/guide.md#choose-next-shape)

![两个矩形已连到新建的椭圆，光标正在等待输入](docs/choose-next.png)

## 按上一次的距离复制，或排成网格

在本开发分支打开[贴纸样例](examples/label-sheet.foldot)。选中贴纸，按 **Alt/Option + Shift + M**，切到 **Grid**，填 **5** 份副本和 **3** 列。算上原件，一共两行六张，每张都能单独改。如果只想排成一排，按住 Alt/Option 拖出第一份，再按 **Ctrl/⌘ + D** 就能沿用这次位移。[查看操作说明](docs/guide.md#repeat-copies)

## 在原型按钮和来源连线之间跳转

在本开发分支打开[印前审核示例](examples/choice-links.foldot)，点第 02 屏的 **Rush print** 按钮。按 **Alt/Option + Shift + K** 定位来源连线，再按一次返回。原生文件与可编辑 HTML 都会保留关联。已有画板可选择补关联，交给上一版使用时可导出兼容副本。[查看步骤](docs/guide.md#trace-a-prototype-button)

## 编辑已有分支

在本开发分支打开[带原型的印务台](examples/edit-choices.foldot)，选中 **Print run?**，按 **Alt/Option + Shift + T**。可以集中改名、排序、更换目标、增加或移除选项。保存后先核对待更新的按钮，再决定是否应用到已生成的原型。[图文操作](docs/guide.md#edit-choices)

## 分支与汇合

在本开发分支打开[印务台](examples/print-branches.foldot)，全选四张卡片，按 **Alt/Option + Shift + I**。选择 **Columns** 和 **Branch and rejoin**，给两条分支输入「本周」「今天」。勾选 **Preview prototype next** 再连接，就能试走两条路线。它们都会到达交付页。[图文步骤](docs/guide.md#branch-and-rejoin)

## 按顺序连接

在本开发分支粘贴多行文字，选中便签，按 **Alt/Option + Shift + I**。按行、列、蛇形或选中顺序预览，可指定起点、反转顺序和微调每一步。勾选 **Preview prototype next**，点 **Connect** 接着预览可点击原型。新连线可以一次撤销。[六张便签示例](examples/sequence.foldot) · [图文步骤](docs/guide.md#connect-in-order)

## 工作台底色

在本开发分支，深色界面也能配浅色工作台。按 **Alt/Option + Shift + W**，或打开右下角 **Zoom and navigation → Workspace color**。**Auto** 根据当前页文字和线条选择底色，也可以选跟随界面、浅色或深色。偏好只留在本机，文档指定的画纸颜色优先。[查看图示](docs/guide.md#workspace-color)

### 只读分享

本开发分支的只读页面优先显示画板指定的画纸色。未指定画纸时，每页单独判断底色。接收者可以用顶部的对比度控件调节自己的视图，不会改变作品或其他人的界面。[查看步骤](docs/guide.md#workspace-color-in-review)

## 界面主题

在 main 版左上角的 **Foldot** 菜单选择 **System**（跟随系统）、**Light**（浅色）或 **Dark**（深色）。同一浏览器的同站点标签页会同步选择。接手人打开离线 HTML 时，默认沿用自己设备的系统主题。画纸设置、对象、撤销历史和导出作品不受影响。[键盘与触摸操作](docs/guide.md#interface-themes) · [走查清单与待办](docs/interface-audit.md)

![深色工作台上的三个浅色原型画框](docs/interface-dark.png)

## 从流程图生成原型

在当前开发分支打开[两条发布路线](examples/launch-routes.foldot)。选中 **Publish**，按 **Alt/Option + Shift + P**，在 **Start at** 选择 **Draft** 或 **Press proof**，就能预览对应路线。自己画流程时，也可以在输入最后一步文字时直接按这个快捷键。[选择起点](docs/guide.md#choose-a-starting-step)

打开[春季刊流程](examples/editorial-flow.foldot)，选中黄色便签，按 **Alt/Option + Shift + P**。在预览里试走 **Review → Request changes → Resubmit** 和 **Review → Approve**。确认后点 **Create screens**，四个步骤会生成四个可以继续编辑的屏幕。[操作说明](docs/guide.md#prototype-from-flow)

![在生成原型前试走评审分支](docs/flow-prototype.png)

便签和八种流程图形可以混用。只跟随从起点出发的可见连线和直接链接。改动原图后，选中源步骤或生成的屏幕，按 **Shift F** 复核变化，再决定是否应用。使用图形来源关联前请同步升级 Canvas、SDK 和 Server，旧版本可能拒绝这类引用。

### 两个选择，同一个目标

打开[印刷方式示例](examples/press-options.foldot)，选中 **Submit the draft**，按 **Alt/Option + Shift + P**，点击 **Review**。普通印刷和加急印刷分别有一个按钮，都跳到同一张交付页面。双击加急连线改名，再选中菱形按 **Shift F**。核对提案里只有加急按钮变化，再应用。[操作说明](docs/guide.md#parallel-choices)

### 跨画框生成原型

打开[跨组交接示例](examples/studio-handoff.foldot)，选中 Editorial 内的 **Submit proof**，按 **Alt/Option + Shift + P**，沿箭头到达 Print room 里的两种结果。新屏幕位于源画框下方，原图自动布局保持不变。演示交接时选择 **Flow 1**。选择 **All visible frames** 也会导出源画框和工作备注。[查看操作](docs/guide.md#prototype-across-frames)

### 长流程与屏幕查找

打开[图书制作示例](examples/press-run.foldot)，选中 **Pitch**，按 **Alt/Option + Shift + P**，点击 **Go to screen**，输入 **13** 或 **Binding** 并按 Enter。确认后一次生成 16 屏。播放时按 **G** 可在当前流程内跳转。长流程按画板剩余对象容量检查。生成三位数步骤编号前，请同步升级三个仓库。[操作说明](docs/guide.md#navigate-a-long-prototype)

## 从便签到离线交接

在 main 新建画板，粘贴三行短句，每行一个步骤。选中 至少两张同页、未编组、未锁定的便签，点 **Properties → Create prototype**，再点 **Present**。有分支时，先连接便签，连线上的文字会成为按钮文案。没有连线时按从上到下、同一行从左到右的顺序生成。原便签保留，新画框和按钮可以单独编辑，一次撤销会移除全部生成内容。

![原便签与生成的可点击流程](docs/notes-flow.png)

| 导出选项 | 接手人会收到什么 |
| --- | --- |
| **Editable HTML** | 编辑器和完整画板，含所有页面、隐藏图层、评论与原图。接手人离线编辑后点 **Save a copy** 或按 Ctrl/⌘ S，确认新文件已下载再关闭。 |
| **Presentation HTML** | 仅演示，可选一条流程或当前页所有可见画框。下载前可预览并核对画框清单。评论、画框外便签、隐藏图层和其他页面不会打包。播放数据和原图仍可读取，包括裁掉的像素。 |
| **Save .foldot** | 供兼容编辑器打开的完整画板数据。 |

仅打开可信来源的 HTML。文件可以复制，无法远程撤回。需要随时关闭访问时，使用在线查看链接。

## 用自己的画框生成原型

在 main 版打开 **Templates → Prototype → [Ridge Club](examples/ridge-club.foldot)**，选中前三张便签，按 **Shift H**。手机上先点一张便签，打开 **Properties → Use frame design**，再勾选其余便签。

选择另一页的 **Design / Summit card**，将 **Step number** 设为 **Step**，将 **Note color** 设为 **Sky**。逐屏预览后点 **Create screens**，新图层可以继续编辑，按钮按便签连线跳转。原设计留在自己的页面。

![用另一页的画框预览第二屏](docs/frame-design.png)

选中一张来源便签，按 **Shift F**，展开 **Include more notes**，勾选 **View packing list**。给新屏选同样的画框、序号和颜色，确认更新后即可演示四步流程。已有屏幕保留各自的设计。

[操作与限制](docs/guide.md#use-a-frame-design) · [React SDK](https://github.com/foldot/foldot-sdk/blob/main/README.zh-CN.md#用自己的画框生成原型)

## 关联屏幕样式

在 main 版生成前勾选 **Link appearance**，或直接打开[已关联的四屏示例](examples/ridge-linked.foldot)。点画框上方的名称，选 **Properties → Go to design**，修改原始标题的字号。第二屏保留单独设置的字号，其他三屏随样板更新。

![第二屏有一处本地样式，可单独重置或解除关联](docs/linked-screen.png)

**Reset appearance** 恢复这一屏的样板样式。**Detach design** 保留当前外观，停止跟随样板。文字、便签配色、跳转和位置都保留。只勾选样式关联时，屏幕布局保持独立。未勾选时仍创建独立副本。

[操作说明](docs/guide.md#link-screen-appearance) · [React SDK](https://github.com/foldot/foldot-sdk/blob/main/README.zh-CN.md#关联屏幕样式)

## 跟随屏幕布局

在 main 版勾选 **Link appearance → Follow layout**，让已有图层跟随样板的位置和尺寸。打开[四屏布局示例](examples/ridge-layout.foldot)，选中第二屏的 **Choose a date**，在 **Properties** 里点 **X** 旁的重置图标。标题会回到样板的左边距，纵坐标和宽度保留本地值。

![单独恢复第二屏标题的位置](docs/layout-fields.png)

选中画框标题可以重置整屏布局，取消 **Follow layout** 会保留当前几何数据，继续同步字体和颜色。跨端协作请使用配套的 main 版本，旧版无法读取新增的可选布局字段。

[操作说明](docs/guide.md#follow-screen-layout) · [SDK 例子](https://github.com/foldot/foldot-sdk#follow-screen-layout)

## 复核设计图层

在 main 版打开[四屏复核示例](examples/ridge-review.foldot)，选中 **Screen 02**，按 **Alt/Option Shift L**，勾选 **Include all 4 screens**。新加的集合时间会和第二屏单独下移过的标题重叠，因此默认只在其他三屏加入。逐屏对比后，可以保留旧图稿或明确选择删除。一次撤销可回退整批变更。

![第二屏的新图层与本地标题冲突](docs/layer-review.png)

[离线处理冲突](docs/guide.md#review-design-layers) · [SDK 示例](https://github.com/foldot/foldot-sdk#review-design-layers)

## 寻找图层空位

在 main 版打开[四屏复核示例](examples/ridge-review.foldot)，选择 **Screen 02**，按 **Alt/Option Shift L**。集合时间和手改标题相交的部分会以橙色标出。点击 **Find space**，预览将集合时间放到标题上方的效果。可以只改这一屏，也可以勾选全部四屏再应用。

也可以打开 [Orbits 海报](examples/orbits.foldot)体验圆角和镂空区域检测。

![保留标题位置，在上方加入集合时间](docs/find-space.png)

[操作指南](docs/guide.md#find-space-for-a-layer) · [SDK 示例](https://github.com/foldot/foldot-sdk#find-space-for-a-layer)

## 从便签更新原型

在开发分支里打开 [Island pass](examples/island-pass.foldot)，选择 **Export → Review Island pass**。交付前可以核对便签和原型的差异，保留原来的三屏演示，或加入新步骤后导出四屏演示。[导出前检查](docs/guide.md#review-before-export)

在 main 版打开 **Templates → Prototype → [Island pass](examples/island-pass.foldot)**，选中黄色便签，按 **Shift F** 查看标题、颜色和按钮的变化。手工改过的登船牌标题会保留。展开 **Include more notes**，勾选 **View tide times** 并应用。打开 Present 即可点击四屏流程。一次撤销可还原整次更新。

![将第四张便签加入已有原型](docs/island-pass.png)

[操作指南](docs/guide.md#update-from-notes) · [SDK 示例](https://github.com/foldot/foldot-sdk#update-from-notes) · [存储说明](https://github.com/foldot/foldot-server#update-from-notes)

新生成的原型会保存来源关系。协作请使用配套的 main 版本，alpha.80 早于这些改动。旧画框继续独立编辑，不会根据标题猜测来源。

## 绘制贝塞尔连接线

打开 Templates → Decision flow，或按 L 依次点击两个对象。默认连线使用三次贝塞尔曲线，开放式箭头与线条等粗，沿曲线末端的切线收口。多条线连到同一张画框时会分开落点。选中连接线仍可切换直线和折线。

打开 **Templates → Diagram → [Print desk](examples/print-desk.foldot)**，选中 Approved 连线。拖动蓝点或在 **Bend** 输入数值调整曲线，双击文字即可改名。拖动或旋转图形时，箭头跟随轮廓。Submit 和 Revise 两条往返线会自动分开。

![印刷审稿模板中的往返连线与曲线控制点](docs/print-desk.png)

点 **Line style**，可为直线、曲线、折线独立设置线型、粗细、颜色和箭头。试试给直线加短虚线，再拖动中点变成曲线。一次撤销即可回到直线。在 main 版滚动面板时，顶部会保留[当前线型与箭头的预览](docs/guide.md#style-a-line)。

在 main 版，右下角 **Help** 打开[离线帮助中心](docs/guide.md#help-center)。输入 **bezier** 可以同时找到连线操作指南和快捷键。**F1** 直达快捷键面板，底部有项目 GitHub 链接。**F2** 会给可见控件标出字母，按提示即可操作。按 **Ctrl/⌘ K** 搜索并执行命令。选中连线后用 **1 / 2 / 3** 切换直线、曲线、折线，**Shift D** 切换线型，**Shift E** 切换箭头，**Shift R** 反向，**[ / ]** 调节弯曲度。

![连线样式面板](docs/line-style.png)

### 选择相似连线

在 main 版选中一条线，打开 **Line style → Select same**，按颜色、线宽、线型、两端标记、路径类型或完整外观匹配。按 **Shift J** 可以直接选中外观相同的线。在 Weight 里输入 **3.25** 并回车，即可一次修改整个选区。[操作指南](docs/guide.md#select-matching-connectors) · [SDK 示例](https://github.com/foldot/foldot-sdk#select-matching-connectors)

### 批量编辑连线

在 main 版按住 Shift 点选连线或标签，再次点选即可移出选区。触屏上先点一条线，开启工具栏里的 **Select multiple connectors**，然后依次点选其他线。按 **Shift K** 可选中本页全部可见且未锁定的图表连线。

![选中三条颜色和线型不同的线路](docs/connector-selection.png)

打开 **Line style** 查看不同属性、粘贴外观或输入十六进制颜色。每次批量修改只需一次撤销。[试用线路图](docs/guide.md#edit-multiple-connectors) · [React SDK](https://github.com/foldot/foldot-sdk#edit-multiple-connectors)

### 单独设置连线两端的样式

在 main 版打开 **Templates → Diagram → [Rail services](examples/rail-services.foldot)**。选中 Express 连线，打开 **Line style**。起点和终点各有七种选择，试试圆点配实心箭头。**Shift Y** 只交换标记，**Shift R** 会反转连接关系。

![四条线路展示不同的起止标记和线型](docs/rail-services.png)

按 **Shift I**、**Shift O** 分别切换起点和终点样式。[操作指南](docs/guide.md#style-each-end-of-a-connector) · [SDK 示例](https://github.com/foldot/foldot-sdk#style-each-end-of-a-connector)

协作时请一起升级画板、SDK 和服务端。alpha.80 尚未支持这两个属性。也可交付从 main 导出的可编辑 HTML。

### 连续画出三个步骤

在当前开发分支画一个矩形，按 Enter 输入「草稿」。按 **Ctrl/⌘ Enter** 接出第二个矩形，输入「评审」。光标还在文字里时，点右侧的加号，选椭圆，接着输入「发布」。两个箭头自动连接。新图形里的 **Add text** 只在编辑时提示输入，也可以保留空白。[查看图示](docs/guide.md#quick-create-on-four-sides)

### 分别调整行距和列距

在当前开发分支打开[印刷工作室](examples/grid-order.foldot)，点 **Sketch**，按 **Alt/Option + Shift + C** 全选六张卡。拖动横向数字调整同一行的卡片间距，拖动纵向数字调整行距。也可以按 **Alt/Option + Shift + G** 聚焦间距，用 **Tab** 切换方向，再按方向键微调。需要小数值或看到 **Mixed** 时，打开 **Properties → Grid gaps**。[查看步骤](docs/guide.md#adjust-grid-gaps)

### 网格换位

在当前开发分支打开[印刷工作室](examples/grid-order.foldot)，选中 **Sketch**，按 **Alt/Option + Shift + C**。把 **Bind** 的手柄拖到 **Ink** 上。两个对象交换位置，五条连线随之理顺，评论仍跟着 Bind。手机上点 **Reorder selection**，选 Bind，再点 **Swap down**。键盘按 **Alt/Option + Shift + O**，用方向键选对象，按住 Shift 再用方向键换位。[查看步骤](docs/guide.md#swap-cards-in-a-grid)

### 拖动换位

在当前开发分支打开[小刊物示例](examples/reorder.foldot)。点 **Draft**，按 **Alt/Option + Shift + C** 选中整条流程，把 **Print** 上方的手柄拖到 **Review** 后面。各处间距保持原值，评论跟随 Print，三条连线仍指向原来的对象。[触摸和键盘用法](docs/guide.md#reorder-a-selection)

### 在画布上直接调间距

在当前开发分支打开[三步示例](examples/spacing.foldot)。点 **Draft**，按 **Alt/Option + Shift + C**，再拖动第一个间隔下的 **72**。另一个间隔会一起变化。键盘可用 **Alt/Option + Shift + G** 聚焦，再按方向键微调。[调整竖排与精确间距](docs/guide.md#adjust-spacing-on-the-canvas)

### 整理流程

在当前开发分支中，打开[印制间](examples/press-layout.foldot)，选中 **Draft**，按 **Alt/Option + Shift + A**。预览四种方向，调整步骤和分支间距，检查重叠后一次整理六个步骤。[按步骤试用](docs/guide.md#arrange-a-flow)

### 按连线选择步骤

打开[路径示例](examples/parcel-paths.foldot)，选中 **Dispatch**，按 **Alt/Option + Shift + R**。可以预览整条流程、上游、下游、相邻步骤和最短路径。选步骤能一起移动，选连线能批量改样式。[操作指南](docs/guide.md#select-connected-steps)

![同时预览从下单到签收的两条最短路径](docs/connected-selection.png)

### 把一段流程接到另一条线上

打开[发货示例](examples/dispatch-review.foldot)，选中绿色连线，按 **Alt/Option + Shift + J**。确认普通邮寄和加急快递都回到查看物流，再点击 **Insert flow**。也可以选中下面三个步骤，一起拖到绿色连线上。一次撤销恢复原图。[操作指南](docs/guide.md#insert-a-connected-flow)

![在接入主线前检查两个寄送分支](docs/insert-flow.png)

### 拖动已有便签接入流程

打开[校样示例](examples/print-check.foldot)，按 **V**，将黄色的 **Proofread** 便签拖到连线上。看到两段高亮连线后松手，便签的评论、文字和样式都会保留。拖动中按住 **Shift** 可只移动便签。也可先选中连线，按 **Alt/Option + Shift + E** 选择已有对象。[操作说明](docs/guide.md#drag-a-note-into-a-flow)

![带着原来的评论把校对便签接入排版和印刷之间](docs/move-step.png)

### 沿连线插入步骤

打开[小窑手记](examples/kiln-route.foldot)，点击曲线中点偏右的位置，再点旁边的 **＋**。选择 **Chevron**，输入「素烧」并按回车。两段连线继承原线样式，一次撤销就能恢复原图。也可以在选中线段后按 **Alt/Option + Shift + Enter**。原来的 **Alt/Option + Shift + N** 从中点开始。[试试离线交接](docs/guide.md#insert-a-step-on-a-connector)

![沿曲线插入素烧，预览两段新连线](docs/insert-step.png)

### 在自动布局中插入步骤

在 main 版打开[发布网格示例](examples/studio-lane.foldot)，选中连线，点 **Insert step**，输入「团队评审」。预览会显示换行效果和画框所需的尺寸。勾选 **Expand frame** 再插入。一次撤销即可恢复原画框和连线。[操作说明](docs/guide.md#insert-into-auto-layout)

![在网格中插入评审前预览新行及画框尺寸](docs/layout-step.png)

### 核对多层画框尺寸

在 main 版打开[内容工作室示例](examples/release-stack.foldot)。选中连线，点 **Insert step**，输入「团队评审」。检查换行后受影响的三层画框，勾选确认后插入。一次撤销可恢复三层画框和原有连线。[操作说明](docs/guide.md#review-nested-frame-sizes)

![新增评审环节后，三个画框分别显示变更前后的尺寸](docs/nested-step.png)

试试[带发布日历的示例](examples/release-calendar.foldot)。新的一行会与日历重叠。选择 **Move frame up 172 px**，让画框向上扩展，日历留在原位。需要叠放时可以选 **Keep overlap**。[查看操作](docs/guide.md#keep-the-calendar-clear)

### 文字适应图形

打开[审稿台](examples/shape-labels.foldot)，选中中间的菱形，按 **Alt/Option + Shift + F** 切换排版。缩小或换形时文字会重排，空间充足时恢复到设置的字号。属性面板显示实际字号。旧画板默认沿用原排版。启用该选项前请同步升级画板、SDK 和服务端。[操作说明](docs/guide.md#fit-text-to-shape)

### 原地换形

打开[审稿流程](examples/review.foldot)，选中 **Review**，按 **Alt/Option + Shift + S**，悬停 **Diamond** 查看连线如何跟随轮廓。按 Enter 确认，按 Esc 取消。支持多选后批量换形和一次撤销。使用共享文字样式时，请同步升级画板、SDK 和协作后端。[操作说明](docs/guide.md#change-a-shape-in-place)

### 拖出下一步，先预览再确认

在当前开发分支打开[从草稿到发布](examples/quick-drop.foldot)，选中 Draft，把右侧连接点拖到空白处。用方向键预览形状，按 Enter 创建并输入文字，按 Esc 取消。手机上先点连接点，再点目标位置。预览只有自己可见，确认后新图形和连线可一起撤销。[试做可编辑的离线交接](docs/guide.md#preview-a-connected-shape)

### 四向快速创建

在本开发分支[打开三步流程](examples/quick-chain.foldot)，双击圆形，按 **Ctrl/⌘ + Shift + Enter**，再按 **Shift + ↓** 和 **D**，即可向下接一个菱形。

在 main 版选中图形，悬停边缘连接点，点加号并选择下一个形状，直接输入文字。再点原图形旁的加号可添加平行分支。点便签的加号会新增一张独立便签。也可按 **Alt/Option + Shift + 方向键** 指定方向。在选择器里悬停预览形状，按 **Shift + 方向键** 保留形状并切换方向，按 **Enter** 插入。[操作说明](docs/guide.md#quick-create-on-four-sides)

在当前开发分支里，输入文字时也可以直接点边缘连接点，保存文字并继续画。按 **Alt/Option + B** 打开形状库，试试搜索「圆形」「判断」或「折线」。用上下方向键浏览，按 Enter 选用工具。

![从原图形的同一侧预览另一条分支并选择形状](docs/quick-create.png)

### 连续输入

在 main 版输入文字时按 **⌘ Enter**，Windows 和 Linux 用 **Ctrl Enter**，光标直接进入右侧的新对象。记便签时不加连线，画流程图时自动连接同类图形。按 Enter 完成。[键盘操作](docs/guide.md#keep-typing)

### 拉出下一步

在 main 版选中便签，从连接点拖到空白处。选择便签、矩形、椭圆或菱形，直接输入内容。选择前按 Esc 取消。创建对象和连线只需一次撤销。

![从第二张便签拉出第三步](docs/quick-connect.png)

也可以选中便签，按 **Alt / Option + Shift + N**，回车确认同类图形。输入文字再按回车，即可继续下一步。[把流程做成原型](docs/guide.md#connect-to-a-new-shape) · [SDK 示例](https://github.com/foldot/foldot-sdk#connect-to-a-new-shape)

### 连接到轮廓上的任意位置

在 main 版打开 **Templates → Diagram → [Signal flow](examples/signal-flow.foldot)**。按 **L**，从 Synth 右边缘拖到 Mix bus 左侧。多条线可以分别接到不同高度。手机也可以依次点按两个边缘。

![从合成器接到混音台上的自定义输入位置](docs/signal-flow.png)

- 拖动已有线端修改落点。靠近中点会吸附，按住 **Alt / Option** 可暂时跳过吸附。
- 在 **Line style** 中把起点或终点设为 **Custom**，输入 X、Y 百分比。左上角为 0%、0%，右下角为 100%、100%。落点取轮廓上最近的位置。
- 自动落点和原有四边落点继续可用。请使用配套的 main 版本，alpha.80 尚未支持。可以将可编辑 HTML 交给尚未升级的用户。

### 从图形边缘拖出连线

在 main 版打开 **Templates → Diagram → [Review loop](examples/review-loop.foldot)**。选中 Brief 卡片，拖动下方连接点到 Revise 的左边缘。松手前会显示预览。手机上也可以先点连接点，再点目标。

![从 Brief 底部拖出连线，吸附到旋转后的 Revise 左侧](docs/review-loop.png)

- 拖动线端，可改绑到同一图形的另一条边，或换一个对象。移到目标中央会改用自动落点。
- 在 **Line style → Start side / End side** 中可以分别选上、右、下、左或 Auto。按 **Shift U** 让两端回到自动落点。反向时，两端的边也会对调。
- 固定边跟随对象移动、缩放和旋转。此功能需要三端配套的 main 版本。alpha.80 尚未支持，可从 main 导出可编辑 HTML 交给未升级的用户。

### 连线自动避障

在 main 版打开 **Templates → Diagram → [Dispatch](examples/dispatch.foldot)**。把 Warehouse 卡片往下拖，观察紫色快线自动从另一侧绕过 Dock A。选中连线，按 **Shift Q** 或点 **Auto** 查看切换前后的区别。

![紫色曲线与绿色虚线折线避开四张卡片](docs/dispatch.png)

编辑器里新建的曲线和折线默认开启避障，直线保持笔直。旧画板的线保持原样，选中后可以单独开启。临时开启 Auto 再关闭，会恢复之前的手动路线。直接调整弯曲度或添加途经点会切回手动。找不到合适通道时，选中连线会看到提示，可移动物体或增加途经点。

自动避障需要三端配套的 main 版本。alpha.80 尚未支持。交接给没有升级的用户时，建议从 main 导出可编辑 HTML。

### 让一条线经过多个位置

在 main 版打开 **Templates → Diagram → [Release routes](examples/route-map.foldot)**。选中紫色连线，拖动蓝点改变路线。拖动空心点插入新的途经点，双击实心点删除。拖动 Web edition 标签，把文字放在线上容易阅读的位置。

![带有多个途经点和可拖动标签的发布流程图](docs/route-map.png)

- 在 Shapes and lines 面板顶部选择曲线、直线或折线，再点起点和终点。L 默认绘制曲线。
- 选中连线，按 **Shift W** 新增途经点。用 **W** 切换点，方向键微调，按住 Shift 每次移动 10 个单位。**Shift X** 删除当前点。**Shift 0** 清除手动路线并让文字回到中央。
- 新版支持最多 32 个途经点，每条线有一个可移动标签。手动模式下可自行指定绕行位置。协作时请将三端一起升级至 main。alpha.80 只支持单一弯曲度。给旧版用户交接时，建议从 main 导出可编辑 HTML。

## 用多步操作和复合条件搭建原型

在 Templates → Prototype 中打开 [Side A 唱片店](examples/side-a.foldot)。以会员身份进入，点 Add a record，同时更新张数和金额。点 Check shipping 查看运费。换访客重试，可以对照两条路径。示例不会下单或收费。

选中按钮，展开 Properties → Prototype variables。用 Add action 添加步骤，箭头调整顺序。用 Add condition 追加判断，选择全部满足或任一满足。每次点击最多按顺序写入 16 个值，然后执行一组最多 16 个判断。可为布尔值设置“会员”和“访客”等显示文案。

在 Present → Test variables 可以临时试填数值。重置值会保留当前画面，重新开始则返回首屏。试填值不会保存或同步。在线评审和仅演示 HTML 不提供试填面板。

![唱片店原型](docs/side-a.png)

## 让原型记住选择

在 main 打开 **Templates → Pulp juice bar** 或导入[果汁店示例](examples/pulp.foldot)。点 Present，选 Berry，增加一瓶，切换冷饮，再点 Find my counter。B 取餐台显示两瓶冷饮。重新开始后选 Citrus，同一张定制页会把你带到 A 取餐台。

![两种口味共用定制页，实线和虚线分别通向不同取餐台](docs/pulp.png)

选中按钮，打开 **Properties → Prototype → Prototype variables**。用 New variable 创建文本、数字或布尔变量。Set on click 可以赋值、加减或切换真假。Show value 可直接显示变量，标签里写 `数量 · {{value}}` 可以保留前缀。

先设 Navigate to 和目标画框，再在 Branch on 中选择要判断的变量。条件成立时走实线，否则走 Otherwise 指向的虚线。一次点击可以先按顺序写入多个值再判断。选中按钮，拖动实线或虚线末端可分别改目标，拖到子图层会选取其所在的顶层画框。按 Shift+1 可以查看完整路径。两个目标都可见时，SVG 和 PNG 导出会同时显示两条线。删除任一目标或被判断的变量会移除整条条件跳转，可以撤销。

返回保留选择，重新开始或切换流程恢复初值。每位访客独立操作。仅演示 HTML 包含两条可达路径和播放所需的初值、赋值、比较内容，请避免放入敏感信息。接手人需要修改规则时，请交付带全部源数据的 Editable HTML。

## 一次调整整组选区的颜色

在 main 打开 **Templates → Design → Seed swap** 或导入[海报源文件](examples/seed-swap.foldot)。点击左侧画框的空白边缘，打开 **Properties → Selection colors**。把 `#EB5732` 换成 `#B11F5B`，十片花瓣会一起变色。右侧海报保持原样。

![左侧预览三种新配色，右侧保留原稿](docs/selection-colors.png)

点图层数可以选中同色图层。点加号能把同色且尚未绑定样式的主填充或独立文字颜色保存成共享样式。输入三位或六位十六进制颜色，点眼睛比较原色，点箭头恢复单色，点 Cancel 放弃预览。可同时互换两种颜色，点 Apply colors 一次提交，撤销一次全部恢复。手机竖屏上，调色面板显示在作品下方。

预览只在本机展示。局部替换会解除受影响的颜色样式关联，色板保持原样。组件实例仅覆盖修改的属性。已被实例引用的原件、锁定或隐藏的图层、折叠的子主题、图片、表格、评论、连接线和扩展组件会跳过。详见[选区颜色 SDK](https://github.com/foldot/foldot-sdk#selection-colors)。

## 导入和编辑表格

在 main 把[开放日课程表](examples/field-day.csv)拖到画布，或点 **Foldot → Insert CSV or TSV**。首行作为列名。双击数据格直接修改，双击表头或点 Focus table 可筛选、排序和改列名。Download CSV 会按存储顺序导出全部行。一次撤销可以移除刚导入的表格。

![从 CSV 导入后可以直接在画布编辑的课程表](docs/field-day.png)

使用 UTF-8 的 .csv 或 .tsv 文件，每次一份，大小不超过 2 MiB。首行之后可有 1 至 1,000 行数据，最多 100 列。列名单行不超过 100 个字符，每格不超过 10,000 个字符。带逗号、制表符或换行的字段请用双引号包裹。导出时看起来像公式的内容会加单引号前缀。自定义格式可参考 [React 读取器示例](https://github.com/foldot/foldot-sdk#custom-file-importers)。

## 让对象在画框间移动

打开 **Templates → Design → Solstice**，点 **Present → View midnight edition**。行星会移向右上方并缩小，望远镜会转向，星光和山体切换为夜间配色。图中的每个元素都可以继续编辑。

![天文台从日间到夜间的三个过渡时刻](docs/solstice-motion.png)

在自己的画框里选中还没有动作的按钮，点 **Properties → Prototype → Create linked screen**。Foldot 会复制可见内容，给未命名的可编辑图层补上名称，建立双向跳转。调整新画框里的对象再播放。一次撤销可还原复制和命名。

已经有两个画框时，在两边给同类型图层取相同的名称，再给跳转按钮选择 **Transition → Smart animate**。展开匹配列表可直接定位到目标图层。重名、缺少配对、不同文字内容和渐变会用淡入淡出。仅演示文件使用匿名编号匹配。新格式需要配套的 main 编辑器和服务端。

## 在同一页交付不同流程

从 **Templates → Prototype → Night ferry** 打开[夜航渡轮](examples/night-ferry.foldot)。点 **Present** 可以在乘客和船员流程间切换。选 Passenger，点 Show boarding pass，再点 Find the gate。登船口是弹层，按方向键翻页会跳过它。

![乘客和船员两条独立流程](docs/ferry.png)

- **设置过渡**　选中 Show boarding pass，在 **Properties → Prototype → Transition** 选择淡入、缩放或四个方向的移动，可设 50 至 2,000 毫秒的时长和三种缓动。选 Instant 恢复即时切换。键盘导航和减少动态效果模式直接到达目标。导出文件和在线评审都保留设置。[查看界面](docs/motion-settings.png)
- **设置起点**　选中一个顶层画框，在 **Properties → Prototype → Flow starting point** 输入名称。新建便签原型时，首屏会自动成为命名起点。名称随画板保存，可以撤销。
- **导出一条流程**　在 **Export → Include** 选择 Passenger。展开清单可见五个画框中的三个。点旁边的播放按钮预览，再点 **Presentation HTML**。原型链接会带入目标画框和弹层，普通连线不会。所有包含的画框仍保留原始图片。
- **在线评审**　选择 **Share → Get view link → Open view at**，可以让对方直接从指定流程开始。查看者退出演示后仍能看到各页的可见内容。只想交付一个流程时，请发送该流程的演示 HTML。

## 直接试用

从 [GitHub Releases](https://github.com/foldot/foldot/releases) 下载预发布版本的 HTML 附件，浏览器打开即可使用。断网也能编辑，按 Ctrl/⌘ S 另存文件。想让浏览器自动保存，请按下面的单机方式启动。

点左上角 **Foldot → New board** 创建空白画板，或打开 **Templates**，在 main 源码版中搜索 23 个内置模板。点击右上角的眼睛图标可以先预览并播放原型。选 Insert on this page 可把模板插入当前页，保留原有内容，一次撤销即可移除。

打开[Jetty 版画店示例](examples/print-shop.foldot)，点击 **Present → Choose a size → About the paper**，可以体验底部弹层、嵌套详情和尺寸切换。画面由可编辑图形组成，不产生真实订单。选中画框里的按钮，在 **Properties → Prototype** 中设置点击动作。[查看 SDK 生成代码](https://github.com/foldot/foldot-sdk/blob/main/examples/print-shop.mjs)。

![版画店的尺寸选择和纸张详情](docs/print-shop.png)

打开[徒步路线示例](examples/weekend-guide.foldot)，点击 Present 和 See all stops，试试固定导航、页内跳转和三个地点的弹层。选中顶层画框，在 Properties → Prototype 中设置滚动方向和演示窗口大小。编辑时保留完整页面，演示时显示选定的区域。

![徒步路线长页面原型](docs/weekend-guide.png)

下载[潮汐放映室示例](examples/tide.foldot)的原始文件，从 Foldot 菜单打开后点 Present。依次点击「查看场次」「确认预约」「返回首页」。日落、票根和装饰条码都可以拆开编辑。此原型不产生真实预约。

![模板库中的种子交换海报、果汁店和夜航渡轮](docs/templates.png)

## 组件变体

打开 **Templates → Design → Little Kiln**，选中右侧的 **10:00** 按钮，在 Properties 把 Glaze 改为 Cobalt、State 改为 Chosen，可以看到按钮继承蓝色选中态，时间文字保持不变。也可以选中同类型的多个原件，用 **Combine as variants** 创建自己的组件集。完整组件集插入另一张画板后独立编辑。与团队协作前请同步升级编辑器和服务端。

![陶艺课预约示例](docs/ceramics.png)

## 自动布局

选中几个同层对象，按 **Shift+A** 创建自动布局画框。在 Properties 里分别设置宽高。Hug contents 会随子项变化调整画框，Fill container 会分配剩余空间，Fixed 会固定当前尺寸。点 Separate padding 可单独设置四条边的内边距。进协作房间前请确保编辑器和服务端都支持这些设置。

在 Properties → Text styles 里保存文字样式，可将它应用到多页标题。修改字号、字体、粗体、行高和字距会更新所有关联对象。需要单独修改时，先点击 Detach text style。文字内容、颜色、对齐和局部强调各自保留。

## 单机使用

安装 Node.js 22.18+ 或 24，在本仓库运行以下命令。

~~~sh
npm ci
npm run dev
~~~

打开 [localhost:4100](http://127.0.0.1:4100)。无需登录，浏览器通过 IndexedDB 保存画板。也可以直接打开构建生成的 dist/index.html，文件模式下用 Ctrl/⌘ S 另存一份。

1. 点 **Present**，体验徒步预订流程。
2. 退出演示，双击改文字。选中按钮换色，三个按钮会一起更新。
3. 点 **Link to object**，再选一个目标画框，重新演示跳转效果。
4. 点 **Export → Editable HTML**，断网打开后继续修改。只打开可信来源的 HTML。如需纯数据交换，可选择 **Save .foldot**，再从左上角菜单导入。

## 多人协作

~~~sh
git clone https://github.com/foldot/foldot.git
cd foldot
docker compose up -d --build --wait
~~~

首次构建需要联网，前端会使用已锁定的公开 SDK 和服务端提交。打开 [localhost:4100](http://127.0.0.1:4100)，点击 **Share → Open shared copy**。分享创建独立副本，原本地画板不变。**持有链接的人均可编辑**，请保存链接并只分享给可信协作者。默认只监听本机，数据库保存在 Docker 卷中。停止服务可运行 docker compose down。

## 只读评审

选择 Share → Get view link，复制 **View link** 分享实时预览。请妥善保管编辑链接，持有它的人都能管理这个房间的查看链接。点 Revoke view link 可阻止后续访问。查看者会收到全部页面、可见对象及原始图片，包括裁剪区域外的像素。评论、隐藏图层、扩展组件属性和编辑历史不发送给查看者。撤销无法删除已经保存的副本。如需隐藏原图其他区域，请分享扁平化的 PNG 或 PDF。

在共享编辑房间中右键对象，选择 Link to selection，接收方打开后会定位到目标页面并选中该对象。该链接授予整张画板的编辑权限。仅供查看请使用 View link。

只读链接也可以点 Present 演示原型。Show hotspots 标出可点击区域，Tab 和 Enter 打开链接，Backspace 返回上一访问位置，方向键按画框顺序切换，Home 和 End 跳到首尾，Esc 退出。

当前为 Alpha 版本。画框支持多层嵌套，静态导出与编辑界面可能存在排版差异。单张图片最大 3.5 MB，协作快照连同历史最大 16 MiB。导出可编辑 HTML 会包含整张画板和图片，不含房间密钥或撤销历史。请等待 Saved 后再关闭页面，重要内容请另存备份。共享部署前请阅读[服务端说明](https://github.com/foldot/foldot-server#deployment-boundary)，配置 HTTPS、身份验证和流量限制。

## 画布操作

左上角菜单可以创建和重开本地画板。按住空格拖动平移，按 1 适配视口。N 添加便签，F 添加画框，B 添加按钮，L 连接对象。按 Shift 多选。粘贴多行短文本可以批量生成便签，粘贴表格数据可以创建表格。

- 默认手型模式。单击查看对象，拖动平移画布，双击编辑文字。按 V 切到选择，按 H 返回手型。右键单击打开菜单，按住右键拖动平移。
- N 打开 24 色便签面板。便签支持 S、M、L 三档尺寸，选择 Stack 可拖出新便签。F 打开画框预设面板。
- Ctrl/⌘ G 编组，Ctrl/⌘ Shift G 解组，Ctrl/⌘ Shift L 锁定。按住 Alt 拖动复制。拖动四角缩放，拖动顶端圆点旋转。
- 右下角切换线格、点阵或无网格，设置吸附、显示尺寸。M 切换小地图，Ctrl/⌘ 0 恢复 100%。
- 页面菜单可新建和重命名页面。JSON 和可编辑 HTML 包含所有页面，静态图片导出当前页。使用新增图形前请让协作者升级到相同版本。

页面菜单支持重命名、复制、排序和删除。手机上从 More tools → Manage pages 进入。自由布局中多选同层的未锁定普通对象，拖动角点等比缩放，拖动顶部圆点旋转。单选普通图形后，拖动边缘控制点可仅修改宽度或高度。

图层面板支持按名称、类型、内容或表格单元格查找。可折叠画框、锁定、隐藏、调整同级顺序。图层名称与画布文字分开保存。选中自由布局中的同级对象，打开 Properties 可按旋转后的可见边界对齐或等距分布。

按 Ctrl/⌘ F 搜索可见文字和表格单元格。可选择全部页面或区分大小写，点击结果直接定位。批量替换跳过锁定对象和联动组件，整个操作只需一次撤销。

## 编辑与评审

- **快捷操作**　按 Ctrl/⌘ K 搜索工具和命令。双击文字，选中片段后使用加粗、斜体、下划线或删除线。结束编辑后画布显示格式。
- **流程图**　按 L 依次点击起点和终点。重复选择同一起点可以创建多个分支。选中线条后可改为直线、折线或曲线，拖动端点、反向或填写标签。按钮可用原型变量决定跳转目标。
- **精确排版**　多选同一自由布局里的对象，在 Properties 输入水平或垂直间距。也可以指定列数和间距后点 Apply grid，整个操作可一次撤销。
- **测距**　Shift + 1 显示全页，Shift + 2 聚焦选区。在 Zoom and navigation 中可输入 1%～3000% 的缩放比例，支持小数。选中对象后按住 Alt 或 Option，将指针移到另一个对象上，查看水平、垂直间距或画框内边距。数值按画板单位显示，旋转对象按外接矩形计算。启用 Snap to objects 后，拖到两个同级对象正中间会等距吸附。
- **表格**　双击单元格，Tab 横移，Enter 下移，Shift+Enter 换行。选中表格后打开 Focus table，可按列查找、筛选、排序、折行和编辑。排序不影响原表，CSV 导出全部行。聚焦表格时，Tab 和 Shift+Tab 跨列移动，Enter 按当前显示顺序下移。可按筛选结果批量粘贴，超出范围会整批拒绝。遇到同一单元格冲突，请先复制提示框中的草稿。旧版表格可能仍按整表同步。
- **版本对比**　打开 Version history → Preview，切换保存版和打开预览时的当前快照。统计包含页面、样式、隐藏对象和评论，关系变化计入来源对象。预览不修改画板，Open copy 始终从保存版建立独立副本。
- **协作**　同页显示临时访客光标。按 C 落点评论，Enter 发布，Comments 可查看和重开已解决的讨论。评论匿名，持有可编辑文件或链接的人都能查看、更正和删除。删除主帖会同时删除回复，可撤销。确认期间若有人更新讨论，需要重新确认。多人编辑同一处文字遇到冲突时，请先复制恢复框中的本地草稿。
- **版本**　Foldot → Version history 保存命名版本，Open copy 打开独立副本。默认保存在本机，清除站点数据会删除本机版本。在共享房间选择 Shared room 可把服务端已提交的状态保存给全部编辑者，包含评论和隐藏图层。打开副本不覆盖共享房间。首次升级时先关闭旧标签页。
- **跨画板复用**　选中对象后点 Export → Selection .foldot。再用 Foldot → Insert .foldot 或拖入文件，多页时选择来源页，一次撤销可移除导入内容。导入保留内部联系和显示颜色，去掉评论、隐藏层、外部引用和共享色板绑定。可编辑文件仍含原图和自定义组件数据。
- **导出**　SVG 和 PNG 可导出选区，默认透明，勾选 Include canvas color 可保留画布底色。PNG 支持 1～4 倍，默认 2 倍，长边最多 4096 像素。PDF 每个可见画框一页，无画框时输出当前页全图，文字已栅格化。图片裁剪保留原图，SVG 和可编辑文件仍包含裁掉的像素。发送前注意检查隐藏内容。

## 设计与布局

选中对象后点击 Properties 可精确调整坐标、宽高、透明度、填充和字号。画框支持自动布局间距与内边距。通过 Create instance 创建关联实例，修改实例文字或外观可局部覆盖，也可以重置或解除关联。图层面板支持显示和隐藏。可编辑文件会保留隐藏图层。

选中画框后打开 Properties，可设置横向、纵向、网格布局，控制间距、内边距、主轴分布和交叉轴对齐。Fit content 按内容调整一次尺寸。拖动画框内对象可调整排列顺序，隐藏对象不占位置。

选中同级对象或画框后，右键选择 Create frame 创建外框。Remove frame only 保留里面的内容，支持撤销。最外层画框决定演示和 PDF 分页，隐藏或锁定外框会影响全部子对象。

选择普通对象后，打开 Properties → Add to library。在另一页通过 Formats → Components 插入实例。在属性面板中可定位主组件、重置覆盖或分离实例。有同类型的可用主组件时，Swap component 可以更换来源，保留实例位置和本地覆盖。修改实例颜色不会更改主组件的共享颜色。也可多选同一自由布局下的原始对象，点击 Save as component group 保存为一组。在另一页插入时会复制位置关系和组内连线，文字和外观跟随各自主组件。组内的移动、增删和连线变化不会自动同步到已插入的组。

属性面板支持纯色、线性渐变和径向渐变。可以设置角度和交换颜色。通过对象菜单或快捷命令复制、粘贴样式，保留目标文字、大小和位置。

## 图形、图片和路径

图形菜单增加了三角形、多边形、星形、箭头块和对话框。按住 Shift 开始拖动可等比绘制或将直线限制在 45° 的倍数。属性面板可调整描边颜色、粗细、虚实、多边形边数和星形内半径。

在自由布局中多选无文字、无链接的图形，选择 Combine shapes 执行合并、减去前景、相交或排除重叠。结果会合成一个对象，曲线近似为多边形。空结果不改动原图形，一次撤销恢复原始对象。

画笔面板可以选择普通画笔、压感笔、荧光笔和矢量钢笔。单击可以落点。压感笔优先使用触控笔压力，鼠标使用固定压力，最终笔迹是可编辑的闭合矢量轮廓。

按 J 使用矢量钢笔。单击添加角点，拖动生成贝塞尔控制柄。点击首点闭合，Enter 结束开放路径，Esc 取消。双击已有路径进入编辑，拖动中点插入新节点，Ctrl/⌘ 点击切换平滑，Alt 点击删除。属性面板可设置闭合路径的填色。P 仍为自由画笔。

双击图片可选择原图、方形、横屏、竖屏或自定义裁剪比例，拖动画面调整构图。自由布局下切换比例会保持画框中心和面积，Reset 可恢复原图比例和视野。

可从 Image 选择简单 SVG，也可以拖入文件或粘贴 SVG 源码。基础形状和路径会转换为可编辑对象。建议使用纯色图形，文件小于 1 MB、对象少于 2,000 个。复杂效果、文字、CSS 样式和带填充的复合路径暂不支持。完整往返请使用 .foldot 文件。

跨页复制保留选区内部链接。单独复制子对象会解除对原画框的依赖。可一次导入多张图片，自动排布，整批撤销。每批最多 50 个文件、合计不超过 12 MB，共享房间导入前会检查预计快照大小。

## 导图与团队讨论

从 Formats → Mind map 创建思维导图。Enter 完成文字输入后，Tab 新增子主题，在分支上按 Enter 添加同级主题。拖动、复制和删除会作用于整支。工具栏可自动整理、折叠和展开。

在共享编辑房间里，打开 Follow a view，可填写 Display name 并点 Apply，给光标和共享视野设置临时昵称。留空恢复访客名。昵称未经身份验证，不写入画板。点 Share my view 主动共享视野。取消 Share my cursor 可停止发送光标位置，取消 Show others’ cursors 只隐藏本机看到的其他光标。两个开关都不改变视野共享状态。其他编辑者可以选择 Follow Guest 跟随页面和视野变化。手动平移或缩放会退出跟随。Stop sharing view 停止共享。该功能不向只读链接广播。

从 More tools → Timer 开始最长两小时的倒计时。共享房间内的编辑者都可以暂停、延长、恢复和结束计时。所有参与者断开后计时器清除。计时状态不写入文档或导出文件。

在共享房间的当前页准备 2 到 200 张便签，然后从 More tools → Voting 发起点投。每张便签每个会话最多一票，再次点击可撤票。结束后显示总数，可以插入结果表格。任何编辑者均可结束投票，所有参与者离开后未保存的结果会清除。只适用于非正式讨论，不核验身份。

## 数据与恢复

当前完整画板和选区使用 `.foldot`，整库备份使用 `.foldot-backup`，React 包为 `@foldot/react`。升级前先备份并关闭旧标签页。已有 Compose 实例请保留原来的项目名和数据卷。升级服务端与客户端后再一起进入协作房间。

保留旧版 v1 文件及备份的原扩展名。打开时可在系统文件选择器切换到所有文件，再通过 Save .foldot 另存。新工作区为空时，支持列出 IndexedDB 数据库的浏览器会复制同源、结构匹配的 v3 或 v4 画板库，旧库保持原样。换设备、域名或端口时请用备份恢复。

新版可编辑文件、本地缓存和 SQLite 对象及关系记录使用同一份 foldot.board/1 契约。旧版文件仍可导入。升级前请关闭旧标签页，协作成员请使用相同版本。

在 My boards 点击 Preview，可以预览和播放已保存的画板，选择 Duplicate 建立独立副本，或 Insert into current board 插入当前画板。插入共享房间前会提示确认，取消不会同步任何内容。

从 Foldot → My boards 浏览本地画板，可搜索、收藏、归档和恢复。Back up all 打包本机画板、已归档画板和本地命名版本，不包含协作房间缓存、房间链接和撤销历史。Restore backup 以独立副本恢复，不覆盖已有文件。备份上限 128 MiB，更大的集合请按画板分别导出。备份中可能含隐藏内容和评论，请妥善保管。

同一浏览器、同一网址下的多个本地标签页会同步已提交的修改，旧标签页写入前也会合并最新快照。保存失败时可重试或下载副本。共享房间断线时会单独提示本机保存状态，看到 Live 才表示同步完成。

多人编辑时，如果一人删除了页面，另一人离线新增的内容会显示在 Recovered page。被同时删除的目标所对应的连线和回复不会阻止保存。撤销删除可以恢复关联。导出的 HTML 和 JSON 只保留当前内容。

## 本地回归

在配套的 Compose 服务启动后，运行 `npx playwright install --with-deps chromium firefox webkit`，再运行 `SYNC=1 COMPAT=1 npm test`，即可执行与 CI 一致的画板、协作和跨浏览器测试。只检查导入、持久化和离线播放时，可运行 `COMPAT=1 node --test test/compat.test.mjs`。

持续集成分成两组，每组使用独立的画板和协作服务。WebKit 组匹配名称以 `webkit ` 开头的用例，另一组执行其余用例。两组都通过后，必需检查 `test` 才会通过。复现单组时保留末尾空格，分别运行 `SYNC=1 COMPAT=1 node --test --test-concurrency=1 --test-name-pattern='^webkit ' test/*.test.mjs` 或 `SYNC=1 COMPAT=1 node --test --test-concurrency=1 --test-skip-pattern='^webkit ' test/*.test.mjs`。

## 开发者示例

[下载离线 React 示例](https://github.com/foldot/foldot-sdk/releases/tag/v0.1.0-alpha.80)，或直接查看[任务卡片与外部侧栏实现](https://github.com/foldot/foldot-sdk/blob/main/examples/workspace.tsx)。

按 Shift+F10 打开选区或画布菜单，方向键、Home 和 End 移动焦点，Enter 执行，Esc 退出。快捷键提示随系统变化。

在自由布局画框中选中子对象，在 Properties → Constraints 设置固定边距、居中、双边拉伸或按比例缩放。父画框调整和子对象的对应变化可以一次撤销。

在 Properties → Color styles 为颜色命名，点 Save color。其他页面的对象可选择这个颜色样式，修改时联动更新。Detach color 解除单个对象关联，Remove style from board 移除整张画板上的样式定义，保留当前显示颜色。

### 图层选择与专注模式

在重叠对象上右击，选择 Select layer，可搜索被遮挡的图层。按住 Ctrl（Mac 上为 ⌘）单击，可单独选中组内对象。按 Ctrl/⌘ 加反斜杠可隐藏工具栏，再按一次或点击右上角按钮恢复。专注模式不会改变画板内容和协作者的界面。

按 Alt/Option+O 可从画布打开图层面板。输入图层名称或内容后按 Enter 定位。上下键浏览，左右键展开或折叠画框，Home 和 End 跳转到首尾。按 Esc 回到画布。

在 **Foldot → Compact toolbars** 切换标准和紧凑工具栏。同一浏览器中的同站点标签页会同步设置，协作者和导出文件不受影响。打开本地 HTML 时默认使用标准布局。

两人对同一个实例分别修改 State 和 Glaze，重连后会组合两项修改。若没有唯一匹配的原件，属性面板会显示提示。选择有效组合后再导出文件。协作编辑变体时请将前端、SDK 和服务端一起升级到 alpha.79 或更高版本。


### 画框颜色模式

main 源码版已加入 [Solstice 天文台示例](examples/observatory.foldot)。在 Templates → Design 中打开它，选择 Midnight 画框，在 Properties 里改 Heading 色值，左侧日间画框保持原色。嵌套画框默认继承上层模式。同一画板可以保存多套配色。协作时请一起升级到 alpha.80 或配套的 main 版本。

组件实例使用所在画框的配色。原件位于深色模式画框时，画框外的实例仍用基础色。删除共享颜色或复制到另一张画板，实例保留当前外观，其他字段继续跟随原件。在同一张画板上想保留色板关联时请使用 Duplicate。
