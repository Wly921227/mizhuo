import Foundation
import WebKit

extension Desktop {
  static var calculator: String {
    guard let url = Bundle.main.url(forResource: "calculator", withExtension: "js"),
          let script = try? String(contentsOf: url, encoding: .utf8) else { return "return null" }
    return script
  }

  func readOwned() async throws -> Obj? {
    web.load(URLRequest(url: URL(string: "https://act.mihoyo.com/ys/event/calculator/index.html")!))
    for _ in 0..<35 {
      try await Task.sleep(nanoseconds: 400_000_000)
      if web.url?.host == "act.mihoyo.com",
        let ready = try? await web.evaluateJavaScript("document.body.innerText.includes('自定义计算')")
          as? Bool, ready
      {
        break
      }
    }
    guard
      let raw = try await web.callAsyncJavaScript(
        Self.calculator, arguments: [:], in: nil, contentWorld: .page) as? String,
      let parsed = try? JSONSerialization.jsonObject(with: Data(raw.utf8)) as? Obj,
      let pages = parsed["pages"] as? [[Int]], let total = pages.first?.last, total > 0,
      let rows = parsed["rows"] as? [Obj], rows.count == total,
      Set(rows.compactMap { $0["id"] as? Int }).count == total
    else { return nil }
    var normalized = [Obj]()
    for item in rows {
      guard let n = item["name"] as? String, let c = item["cons"] as? Int, (0...6).contains(c),
        let gear = item["items"] as? [Obj], let skills = item["skills"] as? [Obj]
      else { return nil }
      var line: Obj = ["角色": n, "命座": c, "圣遗物": gear]
      line["角色ID"] = item["id"]
      line["等级"] = item["level"]
      line["武器"] = item["weapon"]
      line["武器等级"] = item["wl"]
      for (key, t) in [(31, "普通攻击"), (32, "元素战技"), (39, "元素爆发")] {
        if let ability = skills.first(where: { ($0["group"] as? Int ?? -1) % 100 == key }) {
          line[t] = ability["level"]
          line[t + "名称"] = ability["name"]
        }
      }
      normalized.append(line)
    }
    return ["同步时间": ISO8601DateFormatter().string(from: Date()), "角色列表": normalized]
  }
}
