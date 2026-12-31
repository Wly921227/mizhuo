import Cocoa
import ServiceManagement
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
      && ["api-takumi.mihoyo.com", "act-nap-api.mihoyo.com", "api-takumi-record.mihoyo.com"].contains(url?.host ?? "")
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
    if u.host == "api-takumi-record.mihoyo.com" {
      req.setValue("5", forHTTPHeaderField: "x-rpc-client_type")
      req.setValue("zh-cn", forHTTPHeaderField: "x-rpc-language")
    }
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
    login.title = "米游社登录 · 确认成功后自动关闭"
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
  func accountState() async -> Obj {
    let cookies = await web.configuration.websiteDataStore.httpCookieStore.allCookies()
      .filter { $0.domain == "mihoyo.com" || $0.domain.hasSuffix(".mihoyo.com") }
    let signedIn = cookies.contains { ["cookie_token_v2","cookie_token","ltoken_v2","ltoken"].contains($0.name) && !$0.value.isEmpty }
    var state: Obj = ["resume":signedIn]
    for key in ["account_id_v2","account_id","ltuid_v2","ltuid"] {
      if let id = cookies.first(where: { $0.name == key })?.value, UInt64(id) != nil {
        state["accountId"] = id
        break
      }
    }
    if signedIn, let id = state["accountId"] as? String,
      let url = URL(string: "https://bbs-api.mihoyo.com/user/wapi/getUserFullInfo?uid=\(id)") {
      let session = URLSession(configuration: .ephemeral)
      defer { session.invalidateAndCancel() }
      if let (bytes, _) = try? await session.data(for: URLRequest(url: url, timeoutInterval: 4)),
        let result = try? JSONSerialization.jsonObject(with: bytes) as? Obj,
        let user = data(result)?["user_info"] as? Obj, user["uid"] as? String == id,
        let name = user["nickname"] as? String {
        state["accountName"] = name.trimmingCharacters(in: .whitespacesAndNewlines)
      }
    }
    if #available(macOS 13.0, *) { state["startup"] = SMAppService.mainApp.status == .enabled }
    return state
  }
  func userContentController(_ controller: WKUserContentController, didReceive m: WKScriptMessage) {
    guard m.webView === ui, m.frameInfo.isMainFrame, m.frameInfo.request.url?.isFileURL == true,
      let cmd = m.body as? String,
      (["init", "refresh", "login", "switch", "logout", "startup:on", "startup:off", "sign", "status", "auto"].contains(cmd)
        || cmd.hasPrefix("agent:") || cmd.hasPrefix("guide:")), !busy
    else { return }
    busy = true
    Task {
      defer { busy = false }
      if cmd == "init" {
        let state = await accountState()
        await reply(cmd, "", state)
        if CommandLine.arguments.contains("--smoke-test") {
          let result = try? await ui.evaluateJavaScript(
            "document.querySelector('h1').textContent"
          )
          print(result ?? "failed")
          fflush(stdout)
          NSApp.terminate(nil)
        }
        return
      }
      if cmd.hasPrefix("startup:") {
        if #available(macOS 13.0, *) {
          do {
            let service = SMAppService.mainApp
            let enabled = cmd == "startup:on"
            if enabled { try service.register() } else { try await service.unregister() }
            if (service.status == .enabled) == enabled {
              await reply(cmd, "", ["startup":enabled])
              return
            }
          } catch {}
        }
        await reply(cmd, "无法修改开机启动，请检查系统设置中的登录项")
        return
      }
      if cmd == "logout" {
        login.orderOut(nil)
        web.stopLoading()
        web.loadHTMLString("", baseURL: nil)
        attempted.removeAll()
        let siteData = web.configuration.websiteDataStore
        let types = WKWebsiteDataStore.allWebsiteDataTypes()
        let records = await siteData.dataRecords(ofTypes: types)
        await siteData.removeData(ofTypes: types, for: records.filter {
          ["mihoyo.com", "miyoushe.com"].contains($0.displayName)
        })
        let store = siteData.httpCookieStore
        for cookie in await store.allCookies() {
          if ["mihoyo.com","miyoushe.com"].contains(where: { cookie.domain == $0 || cookie.domain.hasSuffix("." + $0) }) {
            await store.deleteCookie(cookie)
          }
        }
        let state = await accountState()
        if state["resume"] as? Bool == true {
          await reply(cmd, "未能清除本机登录，请重试")
        } else {
          await reply(cmd, "已退出米游社", ["loggedOut":true])
        }
        return
      }
      if cmd == "login" || cmd == "switch" {
        let endpoint = "https://api-takumi.mihoyo.com/binding/api/getUserGameRolesByCookie"
        var previous = Set<String>()
        if cmd == "switch", let old = data(await call(endpoint))?["list"] as? [Obj] {
          previous = Set(old.compactMap { $0["game_uid"] as? String })
        }
        showLogin()
        let deadline = Date().addingTimeInterval(300)
        while Date() < deadline {
          try? await Task.sleep(nanoseconds: 2_000_000_000)
          if let roles = data(await call(endpoint))?["list"] as? [Obj],
            previous.isEmpty || Set(roles.compactMap({ $0["game_uid"] as? String })) != previous {
            login.orderOut(nil)
            win.makeKeyAndOrderFront(nil)
            busy = false
            var state = await accountState()
            state["authenticated"] = true
            await reply(cmd, "", state)
            return
          }
          if !login.isVisible { break }
        }
        login.orderOut(nil)
        await reply(cmd, "未确认新的登录，请重试或检查网络")
        return
      }
      if login.isVisible {
        await reply(cmd, "请先关闭登录窗口")
        return
      }
      let current = (try? await ui.evaluateJavaScript("window.currentGame()")) as? String ?? ""
      let binding = await call("https://api-takumi.mihoyo.com/binding/api/getUserGameRolesByCookie")
      guard let roles = data(binding)?["list"] as? [Obj] else {
        await reply(cmd, "未确认登录，请点击左下角账号登录米游社或检查网络。")
        return
      }
      if cmd.hasPrefix("agent:") || cmd.hasPrefix("guide:") {
        await agentDetail(current, cmd, roles)
        return
      }
      if cmd == "refresh" {
        await refresh(current, roles)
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
