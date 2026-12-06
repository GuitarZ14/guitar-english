"""Validate and compile hand-edited bilingual podcast text without any network calls."""
import argparse
import json
import re
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
ZH=ROOT/'podcast/zh'
QA_INTRO='下面有两个问题。听到答案之前，先自己想一想。'
READ_INTRO='每听到一个表达，就利用后面的停顿大声跟读。'
AGAIN='再听一遍，注意旅客在哪些地方开口确认，而不是自己猜。'
def build(path):
    name=path.stem
    assert re.fullmatch(r'batch-\d{3,}|legacy',name)
    if name=='legacy':
        episodes=json.loads((ROOT/'podcast/scripts.json').read_text())
    else:
        episodes=json.loads((ROOT/'podcast/travel'/f'{name}.js').read_text().split('.concat(',1)[1].strip().removesuffix(');'))
    by_id={e['id']:e for e in episodes}
    out={}
    for block in path.read_text().strip().split('\n@'):
        k,*rows=block.lstrip('@').splitlines()
        assert k not in out and k in by_id,(name,k)
        data=[[v.strip() for v in r.split('|')] for r in rows if r.strip()]
        e=by_id[k]
        if name!='legacy':
            opening,qa,roleplay=data
            data=[opening,[QA_INTRO]+qa,[READ_INTRO]+[w[1] for w in e['words']],[AGAIN]+opening[1:],roleplay]
            assert [l[1] for l in e['chapters'][0]['lines'][1:]]==[l[1] for l in e['chapters'][3]['lines'][1:]],k
        assert len(data)==len(e['chapters']),k
        assert [len(c) for c in data]==[len(c['lines']) for c in e['chapters']],k
        assert all(re.search(r'[\u4e00-\u9fff]',v) for c in data for v in c),k
        out[k]=data
    assert set(out)==set(by_id), (name,set(by_id)-set(out))
    return out
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--check',action='store_true')
    args=ap.parse_args()
    manifest={}
    total=0
    for p in sorted(ZH.glob('*.txt')):
        bank=build(p)
        total+=len(bank)
        manifest[p.stem]=sorted(bank)
        data=json.dumps(bank,ensure_ascii=False,separators=(',',':'))+'\n'
        dest=p.with_suffix('.json')
        if args.check:
            assert dest.read_text()==data
        else:
            dest.write_text(data)
    data=json.dumps(manifest,ensure_ascii=False,separators=(',',':'))+'\n'
    manifest_path=ZH/'coverage.json'
    if args.check:
        assert manifest_path.read_text()==data
    else:
        manifest_path.write_text(data)
    print(f'{total} bilingual episodes')
if __name__=='__main__':main()
