import json,sys,difflib
sys.path.insert(0,'py')
from check_speech import parse_whisper, words_from_whisper
from hypotheses import norm_keys, critical_change
def W(p): return words_from_whisper(parse_whisper(open(p,'rb').read())['transcription'],10**9)
for case,first,rep in [('merit-istomin-poc','r1-first-5b5b45f7dd','eval-candidate'),('kravchenko-top1-poc','r1-first-3dcd177ce2','eval-candidate')]:
    P=f'work/{case}/'; w=W(P+'asr/'+first+'/transcript.raw.json'); g=json.load(open(P+'asr/gigaam-v4_rnnt/words.json'))
    q=json.load(open(P+f'reports/{rep}/queue.json'))
    F=[f for f in json.load(open(f'calibration/{case}.json'))['findings'] if f['kind'] not in ('correct','repeat') and f['after']]
    def txt(ws,a,b): return [k for x in ws if x.get('startMs') is not None and x['startMs']>=a and x['endMs']<=b for k in norm_keys(x['text'])]
    stats={'listen':0,'agree':0,'agree_ms':0,'listen_ms':0,'agree_err':[],'agree_prio':0}
    for win in q['windows']:
        if win['status']!='listen': continue
        a,b=win['startMs'],win['endMs']; stats['listen']+=1; stats['listen_ms']+=b-a
        tw,tg=txt(w,a-200,b+200),txt(g,a-200,b+200)
        sm=difflib.SequenceMatcher(None,tw,tg); ratio=sm.ratio()
        # agreement: no differing block with a critical word, and overall ratio high
        crit=any(critical_change(tw[i1:i2],tg[j1:j2]) or critical_change(tg[j1:j2],tw[i1:i2]) for op,i1,i2,j1,j2 in sm.get_opcodes() if op!='equal')
        if ratio>=0.9 and not crit and tw:
            stats['agree']+=1; stats['agree_ms']+=b-a
            if win.get('priority'): stats['agree_prio']+=1
            stats['agree_err']+= [f['id'] for f in F if f['startMs']<b and f['endMs']>a]
    print(case,{k:(round(v/60000,1) if k.endswith('ms') else v) for k,v in stats.items()})
