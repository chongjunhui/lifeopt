#!/usr/bin/env python3
"""Bundle src/ into a single self-contained dist/lifeopt.html (no network needed)."""
import pathlib
root = pathlib.Path(__file__).parent
src = root / 'src'
order = ['engine.js', 'content.js', 'charts.js', 'school.js', 'lifescore.js', 'goals.js', 'app-core.js', 'ambient.js', 'avatar.js',
         'page-intro.js', 'page-young.js', 'page-standing.js', 'page-optimise.js', 'page-society.js']
js = '\n\n'.join((src / f).read_text(encoding='utf-8') for f in order) + '\n\nboot();\n'
css = (src / 'styles.css').read_text(encoding='utf-8')
html = (src / 'index.template.html').read_text(encoding='utf-8').replace('/*CSS*/', css).replace('/*JS*/', js.replace('</script>', '<\\/script>'))
out = root / 'dist' / 'lifeopt.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding='utf-8')
print('wrote', out, round(len(html) / 1024), 'KB')
