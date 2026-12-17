"""Generate one self-contained page for both native shells."""
import base64
import hashlib
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
def script(match):
    code = (root / match[1]).read_text()
    assert '</script' not in code.lower()
    return '<script>\n' + code + '\n</script>'

def font(match):
    data = base64.b64encode((root / match[1]).read_bytes()).decode()
    return 'url(data:font/woff2;base64,' + data + ')'

html = (root / 'index.html').read_text()
html = re.sub(r'<script src="(js/[^"]+)"></script>', script, html)
html = re.sub(r'url\((fonts/[^)]+)\)', font, html)
html = html.replace("const BACKUP_BUILD = 'dev-0.4.5'", "const BACKUP_BUILD = '" + hashlib.sha256(html.encode()).hexdigest() + "'")
Path(sys.argv[1]).write_text(html)
