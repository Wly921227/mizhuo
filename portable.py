"""打包个人离线版。只内嵌本机快照和静态资源，不包含 WebKit 会话。"""
from pathlib import Path
from base64 import b64encode
import json

root = Path(__file__).resolve().parent
web = root / "web"
html = (web/"index.html").read_text(encoding="utf-8")
html = html.replace('<link rel="stylesheet" href="style.css" />', '<style>'+(web/'style.css').read_text(encoding="utf-8")+'</style>')
images = {p.stem:'data:image/png;base64,'+b64encode(p.read_bytes()).decode() for p in (web/'images').glob('*.png')}
for name in ['data','achievements','game-achievements','app']:
    source = web / (name+'.js')
    code = source.read_text(encoding="utf-8") if source.exists() else ""
    code=code.replace('</script','<\\/script')
    if name=='data':
        code+='\nwindow.pictures='+json.dumps(images)+';'
    html=html.replace(f'<script src="{name}.js"></script>', '<script>'+code+'</script>')
html += '\n<!-- genshin-db\n'+(web/'genshin-db-LICENSE.txt').read_text(encoding="utf-8")+'-->'
(root/'build').mkdir(exist_ok=True)
(root/'build/米桌离线版.html').write_text(html, encoding="utf-8")
