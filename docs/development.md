# 开发与测试

## 准备环境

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

- Tauri 版在「设置 → 检查更新」中将当前版本与 [GitHub 最新正式版](https://github.com/Wly921227/mizhuo/releases/latest) 比较。发现新版后可打开发布页手动下载安装。若公开接口返回 404，可在 GitHub 窗口登录有权限的账号，米桌只根据发布页跳转后的地址识别版本，不读取 GitHub 登录凭据。检查更新不使用米游社账号。

- Windows 运行 `npm run desktop -- --bundles nsis`，Mac 运行 `npm run desktop -- --bundles app`。默认产物在 src-tauri/target/release/bundle。安装包未做商业签名或公证。
- 推送 main 或手动运行 GitHub Actions 的 Desktop 工作流会分别构建两个平台，保留安装包 14 天。流水线只用检出的源码和重新下载的成就数据。打包不读取个人角色快照或本地图片。
- 安装 Chrome 后运行 `npm test`。运行 `npm run prepare:desktop` 后可在项目根目录执行 `cargo test --locked --manifest-path src-tauri/Cargo.toml`。桌面程序的 `--smoke-test` 参数用于验证窗口启动和本地数据库通信，不执行签到。
- 旧版 Mac 用 `./build.sh`，离线网页用 `python3 portable.py`。两种都构建后可执行 `node tests/achievements.cjs`，数量断言对应原神 7.3、绝区零 3.4 和星铁 4.8。

## 相关文档

- [数据来源与同步逻辑](data.md)
- [发布流程](release.md)
