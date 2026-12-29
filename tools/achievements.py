"""Download public achievement metadata without running third-party JavaScript."""
import json
import re
import tarfile
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "build" / "downloads"
CACHE.mkdir(parents=True, exist_ok=True)


def fetch(url):
    return subprocess.check_output(["curl", "-fsSL", "--retry", "2", "--max-time", "120", url])


def genshin():
    archive = CACHE / "genshin-db-5.2.18.tgz"
    if not archive.exists():
        archive.write_bytes(fetch("https://registry.npmjs.org/genshin-db/-/" + archive.name))
    with tarfile.open(archive) as package:
        db = json.load(package.extractfile("package/src/min/data.min.json"))
    entries = db["data"]["ChineseSimplified"]["achievements"]
    rows = []
    for key, a in sorted(entries.items(), key=lambda pair: (
            pair[1]["achievementGroupId"], pair[1]["sortOrder"])):
        for stage, item in enumerate(a["id"], 1):
            t = a[f"stage{stage}"]
            rows.append(dict(id=item, group=a["achievementGroupName"], title=t["title"],
                             description=t["description"].replace("{param0}", str(t["progress"])),
                             reward=t["reward"]["count"], hidden=bool(a.get("isHidden")),
                             version=db["version"]["achievements"][key]))
    return rows


def clean(text):
    text = re.sub(r"<[^>]+>", " ", text.replace("<br>", " ")).strip()
    return re.sub(r"\{M#([^}]+)\}\{F#([^}]+)\}", r"\1 / \2", text)


def seelie(game):
    base = "https://" + ("zzz" if game == "zz" else "hsr") + ".seelie.me"
    page = fetch(base + "/achievements").decode()
    index = re.search(r"/assets/index-[\w-]+\.js", page)[0]
    locale = re.search(r"achievements-zh-[\w-]+\.js", fetch(base + index).decode())[0]
    source = fetch(base + "/assets/locale/" + locale).decode()
    raw = source.split("=", 1)[1].split(";export")[0]
    raw = re.sub(r'([,{])(\w+):', r'\1"\2":', raw)
    raw = re.sub(r"""(?<=:)(['`])(.*?)\1(?=[,}])""", lambda m: json.dumps(m[2]), raw, flags=re.S)
    groups = json.loads(raw, strict=False)
    path = ("Ticca-Liyin/zzz.liyin.space/HEAD/src/jsons/AchievementInfo.json"
            if game == "zz" else "Natrium0521/Firefly/main/src/static/json/AchievementData.json")
    flags = json.loads(fetch("https://raw.githubusercontent.com/" + path))
    rows = []
    for group in groups.values():
        for x in group["a"]:
            ref = flags.get(str(x["id"]))
            hidden = None
            if ref:
                hidden = ref["Hidden"] != 0 if game == "zz" else ref.get("ShowType") == "ShowAfterFinish"
            row = dict(id=x["id"], title=clean(x["n"]), description=clean(x["d"]),
                       group=clean(group["n"]), version=x["v"], reward=x["r"], hidden=hidden)
            if ref and ref.get("ShowType") == "HiddenDesc":
                row["hiddenCondition"] = True
            if x.get("g"):
                row["choice"] = x["g"]
            rows.append(row)
    return rows


def write(name, variable, value):
    text = json.dumps(value, ensure_ascii=False, indent=1)
    (ROOT / "web" / name).write_text(f"window.{variable} = {text};\n", encoding="utf-8")


if __name__ == "__main__":
    gi = genshin()
    other = {k: seelie(k) for k in ("zz", "sr")}
    for key, rows in {"gi": gi, **other}.items():
        print(key, len(rows))
        if not rows or len({r["id"] for r in rows}) != len(rows):
            raise ValueError(key)
    write("achievements.js", "achievements", gi)
    write("game-achievements.js", "gameAchievements", other)
