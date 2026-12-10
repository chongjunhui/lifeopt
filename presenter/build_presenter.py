"""Embeds dist/lifeopt.html into the presenter template -> lifeopt-presenter.html (one offline file)."""
import base64, pathlib
root = pathlib.Path(__file__).resolve().parent
app = (root.parent / 'dist' / 'lifeopt.html').read_bytes()
tpl = (root / 'presenter.template.html').read_text(encoding='utf-8')
out = tpl.replace('__APP_B64__', base64.b64encode(app).decode('ascii'))
dst = root.parent / 'dist' / 'lifeopt-presenter.html'; dst.write_text(out, encoding='utf-8')
print('wrote', dst, round(len(out) / 1024), 'KB')
