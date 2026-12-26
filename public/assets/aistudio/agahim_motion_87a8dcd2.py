import cv2, numpy as np, subprocess, glob
from PIL import Image, ImageDraw, ImageFont
W,H,FPS=1920,1080,30
CW,CH,CX,CY=1680,747,120,262
V=glob.glob('/mnt/user-data/uploads/*.mp4')[0]
FD='/home/claude/package/fonts/ttf/Vazirmatn-'
font=lambda w,s:ImageFont.truetype(FD+w+'.ttf',s,layout_engine=ImageFont.Layout.RAQM)
ease=lambda t:(lambda x:x*x*(3-2*x))(min(max(t,0),1))

def frames(start,dur):
    n=int(round(dur*FPS))
    raw=subprocess.run(['ffmpeg','-v','error','-ss',str(start),'-i',V,'-t',str(dur+0.5),
        '-vf','fps=30,crop=1376:612:0:124','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True,check=True).stdout
    a=np.frombuffer(raw,np.uint8).reshape(-1,612,1376,3)
    return a[:n]

# background
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
def glow(x,y,r,col): return np.exp(-(((xx-x)**2+(yy-y)**2)/r**2))[...,None]*np.array(col,np.float32)
BG=np.clip(np.array([9,16,40],np.float32)+glow(1650,80,700,(10,50,130))+glow(150,1000,650,(0,55,80)),0,255).astype(np.uint8)

def text(s,f,fill=(255,255,255),pad=20):
    b=f.getbbox(s,direction='rtl',language='fa')
    im=Image.new('RGBA',(b[2]-b[0]+2*pad,b[3]-b[1]+2*pad))
    ImageDraw.Draw(im).text((pad-b[0],pad-b[1]),s,font=f,fill=fill,direction='rtl',language='fa')
    return im
def put(cv,im,cx,cy,a=1):
    if a<=0: return
    if a<1:
        im=im.copy(); im.putalpha(im.getchannel('A').point(lambda v:int(v*a)))
    cv.alpha_composite(im,(int(cx-im.width/2),int(cy-im.height/2)))

def card(src,z,fx,fy):
    vw,vh=1376/z,612/z
    x=min(max(fx-vw/2,0),1376-vw); y=min(max(fy-vh/2,0),612-vh)
    s=CW/vw
    M=np.float32([[s,0,-x*s],[0,s,-y*s]])
    return cv2.warpAffine(src,M,(CW,CH),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)

mask=Image.new('L',(CW,CH),0); ImageDraw.Draw(mask).rounded_rectangle((0,0,CW-1,CH-1),26,fill=255)
sh=np.zeros((H,W),np.uint8); cv2.rectangle(sh,(CX,CY+24),(CX+CW,CY+CH+24),150,-1)
sh=cv2.GaussianBlur(sh,(0,0),28)
SHADOW=Image.new('RGBA',(W,H),(0,0,0,0)); SHADOW.putalpha(Image.fromarray(sh))

# (source start, title, subtitle, focus x, focus y, max zoom)
SCENES=[
 (22.3,'ثبت برگ تشخیص، ساده و مرحله‌به‌مرحله','ارقام مالیاتی را یک‌جا وارد کنید',900,210,1.55),
 (38.3,'مهلت‌های اعتراض پیش چشم شماست','وضعیت برگ را انتخاب کنید و قدم بعدی را ببینید',1040,270,1.45),
 (82.0,'محاسبه بدهی مالیاتی','اصل مالیات، کسورات و جمع بدهی در یک صفحه',300,200,1.6),
 (118.3,'مسیر پرونده در یک نگاه','از برگ تشخیص تا برگ قطعی',690,215,1.14),
 (127.2,'ارجاع پرونده به متخصص مالیاتی','لایحه‌نویسی، حضور در هیأت یا واگذاری کامل',690,300,1.25),
]
INTRO,DUR,OUTRO=3.0,4.6,4.0

dash=frames(142,0.2)[0].copy()
dash[10:48,1070:1260]=cv2.GaussianBlur(dash[10:48,1070:1260],(0,0),7)  # hide person's name
dim=(cv2.resize(dash[:, 144:1232],(W,H)).astype(np.float32))
dim=cv2.GaussianBlur(dim,(0,0),6)*0.16+BG*0.84
dim=dim.astype(np.uint8)

out='/mnt/user-data/outputs/agahim-hero-30s.mp4'
p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','30','-i','-',
 '-c:v','libx264','-preset','medium','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart','-an',out],stdin=subprocess.PIPE)
def emit(cv): p.stdin.write(cv.convert('RGB').tobytes())

brand=text('آگاهیم',font('Black',190))
tag=text('سامانه مدیریت تعهدات مالیاتی',font('Medium',62),(170,205,255))
for i in range(int(INTRO*FPS)):
    t=i/FPS; cv=Image.fromarray(dim).convert('RGBA'); fo=1-ease((t-2.6)/0.4)
    a=ease(t/0.7); put(cv,brand,W/2,450+60*(1-a),a*fo)
    b=ease((t-0.6)/0.7); put(cv,tag,W/2,650+40*(1-b),b*fo)
    w=360*ease((t-0.4)/0.9)*fo
    if w>2: ImageDraw.Draw(cv).rounded_rectangle((W/2-w,574,W/2+w,582),4,fill=(34,211,238,255))
    emit(cv)

total=INTRO+DUR*len(SCENES)+OUTRO
for k,(st,title,sub,fx,fy,zm) in enumerate(SCENES):
    clip=frames(st,DUR)
    T=text(title,font('ExtraBold',68)); S=text(sub,font('Regular',38),(165,195,245))
    for i in range(int(round(DUR*FPS))):
        t=i/FPS
        inn=ease(t/0.55); outa=ease((t-(DUR-0.4))/0.4); a=inn*(1-outa)
        u=ease((t-0.9)/1.2)*(1-ease((t-(DUR-1.3))/0.9))
        z=1+(zm-1)*u
        pic=card(clip[min(i,len(clip)-1)],z,688+(fx-688)*u,306+(fy-306)*u)
        cv=Image.fromarray(BG).convert('RGBA')
        dx=int((1-inn)*260-outa*260)
        layer=Image.new('RGBA',(W,H),(0,0,0,0))
        layer.alpha_composite(SHADOW)
        c=Image.fromarray(pic).convert('RGBA'); c.putalpha(mask)
        layer.alpha_composite(c,(CX,CY))
        moved=Image.new('RGBA',(W,H),(0,0,0,0)); moved.paste(layer,(dx,0))
        if a<1: moved.putalpha(moved.getchannel('A').point(lambda v:int(v*a)))
        cv.alpha_composite(moved)
        put(cv,T,W/2,105+30*(1-inn),a); put(cv,S,W/2,200,ease((t-0.25)/0.5)*(1-outa))
        g=(INTRO+k*DUR+t)/total
        ImageDraw.Draw(cv).rectangle((int(W*(1-g)),H-8,W,H),fill=(34,211,238,255))
        emit(cv)

O1=text('تعهدات مالیاتی‌تان را مدیریت کنید',font('ExtraBold',80))
O2=text('با آگاهیم',font('Black',130),(34,211,238))
for i in range(int(OUTRO*FPS)):
    t=i/FPS; cv=Image.fromarray(dim).convert('RGBA'); fo=1-ease((t-3.6)/0.4)
    a=ease(t/0.7); put(cv,O1,W/2,440+50*(1-a),a*fo)
    b=ease((t-0.5)/0.7); put(cv,O2,W/2,640+50*(1-b),b*fo)
    emit(cv)
p.stdin.close(); assert p.wait()==0
