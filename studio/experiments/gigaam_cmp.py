import json,sys,difflib
sys.path.insert(0,'py')
from check_speech import parse_whisper, words_from_whisper
from hypotheses import norm_keys, critical_change
def span(words,a,b,m=400): return ' '.join(w['text'] for w in words if w.get('startMs') is not None and w['startMs']<b+m and w['endMs']>a-m)
def score(after,text):
    k=norm_keys(after); t=norm_keys(text)
    if not k: return 1.0
    sm=difflib.SequenceMatcher(None,t,k); return sum(b.size for b in sm.get_matching_blocks())/len(k)
tot={}
for case,first in [('merit-istomin-poc','r1-first-5b5b45f7dd'),('kravchenko-top1-poc','r1-first-3dcd177ce2')]:
    P=f'work/{case}/asr/'
    w=words_from_whisper(parse_whisper(open(P+first+'/transcript.raw.json','rb').read())['transcription'],10**9)
    g=json.load(open(P+'gigaam-v4_rnnt/words.json'))
    for f in json.load(open(f'calibration/{case}.json'))['findings']:
        a,b=f['startMs'],f['endMs']; tw,tg=span(w,a,b),span(g,a,b)
        sw,sg=score(f['after'],tw),score(f['after'],tg)
        crit=f['kind']=='critical_fact'
        for key,val in (('n',1),('w',sw),('g',sg),('w_full',sw>=0.999),('g_full',sg>=0.999)):
            tot.setdefault((case,crit),{}).setdefault(key,0); tot[(case,crit)][key]+=val
        if '-v' in sys.argv: print(f"{f['id']:16} {f['kind'][:5]} W{sw:.2f} G{sg:.2f}\n   ты: {f['after']}\n   W:  {tw}\n   G:  {tg}")
for k,v in tot.items(): print(k,{x:round(y,1) for x,y in v.items()})
print('--- только ошибки Whisper (не «верно», не повтор)')
r={'g_better':[],'w_better':[],'g_fixed':[],'n':0,'gwords':0,'wwords':0}
for case,first in [('merit-istomin-poc','r1-first-5b5b45f7dd'),('kravchenko-top1-poc','r1-first-3dcd177ce2')]:
    P=f'work/{case}/asr/'
    w=words_from_whisper(parse_whisper(open(P+first+'/transcript.raw.json','rb').read())['transcription'],10**9)
    g=json.load(open(P+'gigaam-v4_rnnt/words.json'))
    r['gwords']+=len(g); r['wwords']+=len(w)
    for f in json.load(open(f'calibration/{case}.json'))['findings']:
        if f['kind'] in ('correct','repeat') or not f['after']: continue
        r['n']+=1
        sw,sg=score(f['after'],span(w,f['startMs'],f['endMs'])),score(f['after'],span(g,f['startMs'],f['endMs']))
        if sg>sw+0.1: r['g_better'].append(f['id'])
        if sw>sg+0.1: r['w_better'].append(f['id'])
        if sg>=0.999: r['g_fixed'].append(f['id'])
print({k:(v if not isinstance(v,list) else (len(v),v)) for k,v in r.items()})
