"""Assemble the user download from the standalone page and listed covers."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import re

source = Path(__file__).resolve().parent
root = source.parent
page = (root / 'dist/polka.html').read_bytes()
if b'id="snapshot" type="application/json">{"id":"clean-1"}</script>' not in page or b'const demos = [];' not in page:
    raise ValueError("Build the empty start page first")
gallery = (source / 'polka-covers.html').read_text(encoding='utf-8')
covers = sorted(set(re.findall(r'src="covers/([a-z0-9-]+\.webp)"', gallery)))
if len(covers) != 13:
    raise ValueError("Expected 13 gallery covers")
output = root / 'release'
output.mkdir(exist_ok=True)
with ZipFile(output / 'polka.zip', 'w', ZIP_DEFLATED) as archive:
    archive.writestr('polka.html', page)
    archive.write(source / 'start.txt', 'start.txt')
    archive.writestr('covers/gallery.html', gallery.replace('"covers/', '"'))
    for name in covers:
        archive.write(source / 'covers' / name, 'covers/' + name)
