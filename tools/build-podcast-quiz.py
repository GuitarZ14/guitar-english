"""Compile handwritten four-option podcast quizzes and validate evidence links."""
import argparse
import json
import re
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'podcast/quiz'

def episodes(name):
    p=ROOT/'podcast'
    if name=='legacy':
        return json.loads((p/'scripts.json').read_text())
    assert re.fullmatch(r'batch-\d{3,}',name)
    return json.loads((p/'travel'/f'{name}.js').read_text().split('.concat(',1)[1].strip().removesuffix(');'))

def compile_bank(path):
    catalog={e['id']:e for e in episodes(path.stem)}
    bank={}
    for n,s in enumerate(path.read_text().splitlines(),1):
        if not s.strip() or s.startswith('#'):
            continue
        if s.startswith('@'):
            ident=s[1:].strip()
            assert ident in catalog and ident not in bank,(path,n,ident)
            bank[ident]=[]
            continue
        pos,*values=(v.strip() for v in s.split('|'))
        assert len(values)==5 and all(values) and len(set(values[1:]))==4,(path,n,values)
        c,l=map(int,pos.split(':'))
        assert c>=0 and l>=0 and len(catalog[ident]['chapters'][c]['lines'][l][1])>10,(path,n,c,l)
        assert not any(values[0]==r[0] for r in bank[ident]),(path,n,'duplicate question')
        bank[ident].append(values+[c,l])
    assert set(bank)==set(catalog),(path,set(catalog)-set(bank))
    for k,v in bank.items():
        assert len(v)>=5 and len({tuple(r[-2:]) for r in v})>=4,(k,'minimum five questions from four parts')
    return bank

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('name',nargs='*')
    ap.add_argument('--check',action='store_true')
    ap.add_argument('--complete',action='store_true')
    args=ap.parse_args()
    names=args.name or sorted(x.stem for x in SOURCE.glob('*.txt'))
    if args.complete:
        expected={'legacy',*(p.stem for p in (ROOT/'podcast/travel').glob('batch-*.js'))}
        assert set(names)==expected, ('missing quiz banks', sorted(expected-set(names)))
    total=questions=0
    for name in names:
        p=SOURCE/f'{name}.txt'
        bank=compile_bank(p)
        data=json.dumps(bank,ensure_ascii=False,separators=(',',':'))+'\n'
        out=p.with_suffix('.json')
        if args.check:
            assert out.read_text()==data, f'build {name} first'
        else:
            out.write_text(data)
        total+=len(bank)
        questions+=sum(map(len,bank.values()))
    coverage=SOURCE/'coverage.json'
    all_banks=sorted(p.stem for p in SOURCE.glob('*.txt'))
    if names==all_banks:
        data=json.dumps(all_banks,separators=(',',':'))+'\n'
        if args.check:
            assert coverage.read_text()==data
        else:
            coverage.write_text(data)
    print(f'{total} episodes / {questions} listening questions across {len(names)} banks')

if __name__=='__main__':main()
