"""Material textures. Wood grain runs up the image (v), as the room's UVs expect."""
import os; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
T='/tmp/assets/tj/examples/textures/hardwood2_'; O=OUT+'/'
rng=np.random.default_rng(3)
def save(a,n,q=88): Image.fromarray(np.clip(a,0,255).astype('u1')).save(O+n,quality=q)
def blur(a,r): 
    k=np.fft.fftfreq(a.shape[0])[:,None]**2+np.fft.fftfreq(a.shape[1])[None]**2; return np.real(np.fft.ifft2(np.fft.fft2(a)*np.exp(-2*(np.pi*r)**2*k)))
def noise(n,r): a=blur(rng.normal(size=(n,n)),r); return a/a.std()
def normal(h,s):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*s; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*s; l=np.sqrt(dx**2+dy**2+1); return np.stack([-dx/l,dy/l,1/l],-1)*127.5+127.5
# Floor: the hardwood photo, toned to a worn oak.
d=np.asarray(Image.open(T+'diffuse.jpg').resize((2048,1024)).convert('RGB').rotate(90,expand=True)).astype(float)/255
l=d.mean(-1,keepdims=True); d=(l+(d-l)*.62)**1.55*np.array([.92,.80,.66]); save(d*255*.92,'floor.jpg')
b=np.asarray(Image.open(T+'bump.jpg').resize((2048,1024)).convert('L').rotate(90,expand=True)).astype(float)/255
save(normal(b,2.2),'floor_n.jpg'); save(np.repeat((.34+.30*(1-b)+.05*blur(rng.normal(size=b.shape),14)*50*.2)[...,None]*255,3,-1),'floor_r.jpg')
# One board, stretched: furniture wood.
w=Image.open(T+'diffuse.jpg').convert('RGB').resize((2048,1024)).crop((490,136,1530,256)).resize((1024,512),3).rotate(90,expand=True)
w=np.asarray(w).astype(float)/255; w=np.concatenate([w,w[:,::-1]],1); l=w.mean(-1,keepdims=True); g=(l-l.mean())*.8
save((.40+g*.8)*np.array([1,.68,.43])*255*1.18,'oak.jpg'); save((.20+g*.45)*np.array([1,.62,.42])*255*1.25,'walnut.jpg'); save(normal(blur(l[...,0],1),3),'wood_n.jpg')
n=512
save(normal(noise(n,2.2)*.10+noise(n,7)*.22+noise(n,22)*.4,.55),'wall_n.jpg')
y,x=np.mgrid[0:n,0:n]; t=2*np.pi/8
wv=np.where(((x//8+y//8)%2)==0,np.abs(np.sin(x*t/2)),np.abs(np.sin(y*t/2)))+noise(n,1)*.12; save(normal(wv,.8),'linen_n.jpg')
# Tiles, half-bond, 2 x 4 to the picture.
def tile():
    h=np.zeros((n,n)); c=np.zeros((n,n))
    for r in range(4):
        for k in range(-1,3):
            x0=k*256+(r%2)*128; m=np.minimum(np.minimum(x-x0,x0+255-x),np.minimum(y-r*128,r*128+127-y)); i=(x>=x0)&(x<x0+256)&(y>=r*128)&(y<r*128+128); h[i]=np.clip((m[i]-2)/7,0,1); c[i]=rng.uniform(-.05,.05)
    return h,c
h,c=tile(); save(normal(blur(h,1.2)+noise(n,30)*.10,2.2),'tile_n.jpg'); a=np.where(h[...,None]>.02,np.array([.86,.87,.85])+c[...,None],np.array([.52,.50,.47])); save(a*255,'tile.jpg')
v=np.abs(noise(1024,60)+.35*noise(1024,14)); v=np.exp(-v*16)*np.clip(noise(1024,90)+.6,0,1); save((.90-.30*np.clip(v,0,1)-.015*noise(1024,8))[...,None]*np.array([1,.99,.965])*255,'stone.jpg')
save(np.repeat((.30+.05*blur(rng.normal(size=(n,n)),.6)+.10*np.repeat(rng.normal(size=(1,n)),n,0)*.5)[...,None]*255,3,-1),'steel_r.jpg')
# Rug: faded kilim, 2.7 x 3.8 m.
W,H=720,1024; im=Image.new('RGB',(W,H),(134,66,50)); D=ImageDraw.Draw(im); cr,nv,oc=(205,190,160),(40,50,72),(168,122,64)
for k,(m,cl) in enumerate([(18,nv),(40,cr),(48,nv),(92,(134,66,50))]): D.rectangle((m,m,W-m,H-m),fill=cl)
for i in range(56,H-56,44): 
    for xx in (70,W-70): D.polygon([(xx,i-14),(xx+13,i+4),(xx,i+22),(xx-13,i+4)],fill=cr)
for cy in (260,512,764):
    for s,cl in ((230,nv),(190,cr),(170,(134,66,50)),(110,oc),(70,nv),(34,cr)):
        st=[(W/2+np.sign(np.cos(a))*s*max(0,1-abs(j)/6)*1.0,cy+j*s/6*.52) for a in (0,np.pi) for j in (range(-6,7) if a==0 else range(6,-7,-1))]; D.polygon(st,fill=cl)
a=np.asarray(im.filter(ImageFilter.GaussianBlur(1))).astype(float); f=rng.normal(size=(H,W)); a=a*(1+.10*f[...,None]+.05*np.sin(np.arange(H)*np.pi/2)[:,None,None])*.8+blur(rng.normal(size=(H,W)),40)[...,None]*600+14; save(a,'rug.jpg')
# Four quiet abstract prints in one sheet.
im=Image.new('RGB',(2048,512)); 
for i,(bg,sh) in enumerate([((214,204,184),[((150,60,40),(130,90,390,350)),((30,40,60),(200,260,330,470))]),((206,196,176),[((40,58,60),(110,240,400,480)),((190,130,60),(200,70,330,200))]),((190,186,172),[((70,84,92),(0,300,512,512)),((120,130,128),(0,240,512,330)),((214,150,90),(330,110,400,180))]),((220,212,196),[((60,72,54),(120,120,250,420)),((92,104,70),(250,80,380,400)),((150,80,50),(180,360,330,470))])]):
    p=Image.new('RGB',(512,512),bg); d=ImageDraw.Draw(p); [d.ellipse(b,fill=c) for c,b in sh] if i!=2 else [d.rectangle(b,fill=c) if k<2 else d.ellipse(b,fill=c) for k,(c,b) in enumerate(sh)]; im.paste(p.filter(ImageFilter.GaussianBlur(2)),(i*512,0))
a=np.asarray(im).astype(float); a*=1+.035*rng.normal(size=a.shape[:2])[...,None]; save(a,'art.jpg')
