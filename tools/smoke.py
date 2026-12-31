"""Check that the desktop webview can load SQLite and send the init command."""
from pathlib import Path
import subprocess
import sys

binary = Path(sys.argv[1]).resolve()
require_ready = "--require-ready" in sys.argv[2:]
result = subprocess.run(
    [str(binary), "--smoke-test"], timeout=45, check=True,
    stdout=subprocess.PIPE if require_ready else None,
)
if require_ready:
    if b"MIZHUO_READY" not in result.stdout.splitlines():
        sys.exit("App exited before WebView initialization")
    print("MIZHUO_READY")
