"""Build static deck from pinned, locally downloaded MIT data. See vocabulary/README.md."""
import argparse,csv,json,re
from pathlib import Path
parser=argparse.ArgumentParser()
parser.add_argument('ecdict')
parser.add_argument('ipa_data')
parser.add_argument('legacy_deck',help='JSON array of existing [headword, translation, kind] records')
a=parser.parse_args()
root=Path(__file__).resolve().parents[1]
out=root/'vocabulary'
def ipa_file(locale):
 result={}
 for line in (Path(a.ipa_data)/f'en_{locale}.txt').read_text().splitlines():
  if '\t' not in line:continue
  key,val=line.split('\t',1)
  if re.fullmatch(r"[A-Za-z][A-Za-z'’-]*",key):
   variants=re.findall(r'/([^/]+)/',val)
   if variants:result.setdefault(key.lower().replace('’',"'"),variants[:3])
 return result
us,uk=(ipa_file(k) for k in ('US','UK'))
for w,gb,am in [
 ('transfer',['ˈtɹænsfɜː','tɹænsˈfɜː'],['ˈtɹænsfɝ','tɹænsˈfɝ']),
 ('appetizer',['ˈæpɪtaɪzə'],['ˈæpətaɪzɚ']),
 ('refill',['ˈɹiːfɪl','ɹiːˈfɪl'],['ˈɹifɪl','ɹiˈfɪl']),
 ('refund',['ˈɹiːfʌnd','ɹɪˈfʌnd'],['ˈɹifʌnd','ɹiˈfʌnd']),
 ('contactless',['ˈkɒntæktləs'],['ˈkɑntæktləs']),
 ('nonrefundable',['ˌnɒnɹɪˈfʌndəbəl'],['ˌnɑnɹɪˈfʌndəbəl']),
]:
 uk.setdefault(w,gb);us.setdefault(w,am)
overrides=dict((w,p.split('|')) for w,p in (line.split('\t') for line in (out/'uk-ipa-overrides.tsv').read_text().splitlines()))
uk.update(overrides)
us.setdefault('overnight',['ˌoʊvɚˈnaɪt'])
us.setdefault('underpass',['ˈʌndɚpæs'])
original={w.lower():k for w,_,k in json.loads(Path(a.legacy_deck).read_text())}
assert list(original.values()).count('word')==568
pos={'n':'名词','v':'动词','vi':'动词','vt':'动词','adj':'形容词','a':'形容词','ad':'副词','adv':'副词','prep':'介词','pron':'代词','conj':'连词','int':'感叹词','interj':'感叹词','art':'冠词','num':'数词','det':'限定词'}
groups={p:g for g,arr in [('noun',['n']),('verb',['v','vt','vi']),('adjective',['adj','a']),('adverb',['ad','adv']),('connector',['conj','prep','pron','art','det','num','int','interj'])] for p in arr}
scenes={}
for row in (out/'travel-scenes.tsv').read_text().splitlines():
 scene,level,words=row.split('|')
 for w in words.split():scenes.setdefault(w,[level,[]])[1].append(scene)
examples={}
for row in (out/'travel-examples.tsv').read_text().splitlines():
 w,z,en,zh=row.split('|')
 assert re.search(r'(?<![a-z])'+re.escape(w)+r'(?![a-z])',en.lower())
 examples[w]=[z,en,zh]
for w in examples:scenes.setdefault(w,['i',['旅行常用']])
def senses(raw):
 result=[]
 for line in raw.replace(r'\n','\n').splitlines():
  m=re.match(r'^([a-z]+)\.\s*(.*)',line)
  if not m or m[1] not in pos:continue
  p,t=m.groups()
  t=re.split(r'\[(?:计|医|化|军|经|法|电|机|商|网络|航|数)[^\]]*\]',t)[0]
  t=re.sub(r'[,，]\s*','、',t).strip('、；。 ')
  if not re.search('[\u4e00-\u9fff]',t) or len(t)>145 or t.startswith(('=','见“')):continue
  pair=(p,t)
  if pair not in result:result.append(pair)
 return result[:5]
def num(x):
 return int(x) if x and x.isdigit() else 0
candidates={}
with open(a.ecdict,encoding='utf-8-sig',newline='') as file:
 for r in csv.DictReader(file):
  w=r['word']
  if not re.fullmatch(r'[a-z][a-z-]*',w) or w not in uk or w not in us:continue
  if '-' in w and w not in scenes:continue
  if any(w==x for x in ('etc','vs','inc','mrs','mr','ms','jr','sr','www','aka')):continue
  if w not in scenes and w in original:continue
  frq,bnc=num(r['frq']),num(r['bnc'])
  if w not in scenes and (not frq or (not bnc and frq>2800) or (frq>6500 and bnc>6500)):continue
  if w not in scenes and re.search(r'(?:^|/)0:',r['exchange']) and not (r['oxford']=='1' and frq<1100):continue
  ss=senses(r['translation'])
  if not ss and w in examples:ss=[('n',examples[w][0])]
  if not ss:continue
  if w not in scenes and ss[0][0] in ('adv','ad') and w.endswith('ly') and frq>3000:continue
  rank=0.7*(frq or 10000)+0.3*(bnc or 10000)-70*num(r['collins'])
  candidates[w]=(rank,ss,frq or bnc or 6000)
new=[]; meta={}
for w,(rank,ss,freq) in sorted(candidates.items(),key=lambda pair:(pair[1][0],pair[0])):
 if w in scenes:
  lv,topics=scenes[w]
  meta[w]=[lv,list(dict.fromkeys(topics)),examples.get(w)]
 if w in original:continue
 lv=scenes[w][0] if w in scenes else 'b' if freq<=1050 else 'i' if freq<=2600 else 'p'
 default_groups={'turn':'verb','free':'adjective','still':'adverb','cancel':'verb','change':'verb','rent':'verb','call':'verb','try':'verb','help':'verb','declare':'verb','transfer':'verb','refund':'noun','contactless':'adjective','refill':'verb','tender':'adjective','available':'adjective'}
 group=default_groups.get(w,groups[ss[0][0]])
 z=examples[w][0] if w in examples else '；'.join(list(dict.fromkeys('、'.join(t.split('、')[:3]) for p,t in ss))[:2])
 # Preserve the travel gloss as a separate sense, then give dictionary parts of speech.
 new.append((w,z,lv,group,[(pos[p],t) for p,t in ss],w in scenes,rank))
new=sorted(new,key=lambda row:(not row[5],row[6],row[0]))[:2432]
rows=[[w,z,l,p,ss,us[w],uk[w]] for w,z,l,p,ss,*_ in new]
assert len(rows)==len({r[0] for r in rows})==2432
assert len(set(meta)&({r[0] for r in rows}|set(original)))>=300
# Separate, recorded British readings for original entries and contextual lexicon.
tip_code=(root/'index.html').read_text().split('var LOOKUP_PRONUNCIATIONS=Object.assign(Object.create(null),',1)[1]
extra_terms=set(original)|set(json.JSONDecoder().raw_decode(tip_code)[0])
british={'repertoire':['ˈɹɛpətwɑː'],'chorus':['ˈkɔːɹəs']}
for t in sorted(extra_terms):
 if t in british:continue
 if t in uk:british[t]=uk[t]
def write(fn,key,data):
 (out/fn).write_text('/* Generated; see vocabulary/README.md. */\nwindow.'+key+'='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n')
write('daily-v1.js','GE_DAILY_WORDS_V1',rows)
write('travel-v1.js','GE_TRAVEL_WORDS_V1',meta)
write('british-v1.js','GE_BRITISH_IPA_V1',british)
print('new',len(new),'travel',len(meta),'travel examples',sum(1 for row in meta.values() if row[2]),'legacy UK IPA',len(british))
