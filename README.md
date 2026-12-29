# 米桌

Tauri 2 桌面客户端支持 Windows 和 macOS，复用原有角色库、培养计划、成就、米游社登录、签到与原神同步界面。保留 Swift 版和离线网页。Windows 读屏录入尚未实现。

## 换电脑继续开发

先安装 Git、Node.js 22、Python 3、curl 和 Rust stable。Windows 还需要 Visual Studio Build Tools 的 C++ 桌面开发组件、Windows SDK 和 WebView2。Mac 需要 Xcode 命令行工具。参见 [Tauri 环境准备](https://v2.tauri.app/start/prerequisites/)。

```sh
git clone https://github.com/Wly921227/mizhuo.git
cd mizhuo
npm ci
py -3 tools/achievements.py
npm run dev
```

Mac 使用 python3 替代 py -3。前端在 web，Rust 后端在 src-tauri，两个桌面客户端共用 shared/calculator.js。修改网页后重新运行 npm run dev 以更新构建目录。

## 打包和测试

- Windows 运行 `npm run desktop -- --bundles nsis`，Mac 运行 `npm run desktop -- --bundles app`。默认产物在 src-tauri/target/release/bundle。安装包未做商业签名或公证。
- 推送 main 或手动运行 GitHub Actions 的 Desktop 工作流会分别构建两个平台，保留安装包 14 天。流水线只用检出的源码和重新下载的成就数据。个人电脑打包会包含本机 web/data.js 和图片，勿分享个人构建。
- 安装 Chrome 后运行 `npm test`。运行 `npm run prepare:desktop` 后可在项目根目录执行 `cargo test --locked --manifest-path src-tauri/Cargo.toml`。桌面程序的 `--smoke-test` 参数用于验证窗口启动和本地数据库通信，不执行签到。
- 旧版 Mac 用 `./build.sh`，离线网页用 `python3 portable.py`。两种都构建后可执行 `node tests/achievements.cjs`，数量断言对应原神 7.3、绝区零 3.4 和星铁 4.8。

## 本地资源

- 可以跳过成就下载直接构建，未下载时成就页显示提示。下载脚本需要网络，数据源格式改变时需更新脚本。数据来自 [genshin-db](https://github.com/theBowja/genshin-db)、[SEELIE](https://zzz.seelie.me/achievements)、[星铁 SEELIE](https://hsr.seelie.me/achievements)、[黎愔](https://github.com/Ticca-Liyin/zzz.liyin.space) 和 [Firefly](https://github.com/Natrium0521/Firefly)。
- 全新环境角色库为空。可从旧电脑单独复制可信的 web/data.js 和 web/images/ 后重新构建。图片不会自动下载。登录、设置、收藏和成就进度仅存本机。请勿提交个人快照或打包成品。
- 桌面版在设置中登录后可刷新原神清单，Swift 版使用原来的 genshin.json。自动签到需主动开启，应用运行时按北京时间每日尝试，失败时显示红点。
- Tauri 版在应用数据目录 local.mizhuo.tauri 下使用 mizhuo.sqlite3，存放设置、收藏、成就进度与原神快照。退出应用后可单独备份或复制该文件到新机对应目录。Windows 默认位于 %APPDATA%，Mac 默认位于 ~/Library/Application Support。不会自动导入旧版 WebKit 本地数据。登录会话由系统 WebView 保存，换机后需要重新登录。
