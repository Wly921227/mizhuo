# 米桌

Tauri 2 桌面客户端支持 Windows 和 macOS，提供三款游戏的账号总览、角色、成就、米游社登录与签到。保留 Swift 版和离线网页。Windows 读屏录入尚未实现。

## 换电脑继续开发

先安装 Git、Node.js 22、Python 3、curl 和 Rust stable。Windows 还需要 Visual Studio Build Tools 的 C++ 桌面开发组件、Windows SDK 和 WebView2。Mac 需要 Xcode 命令行工具。参见 [Tauri 环境准备](https://v2.tauri.app/start/prerequisites/)。

```sh
git clone https://github.com/Wly921227/mizhuo.git
cd mizhuo
npm ci
py -3 tools/achievements.py
npm run dev
```

Mac 使用 python3 替代 py -3。前端在 web，Rust 后端在 src-tauri。修改网页后重新运行 npm run dev 以更新构建目录。

## 打包和测试

- Windows 运行 `npm run desktop -- --bundles nsis`，Mac 运行 `npm run desktop -- --bundles app`。默认产物在 src-tauri/target/release/bundle。安装包未做商业签名或公证。
- 推送 main 或手动运行 GitHub Actions 的 Desktop 工作流会分别构建两个平台，保留安装包 14 天。流水线只用检出的源码和重新下载的成就数据。打包不读取个人角色快照或本地图片。
- 安装 Chrome 后运行 `npm test`。运行 `npm run prepare:desktop` 后可在项目根目录执行 `cargo test --locked --manifest-path src-tauri/Cargo.toml`。桌面程序的 `--smoke-test` 参数用于验证窗口启动和本地数据库通信，不执行签到。
- 旧版 Mac 用 `./build.sh`，离线网页用 `python3 portable.py`。两种都构建后可执行 `node tests/achievements.cjs`，数量断言对应原神 7.3、绝区零 3.4 和星铁 4.8。

## 本地资源

- 可以跳过成就下载直接构建，未下载时成就页显示提示。下载脚本需要网络，数据源格式改变时需更新脚本。数据来自 [genshin-db](https://github.com/theBowja/genshin-db)、[SEELIE](https://zzz.seelie.me/achievements)、[星铁 SEELIE](https://hsr.seelie.me/achievements)、[黎愔](https://github.com/Ticca-Liyin/zzz.liyin.space) 和 [Firefly](https://github.com/Natrium0521/Firefly)。
- 游戏一级菜单显示账号总览，二级菜单包含角色和成就。米游社确认登录后，弹窗自动关闭并加载所选游戏。切换到未加载的游戏时会自动请求战绩。可点击「刷新米游社」重试。仅处理唯一绑定。米游社战绩需要有效登录和相应的访问权限，服务端可能限制访问或只返回一部分角色。没有返回的统计显示为横线。账号与角色仅保存在当前会话，Tauri 版启动时如有登录会话会自动重新请求。
- 头像直接使用返回的官方 HTTPS 图片地址，加载失败时显示首字。离线页面仅提供成就记录，手动勾选不会同步到游戏。
- 桌面版自动签到需主动开启，应用运行时按北京时间每日尝试，失败时显示红点。
- Tauri 版在应用数据目录 local.mizhuo.tauri 下使用 mizhuo.sqlite3 保存设置和成就进度。退出后可单独复制到新机对应目录。Windows 默认位于 %APPDATA%，Mac 默认位于 ~/Library/Application Support。登录会话由系统 WebView 保存，换机后需要重新登录。
