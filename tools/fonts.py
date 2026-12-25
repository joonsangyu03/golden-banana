"""화면에 쓰는 글자만 남겨 글꼴을 줄인다. 문구를 바꾸면 다시 실행: python3 tools/fonts.py <fontsource 폴더>"""
import sys, glob, re, subprocess, pathlib
src = pathlib.Path(sys.argv[1]); text = ''.join(open(f, encoding='utf8').read() for f in glob.glob('src/**/*.ts', recursive=True) + ['index.html'])
han = ''.join(sorted(set(re.findall('[가-힣]', text)))); out = pathlib.Path('src/assets'); out.mkdir(exist_ok=True); css = []
for fam, pkg, w in (('Gothic A1', 'gothic-a1', 700),):
    for part, uni in (('korean', None), ('latin', 'U+0020-007E,U+00B7')):
        f = next(src.glob(f'*{pkg}*/package/files/{pkg}-{part}-{w}-normal.woff2')); o = out / f'{pkg}-{part}.woff2'
        subprocess.run([sys.executable, '-m', 'fontTools.subset', str(f), f'--output-file={o}', '--flavor=woff2', f'--text={han}' if not uni else f'--unicodes={uni}'], check=True)
        css.append(f"@font-face{{font-family:'{fam}';src:url('./{o.name}') format('woff2');font-weight:{'400' if w==400 else '500 800'};font-display:swap;unicode-range:{'U+AC00-D7A3' if not uni else uni}}}"); print(o, o.stat().st_size)
f = next(src.glob('*cinzel*/package/files/cinzel-latin-700-normal.woff2')); o = out / 'cinzel.woff2'  # 로고와 숫자
subprocess.run([sys.executable, '-m', 'fontTools.subset', str(f), f'--output-file={o}', '--flavor=woff2', '--unicodes=U+0020-005A'], check=True)
css.append("@font-face{font-family:'Cinzel';src:url('./cinzel.woff2') format('woff2');font-weight:700;font-display:swap}")
# 장소와 장 제목에 쓰는 붓글씨. 큰 글자에만 쓰므로 글자 수를 줄인다
big = ''.join(sorted(set(re.findall('[가-힣]', ''.join(re.findall(r"(?:name|ch|sub): '([^']*)'", ''.join(open(f'src/open/{n}.ts', encoding='utf8').read() for n in ('land', 'story', 'skins', 'skills', 'foes', 'twist', 'eco')))) + ''.join(re.findall(r"toast\((.*?)\);", open('src/hunt/play.ts', encoding='utf8').read())) + re.sub(r'\s+', '', open('tools/brush.txt', encoding='utf8').read())))))
for part, arg in (('korean', f'--text={big}'), ('latin', '--unicodes=U+0020-007E')):
    f = next(src.glob(f'*dokdo*/package/files/dokdo-{part}-400-normal.woff2')); o = out / f'dokdo-{part}.woff2'; subprocess.run([sys.executable, '-m', 'fontTools.subset', str(f), f'--output-file={o}', '--flavor=woff2', arg], check=True); print(o, o.stat().st_size)
    css.append(f"@font-face{{font-family:'Dokdo';src:url('./{o.name}') format('woff2');font-weight:400;font-display:swap;unicode-range:{'U+AC00-D7A3' if part == 'korean' else 'U+0020-007E'}}}")
(out / 'fonts.css').write_text('\n'.join(css) + '\n')
