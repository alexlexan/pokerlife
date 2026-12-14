import json,sys,glob
sys.path.insert(0,'py')
from check_speech import parse_whisper, words_from_whisper
from hypotheses import pass_conflicts
def W(p): return words_from_whisper(parse_whisper(open(p,'rb').read())['transcription'],10**9)
out={}
for case,first in [('merit-istomin-poc','r1-first-5b5b45f7dd'),('kravchenko-top1-poc','r1-first-3dcd177ce2')]:
    P=f'work/{case}/asr/'; w=W(P+first+'/transcript.raw.json')
    others={'gigaam':json.load(open(P+'gigaam-v4_rnnt/words.json'))}
    pl=glob.glob(P+'r*-plain-*/transcript.raw.json')
    if pl: others['whisper-plain']=W(pl[0])
    F=json.load(open(f'calibration/{case}.json'))['findings']
    for name,o in others.items():
        cs=pass_conflicts(w,o)
        def hit(f): return any(c['startMs']<f['endMs']+300 and c['endMs']>f['startMs']-300 for c in cs)
        err=[f for f in F if f['kind'] not in('correct','repeat') and f['after']]
        ok=[f for f in F if f['kind']=='correct']
        crit=[f for f in err if f['kind']=='critical_fact']
        print(case,name,'конфликтов',len(cs),'| ошибок поймано',sum(map(hit,err)),'/',len(err),'| из них факты',sum(map(hit,crit)),'/',len(crit),'| ложных на «верно»',sum(map(hit,ok)),'/',len(ok))
