import sys
from PIL import Image,ImageChops
import numpy as np
K='title tut room altar tribute shelf bench door ghost rev menu death over win'.split()
for w in('pc','ph'):
    r=[]
    for k in K:
        a=Image.open(f'raw/{w}_{k}.full.png').convert('RGB');b=Image.open(f'flat/{w}_{k}.png').convert('RGB');d=np.asarray(ImageChops.difference(a,b)).max(2)>40;r.append(f'{k} {d.mean()*100:.2f}%')
    print(w,r)
