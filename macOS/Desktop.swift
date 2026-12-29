import Cocoa
import WebKit

typealias Obj = [String: Any]
struct Game {
  let name, biz, tag, act: String
  var base: String {
    tag == "zzz"
      ? "https://act-nap-api.mihoyo.com/event/luna/zzz/"
      : "https://api-takumi.mihoyo.com/event/luna/"
  }
}
let games = [
  Game(name: "原神", biz: "hk4e_cn", tag: "hk4e", act: "e202311201442471"),
  Game(name: "绝区零", biz: "nap_cn", tag: "zzz", act: "e202406242138391"),
  Game(name: "星铁", biz: "hkrpg_cn", tag: "", act: "e202304121516551"),
]
@MainActor
final class Desktop: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKScriptMessageHandler {
  let web: WKWebView = {
    let c = WKWebViewConfiguration()
    c.websiteDataStore = .default()
    return WKWebView(frame: NSMakeRect(0, 0, 1140, 466), configuration: c)
  }()
  lazy var api: WKWebView = {
    let config = WKWebViewConfiguration()
    config.websiteDataStore = web.configuration.websiteDataStore
    let view = WKWebView(frame: .zero, configuration: config)
    view.navigationDelegate = self
    return view
  }()
  var pending: CheckedContinuation<Obj, Never>?
  var active: WKNavigation?
  func finish(_ nav: WKNavigation?, _ result: Obj = [:]) {
    guard let nav, nav === active else { return }
    active = nil
    let continuation = pending
    pending = nil
    continuation?.resume(returning: result)
  }
  func webView(_ v: WKWebView, didFail n: WKNavigation!, withError e: Error) { finish(n) }
  func webView(_ v: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) {
    finish(n)
  }
  func webView(
    _ v: WKWebView, decidePolicyFor action: WKNavigationAction,
    decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
  ) {
    let url = action.request.url
    let ok =
      url?.scheme == "https"
      && ["api-takumi.mihoyo.com", "act-nap-api.mihoyo.com"].contains(url?.host ?? "")
    decisionHandler(ok ? .allow : .cancel)
  }
  func webView(_ v: WKWebView, didFinish n: WKNavigation!) {
    v.evaluateJavaScript("document.body.innerText") { [weak self] value, _ in
      let d = Data(((value as? String) ?? "").utf8)
      self?.finish(n, (try? JSONSerialization.jsonObject(with: d) as? Obj) ?? [:])
    }
  }
  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
  func call(_ url: String, _ tag: String = "", _ body: Obj? = nil) async -> Obj {
    guard let u = URL(string: url) else { return [:] }
    var req = URLRequest(url: u, timeoutInterval: 10)
    if !tag.isEmpty { req.setValue(tag, forHTTPHeaderField: "x-rpc-signgame") }
    if let body {
      req.httpMethod = "POST"
      req.setValue("application/json", forHTTPHeaderField: "Content-Type")
      req.httpBody = try? JSONSerialization.data(withJSONObject: body)
    }
    req.cachePolicy = .reloadIgnoringLocalCacheData
    return await withCheckedContinuation { cont in
      guard let n = api.load(req) else {
        cont.resume(returning: [:])
        return
      }
      pending = cont
      active = n
      DispatchQueue.main.asyncAfter(deadline: .now() + 15) { [weak self] in self?.finish(n) }
    }
  }
  func data(_ j: Obj) -> Obj? { (j["retcode"] as? Int) == 0 ? j["data"] as? Obj : nil }
  func code(_ j: Obj) -> String { (j["retcode"] as? Int).map { String($0) } ?? "无有效响应" }
  let win = NSWindow(
    contentRect: NSMakeRect(0, 0, 1250, 820),
    styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
  let login = NSWindow(
    contentRect: NSMakeRect(0, 0, 900, 640), styleMask: [.titled, .closable, .resizable],
    backing: .buffered, defer: false)
  let ui = WKWebView(frame: .zero)
  var busy = false
  var attempted = Set<String>()
  let folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    .appendingPathComponent("Mizhuo")
  var snapshot: URL { folder.appendingPathComponent("genshin.json") }
  func applicationDidFinishLaunching(_ n: Notification) {
    let menu = NSMenu()
    let app = NSMenu()
    let edit = NSMenu()
    menu.addItem(withTitle: "米桌", action: nil, keyEquivalent: "").submenu = app
    app.addItem(
      withTitle: "退出米桌", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
    menu.addItem(withTitle: "编辑", action: nil, keyEquivalent: "").submenu = edit
    for (name, op, key) in [
      ("剪切", "cut:", "x"), ("复制", "copy:", "c"), ("粘贴", "paste:", "v"), ("全选", "selectAll:", "a"),
    ] {
      edit.addItem(withTitle: name, action: Selector(op), keyEquivalent: key)
    }
    NSApp.mainMenu = menu
    win.title = "米桌"
    win.isReleasedWhenClosed = false
    win.minSize = NSMakeSize(920, 650)
    win.setFrameAutosaveName("Mizhuo")
    ui.configuration.userContentController.add(self, name: "mizhuo")
    win.contentView!.addSubview(web)
    ui.frame = win.contentView!.bounds
    ui.autoresizingMask = [.width, .height]
    win.contentView!.addSubview(ui)
    login.title = "米游社登录 · 完成后关闭此窗口并刷新"
    login.isReleasedWhenClosed = false

    let root = Bundle.main.resourceURL!.appendingPathComponent("web")
    if CommandLine.arguments.contains("--smoke-test") {
      ui.configuration.userContentController.addUserScript(
        WKUserScript(
          source: "window.testOnly=true", injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }
    ui.loadFileURL(root.appendingPathComponent("index.html"), allowingReadAccessTo: root)
    win.center()
    win.makeKeyAndOrderFront(nil)
    NSApp.activate(ignoringOtherApps: true)
  }
  func reply(_ cmd: String, _ msg: String, _ payload: Obj? = nil) async {
    let params: Obj = ["cmd": cmd, "msg": msg, "payload": (payload as Any?) ?? NSNull()]
    _ = try? await ui.callAsyncJavaScript(
      "window.receive(cmd,msg,payload)", arguments: params, in: nil, contentWorld: .page)
  }
  func showLogin() {
    login.contentView = web
    web.load(URLRequest(url: URL(string: "https://user.mihoyo.com/")!))
    login.center()
    login.makeKeyAndOrderFront(nil)
  }
  func userContentController(_ controller: WKUserContentController, didReceive m: WKScriptMessage) {
    guard m.webView === ui, m.frameInfo.isMainFrame, m.frameInfo.request.url?.isFileURL == true,
      let cmd = m.body as? String,
      ["init", "refresh", "login", "sign", "status", "auto"].contains(cmd), !busy
    else { return }
    busy = true
    Task {
      defer { busy = false }
      if cmd == "init" {
        let stored = (try? Data(contentsOf: snapshot)).flatMap {
          try? JSONSerialization.jsonObject(with: $0) as? Obj
        }
        await reply(cmd, "", stored)
        if CommandLine.arguments.contains("--smoke-test") {
          let result = try? await ui.evaluateJavaScript(
            "document.querySelector('#count').textContent+' '+document.querySelector('h1').textContent+' '+document.querySelectorAll('.grid .item').length"
          )
          print(result ?? "failed")
          fflush(stdout)
          NSApp.terminate(nil)
        }
        return
      }
      if cmd == "login" {
        showLogin()
        await reply(cmd, "请在官方窗口完成登录")
        return
      }
      if login.isVisible {
        await reply(cmd, "请先关闭登录窗口")
        return
      }
      let binding = await call("https://api-takumi.mihoyo.com/binding/api/getUserGameRolesByCookie")
      guard let roles = data(binding)?["list"] as? [Obj] else {
        await reply(cmd, "未确认登录，请在「游戏设置」中登录米游社或检查网络。")
        if cmd == "refresh", binding["retcode"] != nil { showLogin() }
        return
      }
      if cmd == "refresh" {
        if web.window !== win {
          login.contentView = NSView()
          web.frame = NSMakeRect(0, 0, 1000, 580)
          win.contentView!.addSubview(web, positioned: .below, relativeTo: ui)
        }
        guard roles.filter({ $0["game_biz"] as? String == "hk4e_cn" }).count == 1 else {
          await reply(cmd, "未找到唯一的原神国服绑定")
          return
        }
        do {
          guard let snap = try await readOwned(), let rows = snap["角色列表"] as? [Obj] else {
            await reply(cmd, "角色清单不完整，已保留上次数据")
            return
          }
          try FileManager.default.createDirectory(
            at: folder, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
          try JSONSerialization.data(withJSONObject: snap).write(to: snapshot, options: .atomic)
          await reply(cmd, "已更新原神 · " + String(rows.count) + " 个角色条目", snap)
        } catch { await reply(cmd, "同步未完成，已保留上次数据") }
        return
      }
      let selected = (try? await ui.evaluateJavaScript("window.activeGames()") as? String) ?? ""
      let status = await checkIn(
        roles, selected.split(separator: ","), write: cmd == "sign" || cmd == "auto")
      await reply(cmd, status.message, ["complete": status.complete])
    }
  }
  func checkIn(_ roles: [Obj], _ selected: [Substring], write: Bool) async -> (message: String, complete: Bool) {
    var confirmed = 0
    var result = [String]()
    let day = DateFormatter()
    day.timeZone = TimeZone(identifier: "Asia/Shanghai")
    day.dateFormat = "yyyyMMdd"
    for (id, g) in zip(["gi", "zz", "sr"], games) where selected.contains(Substring(id)) {
      let matches = roles.filter { $0["game_biz"] as? String == g.biz }
      guard matches.count == 1, let uid = matches[0]["game_uid"] as? String,
        let region = matches[0]["region"] as? String,
        uid.range(of: "^[0-9]+$", options: .regularExpression) != nil,
        region.range(of: "^[A-Za-z0-9_]+$", options: .regularExpression) != nil
      else {
        result.append(g.name + " · 无唯一绑定")
        continue
      }
      let url = g.base + "info?lang=zh-cn&act_id=" + g.act + "&region=" + region + "&uid=" + uid
      let j = await call(url, g.tag)
      var signed = data(j)?["is_sign"] as? Bool
      var msg = signed.map { $0 ? "已签到" : "未签到" } ?? "状态未知（" + code(j) + "）"
      let key = day.string(from: Date()) + g.biz + region + uid
      if write && signed == false && attempted.insert(key).inserted {
        _ = await call(g.base + "sign", g.tag, ["act_id": g.act, "uid": uid, "region": region])
        let after = await call(url, g.tag)
        signed = data(after)?["is_sign"] as? Bool
        if signed == false { attempted.remove(key) }
        msg = signed == true ? "已签到并回查" : "未确认成功，请在米游社查看"
      }
      if signed == true { confirmed += 1 }
      result.append(g.name + " · " + msg)
    }
    return (result.joined(separator: "\n"), confirmed > 0 && confirmed == selected.count)
  }
}
