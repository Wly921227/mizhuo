// Loaded only by the packaged Tauri frontend. Keep the legacy bridge standalone.
(async () => {
  const invoke = window.__TAURI__.core.invoke;
  try {
    const values = await invoke("preferences");
    let writes = Promise.resolve();
    window.desktop = {
      values,
      checkUpdate: login => invoke("check_update", {login}),
      openRelease: () => invoke("open_release"),
      save(key, value) {
        values[key] = value;
        writes = writes.then(() => invoke("store", {key, value}))
          .catch(() => window.toast("本地数据库保存失败，请检查磁盘空间"));
      },
      async postMessage(cmd) {
        try {
          if (cmd === "logout") await writes;
          const reply = await invoke("desktop", {cmd, game: window.currentGame(), selected: window.activeGames().split(",")});
          window.receive(cmd, reply.msg, reply.payload);
        } catch (error) {
          window.receive(cmd, String(error), null);
          if (cmd === "init") window.toast("读取桌面设置失败");
        }
      }
    };
    const script = document.createElement("script");
    script.src = "app.js";
    document.body.append(script);
  } catch {
    document.body.textContent = "无法打开本机数据库，请检查应用数据目录的读写权限后重启。";
  }
})();
