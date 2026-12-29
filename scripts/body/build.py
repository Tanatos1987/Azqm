"""One person of the living body: build.py <id> <folder with id.png and, if filmed, id.mp4> <ffmpeg>
Writes to modules/azqm-body/android/src/main/assets/body: id.webp (still), id-field.png (how far each point moves for BMI 20 and 40, and
the light on the belly), id-mask.png (outline), id.mp4 (light loop, only if filmed) and the person's entry in people.json. See README.md."""
import cv2,numpy as np,json,os,subprocess,sys
I,SRC,FF=sys.argv[1:4]; HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,'../../modules/azqm-body/android/src/main/assets/body')
J=json.load(open(os.path.join(HERE,'people.json'),encoding='utf-8')); P=J[J['people'][I]]
W,H,CX=832,1248,417.; VW,VH=720,1280; SW,OW,Y0,Y1=424,548,40,1264      # video size; source crop (Gemini's mark stays outside), wider output, rows
Y=np.arange(H); smooth=lambda a,s:cv2.GaussianBlur(a.astype(np.float32).reshape(-1,1),(1,s*6+1),s).ravel()
L,S=np.array(P['edge'],float),np.array(P['scale'],float); lm=[smooth(np.interp(Y,L[:,0],L[:,i]),14) for i in range(1,7)]; sc=[smooth(np.interp(Y,S[:,0],S[:,i]),20) for i in range(1,5)]
hem,lx,rx,hw=P['legs']; hem+=J['longer'].get(I,0); wedge=[[x,y+(J['longer'].get(I,0) if y>800 else 0)] for x,y in P['wedge']]
def field(heavy):
    s,a=sc[1 if heavy else 0],sc[3 if heavy else 2]; mx=np.zeros((H,W),np.float32); x=np.arange(W,dtype=float)
    leg=np.clip((Y-hem)/40,0,1); ls=1+((1.17 if heavy else .86)-1)*np.clip((1115-Y)/60,0,1)
    for y in range(H):
        ao,ai,bl,br,bi,bo=[l[y] for l in lm]
        tl,tr=CX+(bl-CX)*s[y],CX+(br-CX)*s[y]; til=tl-max(bl-ai,4); tol=til-(ai-ao)*a[y]; tir=tr+max(bi-br,4); tor=tir+(bo-bi)*a[y]
        m=np.interp(x,[0,tol,til,tl,CX,tr,tir,tor,W],[0,ao,ai,bl,CX,br,bi,bo,W])
        if leg[y]>0:      # each leg about its own axis
            h=hw*ls[y]; q=np.interp(x,[0,lx-hw*2.2,lx-h,lx,lx+h,CX,rx-h,rx,rx+h,rx+hw*2.2,W],[0,lx-hw*2.2,lx-hw,lx,lx+hw,CX,rx-hw,rx,rx+hw,rx+hw*2.2,W]); m=m*(1-leg[y])+q*leg[y]
        mx[y]=m
    return cv2.GaussianBlur(mx-np.arange(W,dtype=np.float32)[None],(0,0),7)
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); e=lambda cx,cy,a,b:np.exp(-(((xx-cx)/a)**2+((yy-cy)/b)**2))
light=1+P['belly']*(.34*e(400,540,95,75)-.30*e(417,662,150,26)-.18*e(270,590,40,95)-.22*e(565,590,40,95))    # soft light on a round belly, shadow under it
im=cv2.imread(f'{SRC}/{I}.png'); film=f'{SRC}/{I}.mp4'; filmed=os.path.exists(film)
A=np.float64([[1.0183,0,-60.2],[0,1.0183,.8]])                             # where the film puts a still; measured again when there is a film
first=None
if filmed:
    c=cv2.VideoCapture(film); n=int(c.get(7)); ok,first=c.read(); assert ok and first.shape[:2]==(VH,VW),first.shape
    g=lambda x:cv2.cvtColor(x,cv2.COLOR_BGR2GRAY); o=cv2.SIFT_create(4000); k1,d1=o.detectAndCompute(g(im),None); k2,d2=o.detectAndCompute(g(first),None)
    m=[a for a,b in cv2.BFMatcher().knnMatch(d1,d2,k=2) if a.distance<.7*b.distance]
    A,inl=cv2.estimateAffinePartial2D(np.float32([k1[x.queryIdx].pt for x in m]),np.float32([k2[x.trainIdx].pt for x in m]),ransacReprojThreshold=3); assert inl.sum()>45,inl.sum()
    # the few points sit mostly on the face and the shoes: fit the whole brightened person, and measure how well it lies
    lift=lambda x:cv2.GaussianBlur(np.power(g(x)/255.,.45).astype(np.float32),(0,0),2); on=np.zeros((H,W),np.uint8); on[40:1235,190:645]=1
    fit,M=cv2.findTransformECC(lift(first),lift(im),cv2.invertAffineTransform(A).astype(np.float32),cv2.MOTION_AFFINE,(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,300,1e-6),on,5)
    A=cv2.invertAffineTransform(M.astype(np.float64)); assert fit>.96,fit; print(I,'fit',round(fit,4),'film from still',A.round(3).tolist())
    drift=0
    for i in range(0,n,12):
        c.set(1,i); ok,f=c.read()
        if ok: drift=max(drift,float(cv2.absdiff(cv2.GaussianBlur(g(f),(0,0),3),cv2.GaussianBlur(g(first),(0,0),3))[1090:1250,140:580].mean()))
    print(I,'film',n,'frames, inliers',int(inl.sum()),'feet drift',round(drift,2)); assert drift<4,'the feet move or the camera moves'
s=float(np.hypot(A[0,0],A[1,0])); to=lambda a,b=cv2.BORDER_REPLICATE:cv2.warpAffine(a.astype(np.float32),A,(VW,VH),flags=cv2.INTER_CUBIC if a.ndim==3 else cv2.INTER_LINEAR,borderMode=b)
base=first if filmed else np.clip(to(im),0,255).astype(np.uint8); f1,f2,bl=to(field(False))*s,to(field(True))*s,to(light)
cx=int(round(A[0,0]*CX+A[0,2])); sx,ox=cx-SW//2,cx-OW//2; rng=float(max(abs(f1).max(),abs(f2).max())); q=lambda a,r:np.clip((a/r*.5+.5)*255,0,255)
# outline: the hand-read edges as a first guess, refined by GrabCut on a brightened picture
fill=lambda a,p,v=1:cv2.fillPoly(a,[np.int32(np.round(p))],v); g=np.zeros((H,W),np.uint8); fill(g,J['head'][I]); fill(g,[[375,235],[460,235],[470,300],[365,300]]); fill(g,P['shoulders'])
for a,b in((0,1),(4,5)): ys=np.arange(300,765); fill(g,np.r_[np.c_[lm[a][ys],ys],np.c_[lm[b][ys],ys][::-1]])
ys=np.arange(300,hem-2); fill(g,np.r_[np.c_[lm[2][ys],ys],np.c_[lm[3][ys],ys][::-1]]); fill(g,wedge,0); c=np.array(P['calf'],float)
for a in(1,3): fill(g,np.r_[c[:,[a,0]],c[::-1][:,[a+1,0]]])
for p in J['shoes']: fill(g,p)
gap=np.zeros((H,W),np.uint8)                                                # clear air between an arm and the body
for a,b in((1,2),(3,4)):
    ys=np.array([y for y in range(470,690) if lm[b][y]-lm[a][y]>5])
    if len(ys): fill(gap,np.r_[np.c_[lm[a][ys]+2,ys],np.c_[lm[b][ys]-2,ys][::-1]])
g[gap>0]=0; near=lambda a:(to(a*1.)>.5).astype(np.uint8)[Y0:Y1,sx:sx+SW]; gv,gp=near(g),near(gap); el=lambda n:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(n,n))
m=np.full(gv.shape,cv2.GC_PR_BGD,np.uint8); m[gv>0]=cv2.GC_PR_FGD; m[cv2.erode(gv,el(9))>0]=cv2.GC_FGD; m[cv2.dilate(gv,el(13))==0]=cv2.GC_BGD; m[gp>0]=cv2.GC_BGD
ys=np.arange(480,690); side=np.zeros((H,W),np.uint8); fill(side,np.r_[np.c_[lm[2][ys]+1,ys],np.c_[lm[3][ys]-1,ys][::-1]]); m[near(side)>0]=cv2.GC_FGD    # dark shirt on a dark studio: trust the hand-read edge
crop=base[Y0:Y1,sx:sx+SW]; br=(np.power(crop/255.,.45)*255).astype(np.uint8); cv2.grabCut(br,m,None,np.zeros((1,65)),np.zeros((1,65)),6,cv2.GC_INIT_WITH_MASK)
f=((m==1)|(m==3)).astype(np.uint8); f=cv2.morphologyEx(cv2.morphologyEx(f,cv2.MORPH_CLOSE,el(5)),cv2.MORPH_OPEN,el(5)); _,l,st,_=cv2.connectedComponentsWithStats(f); f=(l==1+np.argmax(st[1:,4])).astype(np.uint8)
lit=cv2.GaussianBlur(crop,(0,0),1).max(2); rows=np.zeros_like(f); rows[int(445*A[1,1]+A[1,2])-Y0:int(1095*A[1,1]+A[1,2])-Y0]=1; edge=cv2.erode(gv,el(29))==0
skin=np.zeros((H,W),np.uint8)                                               # beside bare arms and legs the studio is darker than the skin: drop it
for a,b in((0,1),(4,5)): ys=np.arange(440,765); fill(skin,np.r_[np.c_[lm[a][ys]-14*(a==0),ys],np.c_[lm[b][ys]+14*(b==5),ys][::-1]])
f[(near(skin)>0)&(rows>0)&edge&(lit<58)]=0
n,l,st,_=cv2.connectedComponentsWithStats(1-f)                              # pinholes in the clothes
for i in range(1,n):
    if st[i,4]<250 and not gp[l==i].any(): f[l==i]=1
mask=np.clip(cv2.GaussianBlur(cv2.erode(f,el(3)).astype(np.float32),(0,0),1.6)*1.15-.05,0,1)
os.makedirs(OUT,exist_ok=True); T=np.dstack([q(bl-1,.5),q(f2,rng),q(f1,rng)])[Y0:Y1,ox:ox+OW]
cv2.imwrite(f'{OUT}/{I}-field.png',cv2.resize(T,(274,612),interpolation=cv2.INTER_AREA).round().astype(np.uint8)); cv2.imwrite(f'{OUT}/{I}-mask.png',(mask*255).round().astype(np.uint8)); cv2.imwrite(f'{OUT}/{I}.webp',crop,[cv2.IMWRITE_WEBP_QUALITY,84])
if filmed: subprocess.run([FF,'-y','-loglevel','error','-i',film,'-filter_complex',f'[0:v]crop={SW}:{Y1-Y0}:{sx}:{Y0},split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1,format=yuv420p','-an','-c:v','libx264','-profile:v','main','-crf','25','-preset','slow','-movflags','+faststart',f'{OUT}/{I}.mp4'],check=True)
entry=dict(range=round(rng,2),w=OW,h=Y1-Y0,srcX=(OW-SW)//2,srcW=SW,film=filmed)
json.dump(entry,open(f'{SRC}/{I}.entry.json','w')); ids=sorted(x[:-11] for x in os.listdir(SRC) if x.endswith('.entry.json'))
json.dump({x:json.load(open(f'{SRC}/{x}.entry.json')) for x in ids},open(f'{OUT}/people.json','w',newline='\n'))
# contact sheet at BMI 20 25 30 35 40, on a dark and on a light card
yv,xv=np.mgrid[0:Y1-Y0,0:OW].astype(np.float32); ff=T[...,1]/255*2-1,T[...,2]/255*2-1
def body(k,bg):
    d=(ff[0] if k>0 else ff[1])*rng*abs(k); X=xv+d-(OW-SW)/2; c=cv2.remap(crop,X,yv,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)*(1+(T[...,0]/255-.5)*max(k,0))[...,None]; a=cv2.remap(mask,X,yv,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)[...,None]
    return np.clip(c*a+np.float32(bg)*(1-a),0,255).astype(np.uint8)
z=lambda a:cv2.resize(a,(330,737),interpolation=cv2.INTER_AREA)
cv2.imwrite(f'{SRC}/{I}-sheet.jpg',np.vstack([np.hstack([z(body(k,bg)) for k in(-1.05,-.5,0,.5,1.08)]) for bg in((27,24,23),(245,243,240))]),[1,88]); print(I,entry)
