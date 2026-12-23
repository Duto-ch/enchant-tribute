import sys
from PIL import Image
o,*K=sys.argv[1:]
ims=[]
for k in K:
    for d,s in(('raw','.full'),('flat','')): ims.append(Image.open(f'{d}/{k}{s}.png').convert('RGB'))
ph=ims[0].width<500
if ph:
    s=Image.new('RGB',(len(ims)*394,844),'#0a0')
    for i,m in enumerate(ims): s.paste(m,(i*394,0))
else:
    s=Image.new('RGB',(2*994,len(ims)//2*562),'#0a0')
    for i,m in enumerate(ims): s.paste(m.resize((990,557)),(i%2*994,i//2*562))
s.save(o)
