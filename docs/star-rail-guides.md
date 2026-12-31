# 星穹铁道角色养成参考

第 1 版内置资料，覆盖 96 套角色与命途方案、101 个角色 ID。男女开拓者同一命途共用目标，行迹分别按对应角色的节点 ID 读取。三月七的存护与巡猎单独处理。仅在 Tauri 桌面版的角色详情中展示。

## 参考范围

- [社区攻略目录](https://www.prydwen.gg/star-rail/characters/) 提供光锥排行、遗器、位面饰品、面板及技能优先级。每行角色名可跳转到对应攻略。存护开拓者的数值另参考 [Icy Veins](https://www.icy-veins.com/honkai-star-rail/preservation-trailblazer-guide-best-builds)。配队为米桌整理的四人搭配示例，未做实战伤害测试。
- [StarRailRes](https://github.com/Mar-7th/StarRailRes/tree/master/index_min) 用于核对中文名、角色、行迹、光锥命途与套装 ID。按[战绩数据模型](https://github.com/thesadru/genshin.py/blob/master/genshin/models/starrail/character.py)区分角色和忆灵行迹。养成工具缺少的字段不补猜。
- 仅在 80 级且实装推荐光锥时检查关键面板。区间按下限计算。标「参考」的战斗增益、配速和条件数值不计入判断。部分角色存在不同流派，当前仅收录一套参考。切换光锥按钮不模拟换装。
- 默认检查光锥 80 级、五星遗器和位面饰品 15 级，以及一项优先行迹。行迹上限 6 级时默认检查 5 级，上限 10 级时检查 8 级。等级线由米桌设定。套装、光锥叠影和配队仅供参考。
- [内置数据](../web/rail-guides.json) 随应用更新。发布前按游戏版本复核，测试用例覆盖所有 ID 匹配与渲染，未逐个角色实机核对。

## 角色方案

|角色|面板|关键行迹|光锥首选 / 备选|遗器 / 位面饰品|配队示例|
|---|---|---|---|---|---|
| [三月七·存护](https://www.prydwen.gg/star-rail/characters/march-7th) | 生命值3000、防御力1800–2200、速度134、效果命中64–92% | 战技 8 级 | 命运从未公平 / 愿旅途永远坦然 | 自匿星芒的隐士 / 折断的龙骨 | 三月七·存护、克拉拉、停云、佩拉 |
| [丹恒](https://www.prydwen.gg/star-rail/characters/dan-heng) | 攻击力2100–2500、暴击率65–75%、暴击伤害130–150% | 战技 8 级 | 于夜色中 / 论剑 | 死水深潜的先驱 / 繁星竞技场 | 丹恒、停云、艾丝妲、娜塔莎 |
| [姬子](https://www.prydwen.gg/star-rail/characters/himeko) | 攻击力2500–2900、暴击率65–70%、暴击伤害130–140% | 战技 8 级 | 拂晓之前 / 天才们的休憩 | 毁烬焚骨的大公 / 无主荒星茨冈尼亚 | 黑塔、姬子、知更鸟、砂金 |
| [瓦尔特](https://www.prydwen.gg/star-rail/characters/welt) | 攻击力2200–2600、效果命中70–80% | 战技 8 级 | 谎言在风中飘扬 / 假日浴场大冒险 | 晨昏交界的翔鹰 / 沉陆海域露莎卡 | 瓦尔特、黄泉、椒丘、砂金 |
| [卡芙卡](https://www.prydwen.gg/star-rail/characters/kafka) | 攻击力2500–3000、效果命中75%、速度160（参考） | 终结技 8 级 | 新手任务开始前 / 决心如汗珠般闪耀 | 晨昏交界的翔鹰 / 沉陆海域露莎卡 | 黑天鹅、卡芙卡、海瑟音、藿藿 |
| [银狼](https://www.prydwen.gg/star-rail/characters/silver-wolf) | 效果命中50–67%、速度160 | 终结技 8 级 | 谎言在风中飘扬 / 决心如汗珠般闪耀 | 晨昏交界的翔鹰 / 沉陆海域露莎卡 | 符玄、希儿、花火、银狼 |
| [阿兰](https://www.prydwen.gg/star-rail/characters/arlan) | 攻击力2400–2800、暴击率60–70%、暴击伤害120–140% | 战技 8 级 | 记一位星神的陨落 / 秘密誓心 | 识海迷坠的学者 / 繁星竞技场 | 阿兰、停云、布洛妮娅、杰帕德 |
| [艾丝妲](https://www.prydwen.gg/star-rail/characters/asta) | 速度134 | 天赋 8 级 | 舞！舞！舞！ / 轮契 | 骇域漫游的信使 / 生命的翁瓦克 | 艾丝妲、卡芙卡、黑天鹅、白露 |
| [黑塔](https://www.prydwen.gg/star-rail/characters/herta) | 攻击力2000–2400、暴击率65–70%、暴击伤害130–150% | 战技 8 级 | 拂晓之前 / 天才们的休憩 | 毁烬焚骨的大公 / 无主荒星茨冈尼亚 | 黑塔、姬子、知更鸟、砂金 |
| [Saber](https://www.prydwen.gg/star-rail/characters/saber) | 攻击力2600–3000、暴击率100%（参考）、暴击伤害150–180%、速度135（参考） | 终结技 8 级 | 没有回报的加冕 / 一行往日的血 | 恶海逐波的船长 / 寰宇生研院 | Saber、星期日、知更鸟、藿藿 |
| [Archer](https://www.prydwen.gg/star-rail/characters/archer) | 攻击力2800–3200、暴击率100%（参考）、暴击伤害140–180% | 战技 8 级 | 一场谎言的终幕 / 于那终点再见 | 星如我见的领航员 / 天国@直播间 | Archer、花火、赛飞儿、丹恒•腾荒 |
| [布洛妮娅](https://www.prydwen.gg/star-rail/characters/bronya) | 暴击伤害175–210% | 战技 8 级 | 回到大地的飞行 / 过往未来 | 重循苦旅的司铎 / 折断的龙骨 | 刃、布洛妮娅、缇宝、风堇 |
| [希儿](https://www.prydwen.gg/star-rail/characters/seele) | 攻击力2900–3300、暴击率80%、暴击伤害160% | 战技 8 级 | 理想燃烧的地狱 / 于夜色中 | 星如我见的领航员 / 繁星竞技场 | 符玄、希儿、花火、银狼 |
| [希露瓦](https://www.prydwen.gg/star-rail/characters/serval) | 攻击力2200–2600、暴击率65–75%、暴击伤害130–150% | 战技 8 级 | 银河铁道之夜 / 天才们的休憩 | 死水深潜的先驱 / 苍穹战线格拉默 | 希露瓦、大黑塔、缇宝、风堇 |
| [杰帕德](https://www.prydwen.gg/star-rail/characters/gepard) | 防御力2400–2900、生命值3000–3500、速度134（参考） | 终结技 8 级 | 愿旅途永远坦然 / 余生的第一天 | 自匿星芒的隐士 / 折断的龙骨 | 杰帕德、彦卿、停云、佩拉 |
| [娜塔莎](https://www.prydwen.gg/star-rail/characters/natasha) | 生命值5200–6100、速度134 | 终结技 8 级 | 惊魂夜 / 一场术后对话 | 烈阳惊雷的女武神 / 不老者的仙舟 | 丹恒、停云、艾丝妲、娜塔莎 |
| [佩拉](https://www.prydwen.gg/star-rail/characters/pela) | 速度134、效果命中67%（参考） | 终结技 8 级 | 谎言在风中飘扬 / 决心如汗珠般闪耀 | 晨昏交界的翔鹰 / 折断的龙骨 | 黄泉、椒丘、佩拉、砂金 |
| [克拉拉](https://www.prydwen.gg/star-rail/characters/clara) | 攻击力3200–3600、暴击率60–70%、暴击伤害120–140% | 天赋 8 级 | 黎明恰如此燃烧 / 落日时起舞 | 哀歌覆国的诗人 / 奔狼的都蓝王朝 | 克拉拉、停云、知更鸟、玲可 |
| [桑博](https://www.prydwen.gg/star-rail/characters/sampo) | 攻击力2800–3200、速度134、效果命中67–80% | 天赋 8 级 | 谎言在风中飘扬 / 晚安与睡颜 | 幽锁深牢的系囚 / 沉欢醉饮的海隅 | 桑博、卡芙卡、黑天鹅、藿藿 |
| [虎克](https://www.prydwen.gg/star-rail/characters/hook) | 攻击力2400–2800、暴击率60–70%、暴击伤害120–140% | 战技 8 级 | 记一位星神的陨落 / 汪！散步时间！ | 死水深潜的先驱 / 苍穹战线格拉默 | 虎克、停云、艾丝妲、娜塔莎 |
| [玲可](https://www.prydwen.gg/star-rail/characters/lynx) | 生命值5000–5700、速度134 | 终结技 8 级 | 惊魂夜 / 一场术后对话 | 烈阳惊雷的女武神 / 不老者的仙舟 | 克拉拉、停云、知更鸟、玲可 |
| [卢卡](https://www.prydwen.gg/star-rail/characters/luka) | 攻击力2400–2800、速度134、效果命中67% | 战技 8 级 | 谎言在风中飘扬 / 晚安与睡颜 | 幽锁深牢的系囚 / 沉欢醉饮的海隅 | 卢卡、卡芙卡、桑博、藿藿 |
| [托帕&账账](https://www.prydwen.gg/star-rail/characters/topaz) | 攻击力2100–2800、暴击率80–90%、暴击伤害150–170%、速度134（参考） | 战技 8 级 | 烦恼着，幸福着 / 论剑 | 毁烬焚骨的大公 / 奔狼的都蓝王朝 | 砂金、飞霄、知更鸟、托帕&账账 |
| [青雀](https://www.prydwen.gg/star-rail/characters/qingque) | 攻击力2500–2900、暴击率65–70%、暴击伤害130–140% | 普攻 5 级 | 偏偏希望无价 / 天才们的休憩 | 哀歌覆国的诗人 / 繁星竞技场 | 青雀、花火、银狼、符玄 |
| [停云](https://www.prydwen.gg/star-rail/characters/tingyun) | 攻击力2400–2600、速度134 | 战技 8 级 | 回到大地的飞行 / 舞！舞！舞！ | 重循苦旅的司铎 / 生命的翁瓦克 | 景元、星期日、停云、藿藿 |
| [罗刹](https://www.prydwen.gg/star-rail/characters/luocha) | 攻击力2400–2600、速度134 | 天赋 8 级 | 棺的回响 / 此时恰好 | 烈阳惊雷的女武神 / 折断的龙骨 | 丹恒•饮月、花火、停云、罗刹 |
| [景元](https://www.prydwen.gg/star-rail/characters/jing-yuan) | 攻击力2600–3000、暴击率90–100%（参考）、暴击伤害140–160%、速度135（参考） | 天赋 8 级 | 当一颗星照亮夜空 / 氤氲麦香的梦 | 毁烬焚骨的大公 / 奇想蕉乐园 | 景元、星期日、停云、藿藿 |
| [刃](https://www.prydwen.gg/star-rail/characters/blade) | 生命值6000–7200、暴击率80–100%、暴击伤害150–180%、速度135（参考） | 普攻 5 级 | 到不了的彼岸 / 秘密誓心 | 宝命长存的莳者 / 谧宁拾骨地 | 刃、布洛妮娅、缇宝、风堇 |
| [素裳](https://www.prydwen.gg/star-rail/characters/sushang) | 攻击力1900–2700、暴击率60–70%、暴击伤害120–140% | 战技 8 级 | 驶向第二次生命 / 论剑 | 街头出身的拳王 / 盗贼公国塔利亚 | 素裳、阮•梅、开拓者·同谐、加拉赫 |
| [驭空](https://www.prydwen.gg/star-rail/characters/yukong) | 生命值3700–4500 | 战技 8 级 | 记忆中的模样 / 轮契 | 骇域漫游的信使（2 件混搭） / 折断的龙骨 | 驭空、丹恒•饮月、花火、罗刹 |
| [符玄](https://www.prydwen.gg/star-rail/characters/fu-xuan) | 生命值6500–8000（参考）、防御力1400–1600、速度134 | 天赋 8 级 | 她已闭上双眼 / 余生的第一天 | 烈阳惊雷的女武神 / 折断的龙骨 | 符玄、希儿、花火、银狼 |
| [彦卿](https://www.prydwen.gg/star-rail/characters/yanqing) | 攻击力2500–2900、暴击率20%（参考）、暴击伤害160–200% | 战技 8 级 | 于夜色中 / 论剑 | 识海迷坠的学者 / 苍穹战线格拉默 | 杰帕德、彦卿、停云、佩拉 |
| [桂乃芬](https://www.prydwen.gg/star-rail/characters/guinaifen) | 攻击力2600–3000、速度134、效果命中67% | 战技 8 级 | 谎言在风中飘扬 / 决心如汗珠般闪耀 | 骇域漫游的信使（2 件混搭） / 不老者的仙舟 | 桂乃芬、卡芙卡、黑天鹅、藿藿 |
| [白露](https://www.prydwen.gg/star-rail/characters/bailu) | 生命值5600–6400、速度134 | 天赋 8 级 | 惊魂夜 / 一场术后对话 | 烈阳惊雷的女武神 / 不老者的仙舟 | 白露、景元、停云、艾丝妲 |
| [镜流](https://www.prydwen.gg/star-rail/characters/jingliu) | 生命值6000–7400、暴击率50%、暴击伤害110–150%、速度135（参考） | 战技 8 级 | 血火啊，燃烧前路 / 一行往日的血 | 识海迷坠的学者 / 谧宁拾骨地 | 镜流、布洛妮娅、佩拉、风堇 |
| [丹恒•饮月](https://www.prydwen.gg/star-rail/characters/imbibitor-lunae) | 攻击力2200–2600、暴击率75–85%、暴击伤害145–165% | 普攻 5 级 | 雨天请勿排班 / 比阳光更明亮的 | 贪噬禁果的异端 / 天国@直播间 | 丹恒•饮月、花火、停云、罗刹 |
| [雪衣](https://www.prydwen.gg/star-rail/characters/xueyi) | 攻击力2000–2400、暴击率60–70%、暴击伤害120–140%、击破特攻100–150% | 战技 8 级 | 铭记于心的约定 / 记一位星神的陨落 | 繁星璀璨的天才 / 盗贼公国塔利亚 | 雪衣、阮•梅、开拓者·同谐、加拉赫 |
| [寒鸦](https://www.prydwen.gg/star-rail/characters/hanya) | 速度165–175 | 终结技 8 级 | 舞！舞！舞！ / 轮契 | 骇域漫游的信使 / 折断的龙骨 | 寒鸦、丹恒•饮月、停云、罗刹 |
| [藿藿](https://www.prydwen.gg/star-rail/characters/huohuo) | 生命值5600–6400、速度134 | 终结技 8 级 | 惊魂夜 / 一场术后对话 | 烈阳惊雷的女武神 / 沉陆海域露莎卡 | 黑天鹅、卡芙卡、海瑟音、藿藿 |
| [椒丘](https://www.prydwen.gg/star-rail/characters/jiaoqiu) | 效果命中140%、攻击力4000（参考） | 天赋 8 级 | 那无数个春天 / 猎物的视线 | 晨昏交界的翔鹰 / 生命的翁瓦克 | 黄泉、椒丘、佩拉、砂金 |
| [飞霄](https://www.prydwen.gg/star-rail/characters/feixiao) | 攻击力2700–3300、暴击率85–95%、暴击伤害134–154% | 终结技 8 级 | 我将，巡征追猎 / 论剑 | 风举云飞的勇烈 / 奔狼的都蓝王朝 | 砂金、飞霄、知更鸟、托帕&账账 |
| [云璃](https://www.prydwen.gg/star-rail/characters/yunli) | 攻击力3200–3400、暴击率90–100%、暴击伤害100–120% | 终结技 8 级 | 落日时起舞 / 黎明恰如此燃烧 | 风举云飞的勇烈 / 停转的萨尔索图 | 云璃、停云、知更鸟、藿藿 |
| [灵砂](https://www.prydwen.gg/star-rail/characters/lingsha) | 攻击力2000–2200、击破特攻100%、速度151–160 | 终结技 8 级 | 唯有香如故 / 等价交换 | 荡除蠹灾的铁骑 / 亚空异容所 | 流萤、大丽花、阮•梅、灵砂 |
| [貊泽](https://www.prydwen.gg/star-rail/characters/moze) | 攻击力2400–2600、暴击率80–100%、暴击伤害120–140% | 天赋 8 级 | 烦恼着，幸福着 / 论剑 | 死水深潜的先驱 / 奔狼的都蓝王朝 | 貊泽、飞霄、知更鸟、砂金 |
| [三月七·巡猎](https://www.prydwen.gg/star-rail/characters/march-7th-swordmaster) | 暴击率75–85%、暴击伤害150–170%、速度123（参考） | 普攻 5 级 | 于夜色中 / 论剑 | 野穗伴行的快枪手 / 繁星竞技场 | 三月七·巡猎、飞霄、知更鸟、砂金 |
| [忘归人](https://www.prydwen.gg/star-rail/characters/tingyun-fugue) | 击破特攻190%、效果命中67%、速度142–160 | 天赋 8 级 | 长路终有归途 / 决心如汗珠般闪耀 | 荡除蠹灾的铁骑 / 亚空异容所 | 乱破、大丽花、忘归人、灵砂 |
| [加拉赫](https://www.prydwen.gg/star-rail/characters/gallagher) | 生命值4300–4700、速度134、击破特攻60% | 天赋 8 级 | 唯有香如故 / 等价交换 | 烈阳惊雷的女武神 / 劫火莲灯铸炼宫 | 加拉赫、流萤、开拓者·同谐、阮•梅 |
| [银枝](https://www.prydwen.gg/star-rail/characters/argenti) | 攻击力2600–3000、暴击率75–80%（参考）、暴击伤害150–160%（参考） | 终结技 8 级 | 向着不可追问处 / 今日亦是和平的一日 | 识海迷坠的学者 / 停转的萨尔索图 | 银枝、星期日、停云、藿藿 |
| [阮•梅](https://www.prydwen.gg/star-rail/characters/ruan-mei) | 速度134（参考）、击破特攻180%（参考） | 终结技 8 级 | 镜中故我 / 追逐风的时候 | 机心戏梦的钟表匠 / 生命的翁瓦克 | 流萤、大丽花、阮•梅、灵砂 |
| [砂金](https://www.prydwen.gg/star-rail/characters/aventurine) | 防御力4000、暴击率60–90%（参考）、暴击伤害110–170% | 战技 8 级 | 命运从未公平 / 愿旅途永远坦然 | 自匿星芒的隐士 / 折断的龙骨 | 砂金、飞霄、知更鸟、托帕&账账 |
| [真理医生](https://www.prydwen.gg/star-rail/characters/dr-ratio) | 攻击力2700–3100、暴击率90–100%（参考）、暴击伤害180–200%（参考） | 天赋 8 级 | 纯粹思维的洗礼 / 唯有沉默 | 死水深潜的先驱 / 奔狼的都蓝王朝 | 真理医生、托帕&账账、知更鸟、砂金 |
| [花火](https://www.prydwen.gg/star-rail/characters/sparkle) | 暴击伤害175–210% | 战技 8 级 | 闪亮如她 / 舞！舞！舞！ | 重循苦旅的司铎 / 沉陆海域露莎卡 | 丹恒•饮月、花火、停云、罗刹 |
| [黑天鹅](https://www.prydwen.gg/star-rail/characters/black-swan) | 效果命中120%、攻击力3100、速度134（参考） | 天赋 8 级 | 重塑时光之忆 / 猎物的视线 | 幽锁深牢的系囚 / 沉欢醉饮的海隅 | 黑天鹅、卡芙卡、海瑟音、藿藿 |
| [黄泉](https://www.prydwen.gg/star-rail/characters/acheron) | 攻击力2900–3200、暴击率80–90%、暴击伤害160–180% | 终结技 8 级 | 行于流逝的岸 / 假日浴场大冒险 | 晨昏交界的翔鹰 / 出云显世与高天神国 | 黄泉、椒丘、佩拉、砂金 |
| [知更鸟](https://www.prydwen.gg/star-rail/characters/robin) | 攻击力3000–4400、速度120 | 终结技 8 级 | 夜色流光溢彩 / 为了明日的旅途 | 野穗伴行的快枪手（2 件混搭） / 生命的翁瓦克 | 砂金、飞霄、知更鸟、托帕&账账 |
| [流萤](https://www.prydwen.gg/star-rail/characters/firefly) | 速度157、击破特攻300%（参考） | 终结技 8 级 | 梦应归于何处 / 铭记于心的约定 | 荡除蠹灾的铁骑 / 劫火莲灯铸炼宫 | 流萤、大丽花、阮•梅、灵砂 |
| [米沙](https://www.prydwen.gg/star-rail/characters/misha) | 攻击力2000–2400、暴击率65–70%、暴击伤害120–130% | 终结技 8 级 | 黎明恰如此燃烧 / 秘密誓心 | 识海迷坠的学者 / 苍穹战线格拉默 | 米沙、花火、佩拉、加拉赫 |
| [星期日](https://www.prydwen.gg/star-rail/characters/sunday) | 暴击伤害180–220%、速度134（参考） | 战技 8 级 | 回到大地的飞行 / 过往未来 | 重循苦旅的司铎 / 沉陆海域露莎卡 | 景元、星期日、停云、藿藿 |
| [翡翠](https://www.prydwen.gg/star-rail/characters/jade) | 攻击力2700–3000、暴击率75–100%、暴击伤害100–120% | 天赋 8 级 | 偏偏希望无价 / 今日亦是和平的一日 | 哀歌覆国的诗人 / 出云显世与高天神国 | 翡翠、大黑塔、缇宝、风堇 |
| [波提欧](https://www.prydwen.gg/star-rail/characters/boothill) | 击破特攻260–340%、速度145 | 天赋 8 级 | 驶向第二次生命 / 黑夜如影随行 | 荡除蠹灾的铁骑 / 盗贼公国塔利亚 | 波提欧、布洛妮娅、阮•梅、加拉赫 |
| [乱破](https://www.prydwen.gg/star-rail/characters/rappa) | 攻击力3200、击破特攻160–240%、速度145–150 | 普攻 5 级 | 忍法帖•缭乱破魔 / 谐乐静默之后 | 荡除蠹灾的铁骑 / 盗贼公国塔利亚 | 乱破、大丽花、忘归人、灵砂 |
| [大丽花](https://www.prydwen.gg/star-rail/characters/the-dahlia) | 速度160、击破特攻200–250%、效果命中67%（参考） | 天赋 8 级 | 勿忘她的火焰 / 决心如汗珠般闪耀 | 荡除蠹灾的铁骑 / 亚空异容所 | 流萤、大丽花、阮•梅、灵砂 |
| [大黑塔](https://www.prydwen.gg/star-rail/characters/the-herta) | 攻击力2500–2900、暴击率90–100%、暴击伤害100–120% | 天赋 8 级 | 向着不可追问处 / 今日亦是和平的一日 | 识海迷坠的学者 / 出云显世与高天神国 | 那刻夏、大黑塔、缇宝、风堇 |
| [阿格莱雅](https://www.prydwen.gg/star-rail/characters/aglaea) | 攻击力1900–2200、暴击率80–100%、暴击伤害100–140% | 普攻 5 级 | 将光阴织成黄金 / 多流汗，少流泪 | 凯歌祝捷的英豪 / 奇想蕉乐园 | 阿格莱雅、星期日、知更鸟、藿藿 |
| [缇宝](https://www.prydwen.gg/star-rail/characters/tribbie) | 生命值4000–6000、暴击率80–90%（参考）、暴击伤害160–180% | 战技 8 级 | 如果时间是一朵花 / 舞！舞！舞！ | 哀歌覆国的诗人 / 谧宁拾骨地 | 那刻夏、大黑塔、缇宝、风堇 |
| [万敌](https://www.prydwen.gg/star-rail/characters/mydei) | 生命值8000、暴击率90–100%（参考）、暴击伤害160% | 战技 8 级 | 血火啊，燃烧前路 / 秘密誓心 | 识海迷坠的学者 / 谧宁拾骨地 | 万敌、星期日、缇宝、风堇 |
| [那刻夏](https://www.prydwen.gg/star-rail/characters/anaxa) | 攻击力2600–3000、暴击率90–100%、暴击伤害100–120%、速度134（参考） | 战技 8 级 | 生命当付之一炬 / 宇宙大生意 | 星如我见的领航员 / 出云显世与高天神国 | 那刻夏、大黑塔、缇宝、风堇 |
| [赛飞儿](https://www.prydwen.gg/star-rail/characters/cipher) | 速度170（参考）、攻击力2200–2700（参考）、暴击率50%（参考） | 天赋 8 级 | 谎言在风中飘扬 / 决心如汗珠般闪耀 | 骇域漫游的信使（2 件混搭） / 沉陆海域露莎卡 | 赛飞儿、黄泉、椒丘、砂金 |
| [遐蝶](https://www.prydwen.gg/star-rail/characters/castorice) | 生命值7000–8000、暴击率80–100%（参考）、暴击伤害200–220% | 忆灵技 5 级 | 让告别，更美一些 / 花儿不会忘记 | 哀歌覆国的诗人 / 谧宁拾骨地 | 遐蝶、长夜月、昔涟、风堇 |
| [白厄](https://www.prydwen.gg/star-rail/characters/phainon) | 攻击力2200–2600、暴击率90–100%、暴击伤害160–180% | 战技 8 级 | 黎明恰如此燃烧 / 一行往日的血 | 星如我见的领航员 / 妖精织梦的乐园 | 刻律德菈、白厄、星期日、丹恒•腾荒 |
| [风堇](https://www.prydwen.gg/star-rail/characters/hyacine) | 生命值4300–5000、暴击伤害100–120%、速度200（参考） | 终结技 8 级 | 愿虹光永驻天空 / 故事的下一页 | 烈阳惊雷的女武神 / 渊思寂虑的巨树 | 遐蝶、长夜月、昔涟、风堇 |
| [海瑟音](https://www.prydwen.gg/star-rail/characters/hysilens) | 攻击力3000–3500、效果命中120%、速度134（参考） | 终结技 8 级 | 海洋为何而歌 / 猎物的视线 | 幽锁深牢的系囚 / 沉欢醉饮的海隅 | 黑天鹅、卡芙卡、海瑟音、藿藿 |
| [刻律德菈](https://www.prydwen.gg/star-rail/characters/cerydra) | 攻击力4000、速度140 | 天赋 8 级 | 金血铭刻的时代 / 永远的迷境饭 | 重循苦旅的司铎 / 沉陆海域露莎卡 | 刻律德菈、白厄、星期日、丹恒•腾荒 |
| [长夜月](https://www.prydwen.gg/star-rail/characters/march-7th-evernight) | 生命值7000–8000、暴击率65%、暴击伤害160–180% | 终结技 8 级 | 致长夜的星光 / 多流汗，少流泪 | 再创天地的救世主 / 谧宁拾骨地 | 遐蝶、长夜月、昔涟、风堇 |
| [丹恒•腾荒](https://www.prydwen.gg/star-rail/characters/dan-heng-permansor-terrae) | 攻击力3000–4000、速度134 | 战技 8 级 | 纵然山河万程 / 愿旅途永远坦然 | 自匿星芒的隐士 / 沉陆海域露莎卡 | 刻律德菈、白厄、星期日、丹恒•腾荒 |
| [昔涟](https://www.prydwen.gg/star-rail/characters/cyrene) | 生命值5000、暴击率50%、暴击伤害100–160%、速度180 | 忆灵技 5 级 | 爱如此刻永恒 / 愿虹光永驻天空 | 骇域漫游的信使（2 件混搭） / 生命的翁瓦克 | 遐蝶、长夜月、昔涟、风堇 |
| [火花](https://www.prydwen.gg/star-rail/characters/sparxie) | 攻击力3600、暴击率100%（参考）、暴击伤害140–180% | 欢愉技 8 级 | 花花世界迷人眼 / 今日好手气 | 闪耀功勋的魔法少女 / 天国@直播间 | 火花、爻光、开拓者·欢愉、真珠 |
| [爻光](https://www.prydwen.gg/star-rail/characters/yao-guang) | 暴击率100%（参考）、暴击伤害100%、速度160–200 | 战技 8 级 | 当她决定看见 / 菇菇嘎嘎历险记 | 应天涉远的卜者 / 沉陆海域露莎卡 | 真珠、银狼LV.999、爻光、开拓者·欢愉 |
| [真珠](https://www.prydwen.gg/star-rail/characters/pearl) | 速度160–180、效果抵抗50% | 欢愉技 8 级 | 献给明日的色彩 / 菇菇嘎嘎历险记 | 戏梦点星的伶人 / 折断的龙骨 | 真珠、银狼LV.999、爻光、开拓者·欢愉 |
| [不死途](https://www.prydwen.gg/star-rail/characters/ashveil) | 攻击力3000、暴击率100%（参考）、暴击伤害100–150% | 战技 8 级 | 一场谎言的终幕 / 于那终点再见 | 毁烬焚骨的大公 / 千星荟萃之城 | 不死途、飞霄、知更鸟、砂金 |
| [绯英](https://www.prydwen.gg/star-rail/characters/evanescia) | 速度134（参考）、暴击率100%（参考）、暴击伤害220%（参考） | 天赋 8 级 | 邂逅于下一个花季 / 今日好手气 | 闪耀功勋的魔法少女 / 零号关卡朋克洛德 | 绯英、爻光、开拓者·欢愉、真珠 |
| [银狼LV.999](https://www.prydwen.gg/star-rail/characters/silver-wolf-lv-999) | 暴击率84–92%、暴击伤害80–100%、速度160–200 | 普攻 5 级 | 欢迎来到银河城 / 今日好手气 | 闪耀功勋的魔法少女 / 零号关卡朋克洛德 | 真珠、银狼LV.999、爻光、开拓者·欢愉 |
| [千冶•刃](https://www.prydwen.gg/star-rail/characters/blade-mortenax) | 生命值6000、速度134（参考）、暴击率100%（参考）、暴击伤害130% | 终结技 8 级 | 灼尽炼狱的新骸 / 新手任务开始前 | 叩问天工的名冶 / 生命的翁瓦克 | 千冶•刃、黄泉、佩拉、砂金 |
| [远坂凛](https://www.prydwen.gg/star-rail/characters/rin-tohsaka) | 攻击力2500–3000、暴击率90–100%（参考）、暴击伤害120% | 天赋 8 级 | 星火悄然闪耀 / 今日亦是和平的一日 | 繁星璀璨的天才 / 梦想之地匹诺康尼 | 吉尔伽美什、远坂凛、耀嘉音、丹恒•腾荒 |
| [吉尔伽美什](https://www.prydwen.gg/star-rail/characters/gilgamesh) | 攻击力3000–3500、暴击率90–100%（参考）、暴击伤害120% | 天赋 8 级 | 所见即我 / 一行往日的血 | 繁星璀璨的天才 / 寰宇生研院 | 吉尔伽美什、远坂凛、耀嘉音、丹恒•腾荒 |
| [姬子•启行](https://www.prydwen.gg/star-rail/characters/himeko-nova) | 攻击力3500–4000、暴击率100%（参考）、暴击伤害100% | 天赋 8 级 | 当一颗星照亮夜空 / 今日亦是和平的一日 | 星如我见的领航员 / 坠星启航地 | 姬子•启行、大丽花、忘归人、灵砂 |
| [星神★阿哈](https://www.prydwen.gg/star-rail/characters/aha) | 速度150、暴击率100%（参考）、暴击伤害140% | 天赋 8 级 | 当第一声「阿哈」响起 / 菇菇嘎嘎历险记 | 戏梦点星的伶人 / 神的瞬息欢愉 | 星神★阿哈、银狼LV.999、爻光、真珠 |
| [知更鸟•晴歌](https://www.prydwen.gg/star-rail/characters/robin-summeretto) | 速度160、暴击率50% | 终结技 8 级 | 你将起身歌唱 / 故事的下一页 | 再创天地的救世主 / 永恒之地翁法罗斯 | 知更鸟•晴歌、黄泉、千冶•刃、丹恒•腾荒 |
| [砂金•戏浪](https://www.prydwen.gg/star-rail/characters/aventurine-waveflair) | 速度160（参考）、暴击率100%（参考）、暴击伤害120% | 欢愉技 8 级 | 向浪花掷下盛夏 / 今日好手气 | 闪耀功勋的魔法少女 / 零号关卡朋克洛德 | 砂金•戏浪、银狼LV.999、爻光、真珠 |
| [艾莲](https://www.prydwen.gg/star-rail/characters/ellen) | 攻击力2500、暴击率100%（参考）、暴击伤害150% | 普攻 5 级 | 雨天请勿排班 / 所见即我 | 贪噬禁果的异端 / 奇想蕉乐园 | 耀嘉音、艾莲、星期日、丹恒•腾荒 |
| [耀嘉音](https://www.prydwen.gg/star-rail/characters/astra-yao) | 速度160、攻击力2500–3500、暴击率100%（参考） | 终结技 8 级 | 闪亮如她 / 舞！舞！舞！ | 贪噬禁果的异端 / 沉陆海域露莎卡 | 耀嘉音、艾莲、星期日、丹恒•腾荒 |
| [开拓者·毁灭](https://www.prydwen.gg/star-rail/characters/trailblazer-destruction) | 攻击力2000–2800、暴击率65–70%、暴击伤害120–130% | 战技 8 级 | 记一位星神的陨落 / 秘密誓心 | 识海迷坠的学者 / 繁星竞技场 | 开拓者·毁灭、停云、艾丝妲、娜塔莎 |
| [开拓者·存护](https://www.prydwen.gg/star-rail/characters/trailblazer-preservation) | 防御力3000、速度134 | 终结技 8 级 | 制胜的瞬间 / 朗道的选择 | 净庭教宗的圣骑士 / 折断的龙骨 | 开拓者·存护、黄泉、佩拉、椒丘 |
| [开拓者·同谐](https://www.prydwen.gg/star-rail/characters/trailblazer-harmony) | 速度134–145、击破特攻150–250% | 终结技 8 级 | 镜中故我 / 舞！舞！舞！ | 机心戏梦的钟表匠 / 亚空异容所 | 加拉赫、流萤、开拓者·同谐、阮•梅 |
| [开拓者·记忆](https://www.prydwen.gg/star-rail/characters/trailblazer-remembrance) | 暴击伤害180–220%、速度160（参考） | 忆灵技 5 级 | 爱如此刻永恒 / 飞向粉色的明天 | 再创天地的救世主 / 永恒之地翁法罗斯 | 开拓者·记忆、遐蝶、缇宝、风堇 |
| [开拓者·欢愉](https://www.prydwen.gg/star-rail/characters/trailblazer-elation) | 攻击力2200、速度160、暴击率80–100%、暴击伤害100% | 终结技 8 级 | 当她决定看见 / 菇菇嘎嘎历险记 | 戏梦点星的伶人 / 生命的翁瓦克 | 真珠、银狼LV.999、爻光、开拓者·欢愉 |
