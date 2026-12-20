# Pinraft

在无限画布上画出流程，连起画框，直接演示。导出一个 HTML 文件，对方断网也能继续编辑。

[英文文档](README.md) · [React SDK](https://github.com/pinraft/pinraft-sdk) · [协作服务](https://github.com/pinraft/pinraft-server)

![可编辑的徒步预订流程](docs/board.png)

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
4. 点 **Export → Editable HTML**，断网打开后继续修改。只打开可信来源的 HTML。如需纯数据交换，可选择 **Save .pinraft**，再从左上角菜单导入。

左上角菜单可以创建和重开本地画板。按住空格拖动平移，按 1 适配视口。N 添加便签，F 添加画框，B 添加按钮，L 连接对象。按 Shift 多选。粘贴多行短文本可以批量生成便签，粘贴表格数据可以创建表格。

## 多人协作

~~~sh
git clone https://github.com/pinraft/pinraft.git
cd pinraft
docker compose up -d --build --wait
~~~

首次构建需要联网，前端会使用已锁定的公开 SDK 和服务端提交。打开 [localhost:4100](http://127.0.0.1:4100)，点击 **Share → Open shared copy**。分享创建独立副本，原本地画板不变。**持有链接的人均可编辑**，请保存链接并只分享给可信协作者。默认只监听本机，数据库保存在 Docker 卷中。停止服务可运行 docker compose down。

当前为 Alpha 版本。画框支持一层嵌套，静态导出与编辑界面可能存在排版差异。单张图片最大 3.5 MB，协作快照连同历史最大 16 MiB。导出会包含当前整张画板和图片，不含房间密钥或撤销历史。请等待 Saved 后再关闭页面，重要内容请另存备份。共享部署前请阅读[服务端说明](https://github.com/pinraft/pinraft-server#deployment-boundary)，配置 HTTPS、身份验证和流量限制。

## 新版画板操作

- 默认手型模式。单击查看对象，拖动平移画布，双击编辑文字。按 V 切到选择，按 H 返回手型。右键单击打开菜单，按住右键拖动平移。
- N 打开 24 色便签面板。便签支持 S、M、L 三档尺寸，选择 Stack 可拖出新便签。F 打开画框预设面板。
- Ctrl/⌘ G 编组，Ctrl/⌘ Shift G 解组，Ctrl/⌘ Shift L 锁定。按住 Alt 拖动复制。拖动四角缩放，拖动顶端圆点旋转。
- 右下角切换线格、点阵或无网格，设置吸附、显示尺寸。M 切换小地图，Ctrl/⌘ 0 恢复 100%。
- 页面菜单可新建和重命名页面。JSON、HTML 包含所有页面，静态图片导出当前页。使用新增图形前请让协作者升级到相同版本。

## 设计与存储

选中对象后点击 Properties 可精确调整坐标、宽高、透明度、填充和字号。画框支持自动布局间距与内边距。通过 Create instance 创建关联实例，修改实例文字或外观可局部覆盖，也可以重置或解除关联。图层面板支持显示和隐藏。可编辑文件会保留隐藏图层。

新版可编辑文件、本地缓存和 SQLite 对象及关系记录使用同一份 pinraft.board/1 契约。旧版文件仍可导入。升级前请关闭旧标签页，协作成员请使用相同版本。
