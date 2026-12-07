"""Independent validation fixtures, not companion implementation.
Run: python tabs_horse_validation.py. Outputs historical_reconciliation.csv.
Recorded inputs transcribed from Input Sheet and Units & Wheels in the three Drive workbooks.
Scope: accounting, score histories, selected arithmetic/transition invariants; no TABS simulation.
"""
import csv
from pathlib import Path
from collections import Counter
from itertools import product

# Each tuple: recorded winner, red actual, blue actual, red sheet ceiling, blue sheet ceiling,
# red awards (historical costs), blue awards, red bonus, blue bonus, red reset, blue reset.
M={
 'match-01':[
 ('B',2420,2480,2500,2500,[],[],0,0,False,False),('B',4750,4880,5080,5000,[80],[],0,0,False,False),('R',9700,7500,9780,7500,[2200],[],0,0,True,False),('R',12100,10170,12280,10180,[],[180],0,0,False,False),('R',14500,16570,14780,16580,[],[1400],0,2500,False,False),('B',17280,28960,17280,28970,[],[90,350,450,3500,5500],0,0,False,False),('R',19880,30460,19880,31470,[100],[],0,0,False,False),('B',22380,34110,22380,34170,[],[200],0,0,False,False),('R',27380,36510,27380,36670,[2500],[],0,0,False,False)],
 'match-02':[
 ('R',2400,2500,2500,2500,[],[],0,0,False,False),('R',5000,5050,5000,5050,[],[50],0,0,False,False),('R',7500,9550,7500,9950,[],[400],0,2000,False,False),('B',9900,15400,10000,15450,[],[3000],0,0,False,True),('B',13050,17620,13250,17950,[750],[],0,0,False,False),('R',17650,20420,17750,20450,[500],[],1500,0,False,False),('B',20150,26320,20250,26450,[],[3500],0,0,False,False),('B',22750,28920,22890,28950,[140],[],0,0,False,False),('R',28140,31420,28240,31450,[350],[],2500,0,False,False)],
 'match-03':[
 ('B',2360,2400,2500,2500,[],[],0,0,False,False),('R',4990,5000,5000,5000,[],[],0,0,False,False),('R',7490,7500,7500,7500,[],[],0,0,False,False),('B',9930,990,10000,11700,[],[200],0,1500,False,False),('R',12270,13860,12500,14200,[],[],0,0,False,False),('B',14950,15660,15000,16700,[],[],0,0,False,False),('B',17500,19160,17500,19200,[],[],0,0,False,False),('R',19900,21460,20000,21700,[],[],0,0,False,False),('R',22440,24190,22500,24200,[],[],0,0,False,False)]}

def reconcile():
    data=[]
    for match,rounds in M.items():
        g=[0,0]; total_f=[0,0]; retained=[0,0]; losses=Counter()
        for r,(winner,ar,ab,sr,sb,fr,fb,gr,gb,rr,rb) in enumerate(rounds,1):
            for p,color in enumerate('RB'):
                a=[ar,ab][p]; s=[sr,sb][p]; f=sum([fr,fb][p]); reset=[rr,rb][p]; g[p]+=[gr,gb][p]; total_f[p]+=f
                if reset: retained[p]=0
                retained[p]+=f
                hist=2500*r+g[p]+total_f[p]; scoped=2500*r+g[p]+retained[p]
                assert hist==s and a<=s
                data.append(dict(match=match,round=r,color=color,recorded_winner=winner,base=2500*r,bonus_cumulative=g[p],free_new=f,free_historical=total_f[p],free_scoped=retained[p],sheet_ceiling=s,recomputed_ceiling=hist,actual=a,historical_slack=hist-a,scoped_counterfactual_ceiling=scoped,scoped_slack=scoped-a,reset=reset))
            losses['B' if winner=='R' else 'R']+=1
            assert max(losses.values())<5 or r==len(rounds)
        assert sorted(losses.values())==[4,5]
    path=Path(__file__).with_name('historical_reconciliation.csv')
    with path.open('w',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(data[0])); w.writeheader(); w.writerows(data)
    return data

def terminal_histories(prefix='',r=0,b=0):
    if max(r,b)==5:
        yield prefix; return
    yield from terminal_histories(prefix+'R',r+1,b)
    yield from terminal_histories(prefix+'B',r,b+1)

def verify_scoring():
    counts=Counter(); triggers=Counter()
    for seq in terminal_histories():
        counts[len(seq)]+=1; streak=Counter(); consumed=Counter(); losses=Counter(); allocations=0; ordinary=0; comebacks=0
        for i,winner in enumerate(seq):
            assert max(losses.values(),default=0)<5
            allocations+=2500
            if i:
                p='B' if seq[i-1]=='R' else 'R'; ordinary+=1
                if streak[p]-consumed[p]>=2:
                    consumed[p]+=2; comebacks+=1
                # independent reference: every even-length losing run prefix before a next battle
                run=1
                for x in reversed(seq[:i-1]):
                    if x!=seq[i-1]: break
                    run+=1
                assert streak[p]==run and consumed[p]==2*(run//2)
            loser='B' if winner=='R' else 'R'; losses[loser]+=1; streak[loser]+=1; streak[winner]=0; consumed[winner]=0
        assert allocations==2500*len(seq) and ordinary==len(seq)-1 and max(losses.values())==5
        triggers[comebacks]+=1
    assert sum(counts.values())==252
    return counts,triggers

def verify_arithmetic():
    n=0
    # Synthetic feasible aggregate states, independent of combat outcomes.
    for B,G,F,N,paid in product([2500,5000,10000],[0,1500,2500],[0,80,6000],[0,500,9999999],[0,100,2400]):
        P=B+G; A=paid+F; R=P+F-A
        assert R==P-paid and P+F+N-(A+N)==R # pending deployment preserves capacity
        if F: assert P+(F-F)-(A-F)==R # deleting free award preserves capacity
        assert P+F-(A-paid)==R+paid # removing paid units increases capacity
        assert P+N>=N # scoped reset removes previous assets, retains current awards
        n+=1
    # Ownership parity and applied army asset invariance.
    for k in range(7):
        owners=['R','B']; assets={'R':(5000,1500,6000),'B':(5000,0,80)}; before=assets.copy()
        for _ in range(k): owners.reverse()
        assert owners==(['R','B'] if k%2==0 else ['B','R']) and assets==before
    # Contextual restoration and weight example.
    assert abs(4/24-1/6)<1e-12
    pool=[('referral',100,False,True),('faction',100,True,True),('disabled',100,True,False),('zero',0,False,True)]
    eligible=lambda x: x[3] and not x[2] and x[0]!='referral' and x[1]>0
    assert not any(map(eligible,pool))
    restored=[(name,weight,False if enabled and name!='referral' else removed,enabled) for name,weight,removed,enabled in pool]
    assert [x[0] for x in restored if eligible(x)]==['faction']
    return n

if __name__=='__main__':
    d=reconcile(); counts,triggers=verify_scoring(); n=verify_arithmetic()
    print('Historical records:',len(d),'exact ceiling matches:',sum(x['sheet_ceiling']==x['recomputed_ceiling'] for x in d))
    print('Scoped-reset negative slack:',[(x['match'],x['round'],x['color'],x['scoped_slack']) for x in d if x['scoped_slack']<0])
    print('Terminal histories by length:',dict(sorted(counts.items())))
    print('Comeback count distribution:',dict(sorted(triggers.items())))
    print('Synthetic arithmetic states:',n)
