import json,numpy as np
from PIL import Image,ImageFilter
d=json.load(open('public/data/aegis-var.json'));M=d['methods'];n=1741
order=['gaussian','hist','garch','gjr','fhs','split','rolling','aci','dtaci']
R=np.array(d['r'])/1e4
V={L:np.array([d['levels'][L]['var'][m] for m in order])/1e4 for L in('95','99')}
B={L:np.array([[c=='1' for c in d['levels'][L]['breach'][m]] for m in order]) for L in('95','99')}
W,H=2400,1350
def cam(P,eye,tgt,f):
    z=tgt-eye;z/=np.linalg.norm(z);x=np.cross(z,[0,1,0]);x/=np.linalg.norm(x);y=np.cross(x,z)
    q=P-eye;c=np.stack([q@x,q@y,q@z],-1);ok=c[:,2]>.05
    return W/2+f*W*c[:,0]/c[:,2],H/2-f*W*c[:,1]/c[:,2],c[:,2],ok
def splat(img,P,w,eye,tgt,f):
    X,Y,Z,ok=cam(P,eye,tgt,f);X=X.astype(int);Y=Y.astype(int);ok&=(X>=0)&(X<W)&(Y>=0)&(Y<H)
    np.add.at(img,(Y[ok],X[ok]),(w/np.clip(Z,.6,9)**1.2)[ok])
SX,SY,SZ=9.,14.,2.6
px=lambda t:(t/(n-1)-.5)*SX
pz=lambda k:(k/8-.5)*SZ
def render(eye,tgt,f,dark,out):
    sheet=np.zeros((H,W));rec=np.zeros((H,W));br=np.zeros((H,W))
    for L,g in(('99',1.),('95',.45)):
        ks=np.linspace(0,8,150)
        for k in ks:
            a=int(k);b=min(a+1,8);u=k-a;y=V[L][a]*(1-u)+V[L][b]*u
            t=np.linspace(0,n-1,5200);yy=np.interp(t,np.arange(n),y)
            splat(sheet,np.stack([px(t),yy*SY,np.full_like(t,pz(k))],-1),np.full(len(t),.30*g),eye,tgt,f)
        for k in range(9):
            t=np.arange(n);splat(rec,np.stack([px(t),V[L][k]*SY,np.full(n,pz(k))],-1),np.full(n,1.6*g),eye,tgt,f)
            for i in np.where(B[L][k])[0]:
                s=np.linspace(0,1,240);y=V[L][k][i]*(1-s)+R[i]*s
                splat(br,np.stack([np.full(240,px(i)),y*SY,np.full(240,pz(k))],-1),.35+2.2*s**6,eye,tgt,f)
    fy=np.fft.fftfreq(H)[:,None];fx=np.fft.rfftfreq(W)[None]
    bl=lambda a,r:np.maximum(0,np.fft.irfft2(np.fft.rfft2(a)*np.exp(-2*np.pi**2*r*r*(fx**2+fy**2)),s=(H,W)))
    s=1-np.exp(-(sheet*.8+bl(rec,1)*2.2));b0=bl(br,1.1)*2.2;glow=bl(br,9)*5+bl(br,34)*9
    if dark:
        c=np.array([5,8,16.])[None,None]+s[...,None]*np.array([120,150,205.]);e=1-np.exp(-b0);g=1-np.exp(-glow*.35)
        c=c*(1-e[...,None]*.9)+e[...,None]*np.array([255,120,84.])+g[...,None]*np.array([190,50,30.])
    else:
        c=np.array([238,236,230.])[None,None]*(1-s[...,None]*.86)+s[...,None]*.86*np.array([12,14,20.]);e=(1-np.exp(-b0*1.6))[...,None];c=c*(1-e)+e*np.array([206,48,28.])
    Image.fromarray(np.clip(c,0,255).astype('u1')).resize((1600,900),Image.LANCZOS).save(out,quality=88)
A=np.array
render(A([-5.6,1.5,3.6]),A([-1.6,-1.1,0]),.62,True,'docs/specs/img/sheet-dark.jpg')
render(A([-5.6,1.5,3.6]),A([-1.6,-1.1,0]),.62,False,'docs/specs/img/sheet-paper.jpg')
i=43;render(A([px(i)+.75,-.55,2.7]),A([px(i)+.25,-1.15,0]),.8,True,'docs/specs/img/sheet-close.jpg')
