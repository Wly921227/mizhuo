# 发布桌面版

1. 核对 `package.json`、`package-lock.json`、`src-tauri/tauri.conf.json`、`src-tauri/Cargo.toml` 与 `Cargo.lock` 中 mizhuo 的版本。旧版 Swift 的版本在 `macOS/Info.plist`。
2. 按标签创建发布说明（如 [v0.4.0](releases/v0.4.0.md)）并更新 README，核对安装包名称，在干净的提交上完成[测试](development.md)。核对标签尚未占用。
3. 推送 main。确认 Desktop 工作流成功后，给同一提交打标签并推送，例如 `git tag v0.4.0` 和 `git push origin v0.4.0`。手动运行 main 仅验证构建。
4. [Desktop 工作流](../.github/workflows/desktop.yml) 在标签构建通过后合并两端产物、生成 SHA-256 清单并创建正式版。若发布失败，先检查标签、任务日志和已有 Release，再重跑失败任务。
5. 检查 [Latest](https://github.com/Wly921227/mizhuo/releases/latest) 指向目标标签，下载并核对清单。README 的最新版直链依赖固定文件名 `mizhuo-windows-x64-setup.exe` 和 `mizhuo-macos.zip`，改名时同步更新链接。

## macOS 打包验证

在项目根目录构建 Tauri app 后执行 `bash tools/package-macos.sh`。脚本对整个应用做 ad hoc 签名，使用 ditto 压缩并解压到临时目录。只有严格签名校验成功、应用在 45 秒内输出独立的 `MIZHUO_READY` 行且正常退出，才会生成发布文件。此测试验证解压后的程序启动和 WebView 初始化，不包含 Gatekeeper 放行、证书信任或公证。
