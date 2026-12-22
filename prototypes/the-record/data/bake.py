import json,math,glob,os
C={'frankfurt':(50.1125,8.6725),'new-york':(40.7075,-74.0110),'abu-dhabi':(24.4875,54.3575),'london':(51.5145,-0.0830),'singapore':(1.2830,103.8515),'mumbai':(18.9270,72.8230)}
def num(s):
    try: return float(str(s).split(';')[0].replace('m','').replace(',','.').strip())
    except: return None
def inside(p,P):
    c=False;j=len(P)-1
    for i in range(len(P)):
        if (P[i][1]>p[1])!=(P[j][1]>p[1]) and p[0]<(P[j][0]-P[i][0])*(p[1]-P[i][1])/(P[j][1]-P[i][1])+P[i][0]: c=not c
        j=i
    return c
os.makedirs('/Users/priyanshum/Developer/Portfolio/Portfolio/prototypes/the-record/data',exist_ok=True)
for f in glob.glob('osm/*.json'):
    n=f[4:-5];la,lo=C[n];k=math.cos(math.radians(la))*111320;B=[]
    R=900 if n=='abu-dhabi' else 650
    for e in json.load(open(f))['elements']:
        t=e.get('tags',{});rings=[e['geometry']] if e['type']=='way' else [m['geometry'] for m in e.get('members',[]) if m.get('role')=='outer' and 'geometry' in m]
        h=num(t.get('height')) or (num(t.get('building:levels')) or 0)*3.4 or None;m=num(t.get('min_height')) or (num(t.get('building:min_level')) or 0)*3.4
        for g in rings:
            P=[(round((p['lon']-lo)*k,1),round((p['lat']-la)*110950,1)) for p in g if p]
            if P and P[0]==P[-1]:P=P[:-1]
            if len(P)<3: continue
            c=(sum(x for x,_ in P)/len(P),sum(y for _,y in P)/len(P))
            if math.hypot(*c)>R: continue
            B.append(dict(P=P,h=h or 10,m=m,c=c,part='building:part' in t,known=h is not None))
    parts=[b for b in B if b['part']]
    out=[b for b in B if b['part'] or not any(inside(p['c'],b['P']) and p['h']>b['h']*.5 for p in parts)]
    out=[b for b in out if b['h']>b['m']]
    o=[[round(b['h'],1),round(b['m'],1),*[v for p in b['P'] for v in p]] for b in out]
    p=f'/Users/priyanshum/Developer/Portfolio/Portfolio/prototypes/the-record/data/{n}.json'
    json.dump({'r':R,'source':'OpenStreetMap contributors, ODbL','b':o},open(p,'w'),separators=(',',':'))
    print(n,len(o),'known h',round(100*sum(b['known'] for b in out)/len(out)),'% max',max(b['h'] for b in out),os.path.getsize(p)//1024,'KB')
