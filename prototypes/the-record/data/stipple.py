import numpy as np,json
from PIL import Image,ImageFilter
from scipy.spatial import cKDTree
S='public/depth/';O='prototypes/the-record/data/'
col=Image.open(S+'portrait-color.webp').convert('L');dep=Image.open(S+'portrait-depth.png').convert('L').resize(col.size,Image.LANCZOS)
box=(38,122,306,420);W=268*5;H=298*5
g=np.asarray(col.crop(box).resize((W,H),Image.LANCZOS).filter(ImageFilter.UnsharpMask(6,60,0)),float)/255
z=np.asarray(dep.crop(box).resize((W,H),Image.LANCZOS).filter(ImageFilter.GaussianBlur(2)),float)/255
mask=np.clip((z-.33)/.06,0,1)
# local contrast so the dark sweater keeps folds
blur=np.asarray(Image.fromarray((g*255).astype('u1')).filter(ImageFilter.GaussianBlur(60)),float)/255
t=np.clip(g+.3*(g-blur),0,1)**.62
yy=np.linspace(0,1,H)[:,None];fade=np.clip((1-yy)/.30,0,1)**1.2
ink=(1-t)*mask
Image.fromarray(np.dstack([(t*255),(z*255),(mask*255)]).astype('u1')).save(O+'portrait.png')
d=(.045+ink**1.35)*mask*fade
N=31338;rng=np.random.default_rng(42)
# Start evenly spaced along a Hilbert curve, so no random clumps are left for the relaxation to fix.
def hilbert(x,y,n):
    x=x.copy();y=y.copy();h=np.zeros_like(x);k=n//2
    while k:
        rx=(x&k)>0;ry=(y&k)>0;h+=k*k*((3*rx)^ry.astype(int));f=~ry
        g_=f&rx;x[g_]=n-1-x[g_];y[g_]=n-1-y[g_];x[f],y[f]=y[f].copy(),x[f].copy();k//=2
    return h
Y,X=np.nonzero(d>1e-4);o=np.argsort(hilbert(X.astype(np.int64),Y.astype(np.int64),2048));X=X[o];Y=Y[o];c=np.cumsum(d[Y,X])
i=np.searchsorted(c,(np.arange(N)+.5)/N*c[-1]);P=np.stack([X[i],Y[i]],1)+rng.random((N,2))
ys,xs=np.nonzero(d>1e-4);q=np.stack([xs,ys],1)+.5;w=d[ys,xs]
for i in range(24):
    a=cKDTree(P).query(q,workers=6)[1];s=np.bincount(a,w,N);ok=s>0
    P[ok]=np.stack([np.bincount(a,w*q[:,k],N)[ok]/s[ok] for k in(0,1)],1)
xi=np.clip(P[:,0].astype(int),0,W-1);yi=np.clip(P[:,1].astype(int),0,H-1)
# order dots left to right so they map onto time with short travel
o=np.argsort(P[:,0]);P=P[o];Z=z[yi,xi][o]
out=np.stack([(P[:,0]/W-.5)*20000,(.5-P[:,1]/H)*20000,Z*20000],1).astype('<i2');out.tofile(O+'dots.bin');print(W,H,out.shape)
