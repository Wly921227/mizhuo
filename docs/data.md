# 数据来源与同步逻辑

## 成就数据

- 可以跳过成就下载直接构建，未下载时成就页显示提示。下载脚本需要网络，数据源格式改变时需更新脚本。数据来自 [genshin-db](https://github.com/theBowja/genshin-db)、[SEELIE](https://zzz.seelie.me/achievements)、[星铁 SEELIE](https://hsr.seelie.me/achievements)、[黎愔](https://github.com/Ticca-Liyin/zzz.liyin.space) 和 [Firefly](https://github.com/Natrium0521/Firefly)。

## 账号与角色

- 游戏一级菜单显示账号总览，二级菜单包含角色和成就。米游社确认登录后，弹窗自动关闭并加载所选游戏。切换到未加载的游戏时会自动请求战绩。可点击「刷新米游社」重试。仅处理唯一绑定。米游社战绩需要有效登录和相应的访问权限，服务端可能限制访问或只返回一部分角色。没有返回的统计显示为横线。账号与角色仅保存在当前会话，Tauri 版启动时如有登录会话会自动重新请求。
- 侧栏和设置使用[米哈游启动器游戏目录](https://hyp-api.mihoyo.com/hyp/hyp-connect/api/getGames?launcher_id=jGHBHlcOq1&language=zh-cn)的 `display.icon.url`。角色、武器和圣遗物直接使用战绩返回的官方 HTTPS 图片地址，加载失败时显示首字。离线页面仅提供成就记录，手动勾选不会同步到游戏。
- 点击总览或角色列表中的头像可查看属性、装备及主副词条。战绩请求使用桌面登录会话和当前账号的唯一游戏绑定，受米游社接口校验及可见性限制。详情仅在当前会话中使用，刷新或换号后重新获取。
  - 原神通过 `character/list` 获取角色 ID，再请求 `character/detail` 读取武器和圣遗物。
  - 星铁刷新时通过 `avatar/info` 读取角色、光锥、遗器和位面饰品。
  - 绝区零通过 `/event/game_record_zzz/api/zzz/avatar/basic` 获取名单，首次点击代理人时按 ID 请求 `avatar/info` 读取音擎和驱动盘。
- 当战绩服务未返回名单时，桌面端会在临时窗口中加载[原神养成计算器](https://act.mihoyo.com/ys/event/calculator/index.html)、[星铁养成工具](https://act.mihoyo.com/sr/event/cultivation-tool/index.html)或[绝区零养成指南](https://act.mihoyo.com/zzz/gt/character-builder-h/index.html)。仅使用与当前绑定 UID 和区服匹配的已拥有角色，星铁和绝区零在点击时加载实装。养成工具可能不提供完整词条、精炼或叠影数据，账号统计仍取自战绩接口。官方网页更新后可能需要调整 `shared/official.js`。

## 会话与本地存储

- 点击左下角账号区域登录、切换或退出米游社。这里显示米游社账号 ID，游戏 UID 在账号总览中显示。退出会清除米桌内的米游社登录状态，保留本机设置、成就和收藏。
- 点击账号旁的齿轮进入设置。点击整张游戏卡片可切换选择，至少保留一款。开机启动和自动签到分别勾选，保存后生效。开机启动会在登录系统后运行米桌，旧版 Swift 客户端需要 macOS 13 或更高版本才能设置登录项。
- 已登录时，米桌按北京时间每天在应用内提醒签到。手动签到入口保持在左下角。开启自动签到后，米桌运行时每天尝试为已选游戏签到，未确认成功时保留红点。关闭米桌后不在后台执行。
- Tauri 版在应用数据目录 local.mizhuo.tauri 下使用 mizhuo.sqlite3 保存设置和成就进度。退出后可单独复制到新机对应目录。Windows 默认位于 %APPDATA%，Mac 默认位于 ~/Library/Application Support。登录会话由系统 WebView 保存，换机后需要重新登录。
