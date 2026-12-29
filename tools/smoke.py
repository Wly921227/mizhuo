"""Check that the desktop webview can load SQLite and send the init command."""
from pathlib import Path
import subprocess
import sys

binary = Path(sys.argv[1]).resolve()
subprocess.run([str(binary), "--smoke-test"], timeout=45, check=True)
