"""Recorta as poses do mascote de uma folha com fundo verde (chroma key) e alinha pelos pés."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage
from collections import deque
pasta=sys.argv[1]
im=np.asarray(Image.open(f'{pasta}/folha-original.jpg').convert('RGB')).astype(float)
r,g,b=im[...,0],im[...,1],im[...,2]
d=g-np.maximum(r,b)
alpha=np.clip(1-(d-20)/45,0,1)
g2=np.where(d>0, np.maximum(r,b)+np.clip(d,0,None)*(alpha*0.15), g)
rgb=np.dstack([r,g2,b]).clip(0,255)
nomes=['ensinando','espantado','preocupado','irritado','cinico']
TOP,BOT=400,1700
sol=alpha>0.3; sol[:TOP]=False; sol[BOT:]=False
centros=[248,645,1030,1366,1771]
livre=sol
dono=np.full(sol.shape,-1,np.int16); q=deque()
for k,c in enumerate(centros):
    for y0,y1,lw in ((1350,1450,90),(650,1150,70)):
        for y in range(y0,y1):
            for x in range(int(c)-lw,int(c)+lw):
                if livre[y,x] and dono[y,x]<0: dono[y,x]=k; q.append((y,x))
H0,W0=sol.shape
while q:
    y,x=q.popleft(); k=dono[y,x]
    for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)):
        yy,xx=y+dy,x+dx
        if 0<=yy<H0 and 0<=xx<W0 and livre[yy,xx] and dono[yy,xx]<0:
            dono[yy,xx]=k; q.append((yy,xx))
# Remove migalhas: cada figura fica só com a maior região conectada
for k in range(len(nomes)):
    m=dono==k
    lab,qq=ndimage.label(m)
    if qq>1:
        t=ndimage.sum(m,lab,range(1,qq+1)); maior=int(np.argmax(t))+1
        dono[m&(lab!=maior)]=-1
recs=[]
for k,n in enumerate(nomes):
    m=dono==k
    m=ndimage.binary_dilation(m,iterations=2)&(alpha>0.02)
    m&=~((dono>=0)&(dono!=k))
    ys,xs=np.where(m); recs.append((n,m,xs.min(),xs.max()))
meia=max(max(centros[k]-xmin,xmax-centros[k]) for k,(n,m,xmin,xmax) in enumerate(recs))
W=int(meia*2)+24; H=BOT-TOP
for k,(n,m,xmin,xmax) in enumerate(recs):
    canvas=np.zeros((H,W,4),np.uint8)
    off=int(round(W/2-centros[k])); xs=np.arange(xmin,xmax+1); X=xs+off
    canvas[:,X,:3]=rgb[TOP:BOT][:,xs]
    canvas[:,X,3]=(alpha[TOP:BOT][:,xs]*m[TOP:BOT][:,xs]*255).astype(np.uint8)
    Image.fromarray(canvas).save(f'{pasta}/{n}.png',optimize=True)
print('ok',W,H)
