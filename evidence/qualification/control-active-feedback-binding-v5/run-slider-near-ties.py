"""Replay the exact retained near-tie sweep inputs with the previously built slider-blend probe."""
import gzip,json,pathlib,subprocess
p=pathlib.Path(__file__).parent
rows=json.loads(gzip.open(p/'slider-near-ties.json.gz').read())
out=pathlib.Path.cwd()/'slider-near-ties-replay';out.mkdir(exist_ok=False)
exe=pathlib.Path.cwd()/'slider-blend'
for k,group in sorted(rows.items()):
    r=[x for x in group if x['kind']=='sample']
    i,w,direction=k.split('-')
    dest=out/(k+'.jsonl');dest.touch()
    subprocess.run([str(exe),str(dest),'hidden','light',i[4:],w,direction,','.join(str(x['value']) for x in r),'enabled'],check=True,timeout=30)
