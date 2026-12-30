import Foundation

extension Desktop {
  func refresh(_ game: String, _ roles: [Obj]) async {
    let ids = ["gi", "zz", "sr"]
    guard let i = ids.firstIndex(of: game) else { await reply("refresh", "请选择游戏"); return }
    let matches = roles.filter { $0["game_biz"] as? String == games[i].biz }
    guard matches.count == 1, let role = matches.first,
      let uid = role["game_uid"] as? String, let region = role["region"] as? String,
      uid.range(of: "^[0-9]+$", options: .regularExpression) != nil,
      region.range(of: "^[A-Za-z0-9_]+$", options: .regularExpression) != nil
    else { await reply("refresh", "未找到唯一绑定"); return }
    let path = ["genshin", "zzz", "hkrpg"][i]
    let base = "https://api-takumi-record.mihoyo.com/game_record/app/\(path)/api/"
    let query = "?role_id=\(uid)&server=\(region)"
    let info = data(await call(base + "index" + query)) ?? [:]
    let list = data(await call(base + (game == "gi" ? "character/list" : "avatar/basic" + query),
      "", game == "gi" ? ["role_id": uid, "server": region] : nil)) ?? [:]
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
          guard let name = (row["name"] ?? row["full_name"]) as? String else { continue }
          var c: Obj = ["name": name]
          c["icon"] = row["icon"] ?? row["avatar_icon"] ?? row["square_icon"]
          c["level"] = row["level"]
          c["rank"] = row[game == "gi" ? "actived_constellation_num" : "rank"]
          characters.append(c)
        }
      }
    }
    summary["characters"] = characters
    await reply("refresh", characters.isEmpty ? "已读取绑定信息，米游社未返回角色列表" : "已刷新米游社战绩", summary)
  }
}
