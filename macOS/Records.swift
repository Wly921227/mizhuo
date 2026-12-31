import Foundation
import WebKit

private func recordID(_ row: Obj) -> Int? {
  if let n = row["id"] as? Int { return n }
  return Int(row["id"] as? String ?? "")
}

private let zzzAPI = "https://api-takumi-record.mihoyo.com/event/game_record_zzz/api/zzz/"

private func equipmentDetails(_ game: String, _ row: Obj, _ properties: Obj) -> Obj {
  func stat(_ p: Obj) -> Obj? {
    let key = String(describing: p["property_type"] ?? "")
    let label = (properties[key] as? Obj)?["name"] ?? p["property_name"] ?? p["name"]
    guard let name = label as? String,
      let value = p["value"] ?? p["final"] ?? p["base"] else { return nil }
    return ["name": name, "value": value]
  }
  func gear(_ item: Obj) -> Obj? {
    guard let name = item["name"] as? String, !name.isEmpty else { return nil }
    var result: Obj = ["name": name]
    for k in ["id", "icon", "rarity", "level"] { result[k] = item[k] }
    result["refinement"] = item[game == "sr" ? "rank" : (game == "zz" ? "star" : "affix_level")]
    result["slot"] = item["pos_name"]
    if game == "zz", let pos = item["equipment_type"] as? Int { result["slot"] = "\(pos) 号位" }
    let slots = ["头部","手部","躯干","脚部","位面球","连结绳"]
    if game == "sr", let pos = item["pos"] as? Int, (1...6).contains(pos) { result["slot"] = slots[pos-1] }
    result["set"] = (item["set"] as? Obj)?["name"] ?? item["set_name"] ?? (item["equip_suit"] as? Obj)?["name"]
    let main = (item["main_properties"] as? [Obj])?.first ?? (item["main_property"] as? Obj)
    result["main"] = main.flatMap(stat)
    var subs = item[game == "gi" ? "sub_property_list" : "properties"] as? [Obj] ?? []
    if let sub = item["sub_property"] as? Obj { subs.insert(sub, at: 0) }
    result["subs"] = subs.compactMap { property -> Obj? in
      guard var sub = stat(property) else { return nil }
      if game == "zz", let raw = property["add"], let count = UInt(String(describing: raw)) {
        sub["upgrades"] = count
      }
      return sub
    }
    return result
  }
  var detail: Obj = [:]
  detail["skills"] = row["skill_list"] as? [Obj]
  detail["weapon"] = (row[game == "sr" ? "equip" : "weapon"] as? Obj).flatMap(gear)
  let pieces = row[game == "zz" ? "equip" : "relics"] as? [Obj]
  let ornaments = game == "sr" ? row["ornaments"] as? [Obj] : nil
  if pieces != nil || ornaments != nil {
    detail["relics"] = ((pieces ?? []) + (ornaments ?? [])).compactMap(gear)
  }
  detail["stats"] = (row[game == "gi" ? "selected_properties" : "properties"] as? [Obj] ?? []).compactMap(stat)
  return detail
}

extension Desktop {
  private func guide(_ game: String, _ uid: String, _ server: String, id: Int? = nil) async -> Obj? {
    let paths = ["gi":"ys/event/calculator", "sr":"sr/event/cultivation-tool", "zz":"zzz/gt/character-builder-h"]
    guard let path = paths[game],
      let file = Bundle.main.url(forResource: "official", withExtension: "js"),
      let script = try? String(contentsOf: file, encoding: .utf8) else { return nil }
    var url = "https://act.mihoyo.com/\(path)/index.html"
    var args: Obj = ["game":game,"uid":uid,"server":server]
    if let id {
      args["agent"] = id
      url += game == "sr" ? "#/tools/suggestion?suggestionCharacterId=\(id)" : "?avatar_id=\(id)"
    }
    guard let endpoint = URL(string: url), let json = try? JSONSerialization.data(withJSONObject: args),
      let options = String(data: json, encoding: .utf8) else { return nil }
    let config = WKWebViewConfiguration()
    config.websiteDataStore = web.configuration.websiteDataStore
    config.userContentController.addUserScript(WKUserScript(source: "(\(script))(\(options));",
      injectionTime: .atDocumentStart, forMainFrameOnly: true))
    let view = WKWebView(frame: NSMakeRect(0, 0, 1140, 700), configuration: config)
    view.load(URLRequest(url:endpoint))
    defer { view.stopLoading() }
    for _ in 0..<(game == "gi" ? 48 : 22) {
      try? await Task.sleep(nanoseconds: 500_000_000)
      guard view.url?.scheme == "https", view.url?.host == endpoint.host, view.url?.path == endpoint.path else { continue }
      if let result = try? await view.evaluateJavaScript("window.__mzRead?.() ?? null") as? Obj {
        return result["error"] == nil && result["incomplete"] == nil ? result : nil
      }
    }
    return nil
  }

  func agentDetail(_ game: String, _ cmd: String, _ roles: [Obj]) async {
    guard game == "zz" || game == "sr" else { await reply(cmd,"请选择游戏"); return }
    let args = cmd.split(separator: ":")
    let matches = roles.filter { $0["game_biz"] as? String == games[game == "zz" ? 1 : 2].biz }
    guard args.count == 3, let id = Int(args[2]), id > 0, matches.count == 1,
      let uid = matches[0]["game_uid"] as? String, uid == String(args[1]), UInt64(uid) != nil,
      let region = matches[0]["region"] as? String,
      region.range(of: "^[A-Za-z0-9_]+$", options: .regularExpression) != nil
    else { await reply(cmd, "请刷新账号信息"); return }
    let response: Obj?
    if cmd.hasPrefix("guide:") {
      response = await guide(game,uid,region,id:id)
    } else {
      response = data(await call(zzzAPI + "avatar/info?role_id=\(uid)&server=\(region)&id_list%5B%5D=\(id)"))
    }
    guard let rows = response?["avatar_list"] as? [Obj],
      let row = rows.first(where: { recordID($0) == id }) else {
      await reply(cmd, "米游社未返回该角色详情")
      return
    }
    await reply(cmd, "", equipmentDetails(game, row, [:]))
  }

  func refresh(_ game: String, _ roles: [Obj]) async {
    guard let i = ["gi","zz","sr"].firstIndex(of: game) else { await reply("refresh", "请选择游戏"); return }
    let matches = roles.filter { $0["game_biz"] as? String == games[i].biz }
    guard matches.count == 1, let role = matches.first,
      let uid = role["game_uid"] as? String, let region = role["region"] as? String,
      uid.range(of: "^[0-9]+$", options: .regularExpression) != nil,
      region.range(of: "^[A-Za-z0-9_]+$", options: .regularExpression) != nil
    else { await reply("refresh", "未找到唯一绑定"); return }
    let path = ["genshin", "zzz", "hkrpg"][i]
    let base = game == "zz" ? zzzAPI : "https://api-takumi-record.mihoyo.com/game_record/app/\(path)/api/"
    let query = "?role_id=\(uid)&server=\(region)"
    let info = data(await call(base + "index" + query)) ?? [:]
    let avatarPath = game == "sr" ? "avatar/info" + query + "&need_wiki=true" : "avatar/basic" + query
    var list = data(await call(base + (game == "gi" ? "character/list" : avatarPath),
      "", game == "gi" ? ["role_id": uid, "server": region] : nil)) ?? [:]
    var fromGuide = false
    if !["list","avatars","avatar_list"].contains(where: { (list[$0] as? [Obj])?.isEmpty == false }),
      let synced = await guide(game,uid,region) {
      list = synced
      fromGuide = true
    }
    let stats = info["stats"] as? Obj ?? [:]
    var summary: Obj = ["game": game, "uid": uid, "server": role["region_name"] ?? region]
    summary["nickname"] = role["nickname"]
    summary["level"] = role["level"]
    summary["days"] = stats["active_day_number"] ?? stats["active_days"]
    summary["count"] = stats["avatar_number"] ?? stats["avatar_num"]
    summary["achievements"] = stats["achievement_number"] ?? stats["achievement_count"] ?? stats["achievement"]
    var characters = [Obj]()
    for source in [list, info] where characters.isEmpty {
      for field in ["list","avatars","avatar_list"] where characters.isEmpty {
        for row in source[field] as? [Obj] ?? [] {
          guard let name = ["name_mi18n","name","full_name_mi18n","full_name","avatar_name"]
            .compactMap({ row[$0] as? String }).first(where: { !$0.isEmpty }) else { continue }
          var c: Obj = ["name": name]
          c["id"] = recordID(row)
          c["icon"] = ["role_square_url","hollow_icon_path","icon","avatar_icon","square_icon","image_url","icon_url"]
            .compactMap { row[$0] as? String }.first { $0.hasPrefix("https://") }
          if game == "zz" {
            if let url = row["hollow_icon_path"] as? String, url.hasPrefix("https://") { c["listIcon"] = url }
            c["portraitIcon"] = ["role_square_url","square_icon","avatar_icon","icon"]
              .compactMap { row[$0] as? String }.first { $0.hasPrefix("https://") }
          }
          c["rarity"] = row["rarity"]
          c["element"] = row["element"]
          c["elementType"] = row["element_type"]
          if game == "sr", row["equip"] != nil || row["relics"] != nil || row["ornaments"] != nil {
            c["detail"] = equipmentDetails(game, row, list["property_info"] as? Obj ?? [:])
          }
          c["friendship"] = row["fetter"]
          c["level"] = row["level"]
          c["rank"] = row[game == "gi" ? "actived_constellation_num" : "rank"]
          characters.append(c)
        }
      }
    }
    let ids = characters.compactMap(recordID).filter { $0 > 0 }
    if fromGuide {
      summary["source"] = "guide"
      summary["count"] = characters.count
      if info.isEmpty { summary["warning"] = "角色已通过官方养成工具同步，部分账号统计暂不可用" }
    }
    if game == "gi", !ids.isEmpty {
      let response = await call(base + "character/detail", "",
        ["role_id": uid, "server": region, "character_ids": ids])
      let details = data(response) ?? [:]
      let sources = fromGuide ? [list, details] : [details]
      for source in sources {
        for row in source["list"] as? [Obj] ?? [] {
          let info = row["base"] as? Obj ?? row
          guard let id = recordID(info), let index = characters.firstIndex(where: { recordID($0) == id }) else { continue }
          var detail = equipmentDetails(game, row, source["property_map"] as? Obj ?? [:])
          if let previous = characters[index]["detail"] as? Obj {
            for key in ["weapon","relics","stats","skills"] {
              if detail[key] == nil || (detail[key] as? [Obj])?.isEmpty == true {
                detail[key] = previous[key]
              }
            }
          }
          characters[index]["detail"] = detail
          if characters[index]["icon"] == nil { characters[index]["icon"] = info["icon"] }
        }
      }
      let returned = Set((details["list"] as? [Obj] ?? []).compactMap { recordID($0["base"] as? Obj ?? $0) })
      if !Set(ids).isSubset(of: returned) {
        summary["detailError"] = "米游社未返回完整角色详情"
      }
    }
    summary["characters"] = characters
    let message = characters.isEmpty ? "已读取绑定信息，米游社未返回角色列表" : "已刷新米游社战绩"
    await reply("refresh", summary["detailError"] as? String ?? message, summary)
  }
}
