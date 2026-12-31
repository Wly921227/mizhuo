# 发布桌面版

1. 核对 `package.json`、`package-lock.json`、`src-tauri/tauri.conf.json`、`src-tauri/Cargo.toml` 与 `Cargo.lock` 中 mizhuo 的版本。旧版 Swift 的版本在 `macOS/Info.plist`。
2. 按标签创建发布说明（如 [v0.4.0](releases/v0.4.0.md)）并更新 README，核对安装包名称，在干净的提交上完成[测试](development.md)。核对标签尚未占用。
3. 推送 main。确认 Desktop 工作流成功后，给同一提交打标签并推送，例如 `git tag v0.4.0` 和 `git push origin v0.4.0`。手动运行 main 仅验证构建。
4. [Desktop 工作流](../.github/workflows/desktop.yml) 在标签构建通过后合并两端产物、生成 SHA-256 清单并创建正式版。若发布失败，先检查标签、任务日志和已有 Release，再重跑失败任务。
5. 检查 [Latest](https://github.com/Wly921227/mizhuo/releases/latest) 指向目标标签，下载并核对清单。README 的最新版直链依赖固定文件名 `mizhuo-windows-x64-setup.exe` 和 `mizhuo-macos.zip`，改名时同步更新链接。
