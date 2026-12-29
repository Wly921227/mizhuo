import Foundation
import WebKit

extension Desktop {
  static let calculator = #"""
    if(location.origin!=="https://act.mihoyo.com"||location.pathname!=="/ys/event/calculator/index.html")return "not ready"
    const visible=()=>Array.from(document.querySelectorAll('*')).reverse().filter(e=>e.offsetWidth&&e.offsetHeight)
    const label=s=>visible().find(e=>e.innerText?.trim()===s)
    const pause=t=>new Promise(r=>setTimeout(r,t))
    const target='https://api-takumi.mihoyo.com/event/e20200928calculate/v1/sync/avatar/list'
    const rows=new Map(),pages=[]
    function receive(url,j){
     if(url?.split('?')[0]!==target||j?.retcode!==0||!Array.isArray(j.data?.list))return
     pages.push([j.data.list.length,j.data.total])
     for(const a of j.data.list){
      if(!a.id||!a.name)continue
      const q=(a.reliquary_list||[]).map(e=>({id:e.id,name:e.name,level:e.level_current,slot:e.reliquary_cat_id,rarity:e.reliquary_level,max:e.max_level,main:e.main_property,subs:e.sub_property_list}))
      rows.set(a.id,{name:a.name,id:a.id,level:a.level_current,cons:a.constellation_num,weapon:a.weapon?.name,wl:a.weapon?.level_current,skills:(a.skill_list||[]).map(k=>({name:k.name,level:k.level_current,group:k.group_id})),items:q.sort()})
     }
    }
    const xhr=XMLHttpRequest.prototype, original=xhr.send, nativeFetch=window.fetch
    xhr.send=function(...params){
     this.addEventListener('load',()=>{try{
     if(this.responseURL?.split('?')[0]===target)receive(this.responseURL,this.responseType==='json'?this.response:JSON.parse(this.responseText))
     }catch{}},{once:true})
     return original.apply(this,params)
    }
    window.fetch=async function(...args){
     const response=await nativeFetch.apply(this,args)
     if(response.url.split('?')[0]===target)response.clone().json().then(j=>receive(response.url,j)).catch(()=>{})
     return response
    }
    try{
     for(let i=0;i<40&&!label('角色');i++)await pause(250)
     if(!label('角色'))return "no character button"
     label('角色').click()
     for(let i=0;i<20&&!label('已拥有');i++)await pause(250)
     await pause(800)
     label('已拥有')?.click()
     for(let i=0;i<48&&!pages.length;i++)await pause(250)
     await pause(950)
     for(let i=0;i<8;i++){
     const card=visible().find(e=>/^Lv\.\d+\s+\S+$/.test(e.innerText?.trim()))
     let root=card
     while(root&&!(root.scrollHeight>root.clientHeight+100&&/auto|scroll/.test(getComputedStyle(root).overflowY)))root=root.parentElement
     if(!root){await pause(600);continue}
     root.scrollTop=root.scrollHeight
     await pause(650)
     if(pages.length&&rows.size>=pages[0][1])break
     }
     return JSON.stringify({pages,rows:Array.from(rows.values()),display:visible().filter(e=>/^Lv\.\d+\s+\S+$/.test(e.innerText?.trim())).length})
    }finally{xhr.send=original;window.fetch=nativeFetch}

    """#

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
