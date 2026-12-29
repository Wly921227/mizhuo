# 米桌

原神、绝区零和崩坏：星穹铁道的本地角色库、培养计划和成就清单。macOS 版通过 AppKit 和 WebKit 提供登录、原神角色同步和签到，Windows 目前支持离线网页，读屏录入待开发。

## 换电脑继续开发

安装 Git 和 Python 3，克隆私有仓库后进入项目目录。Windows 使用以下命令，macOS 把 py -3 换成 python3。

```sh
git clone https://github.com/Wly921227/mizhuo.git
cd mizhuo
py -3 tools/achievements.py
py -3 portable.py
```

打开 `build/米桌离线版.html`。Mac 安装 Xcode 命令行工具后运行 `./build.sh`，打开 `build/米桌.app`。图标由 Swift 在构建时生成。

## 本地资源

- 可以跳过成就下载直接构建，未下载时成就页显示提示。下载脚本需要网络，数据源格式改变时需更新脚本。数据来自 [genshin-db](https://github.com/theBowja/genshin-db)、[SEELIE](https://zzz.seelie.me/achievements)、[星铁 SEELIE](https://hsr.seelie.me/achievements)、[黎愔](https://github.com/Ticca-Liyin/zzz.liyin.space) 和 [Firefly](https://github.com/Natrium0521/Firefly)。
- 全新环境角色库为空。可从旧电脑单独复制可信的 web/data.js 和 web/images/ 后重新构建。图片不会自动下载。登录、设置、收藏和成就进度仅存本机。请勿提交个人快照或打包成品。
- Mac 在设置中登录后可刷新原神清单，快照保存到 ~/Library/Application Support/Mizhuo/genshin.json。自动签到需主动开启，应用运行时按北京时间每日尝试，失败时显示红点。

## 测试

安装 Chrome 和 Node.js，运行 `npm install --no-save --no-package-lock playwright-core`。下载成就并构建后运行 `node tests/ui.cjs`、`node tests/auto.cjs` 和 `node tests/achievements.cjs`。后者需要两种构建，数量断言对应原神 7.3、绝区零 3.4 和星铁 4.8。
