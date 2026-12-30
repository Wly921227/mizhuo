"""打包离线成就清单，不包含账号数据。"""
from pathlib import Path

root = Path(__file__).resolve().parent
web = root / "web"
html = (web/"index.html").read_text(encoding="utf-8")
html = html.replace('<link rel="stylesheet" href="style.css" />', '<style>'+(web/'style.css').read_text(encoding="utf-8")+'</style>')
for name in ['achievements','game-achievements','app']:
    source = web / (name+'.js')
    code = source.read_text(encoding="utf-8") if source.exists() else ""
    code=code.replace('</script','<\\/script')
    html=html.replace(f'<script src="{name}.js"></script>', '<script>'+code+'</script>')
html += '\n<!-- genshin-db\n'+(web/'genshin-db-LICENSE.txt').read_text(encoding="utf-8")+'-->'
(root/'build').mkdir(exist_ok=True)
(root/'build/米桌离线版.html').write_text(html, encoding="utf-8")
