"""Independent encoded source generator and retained Pass 12 sampling contract."""
import math,struct,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'source-v1'))
from arithmetic import products,value,half

def tex(seed,l):
    n=32>>l
    if seed==0:
        return bytes([17+31*l,113-17*l,79+37*l,255])*(n*n)
    data=bytearray()
    for y in range(n):
        for x in range(n):
            a=255 if seed==1 else ((43+x*17+y*29+l*13+seed*31)%256)
            rgb=[(x*11+y*3+l*41+seed*23)%256,(x*5+y*19+l*37+seed*47)%256,(x*23+y*7+l*11+seed*61)%256]
            if seed==2:rgb[1:]=[0,0]
            if seed==3:rgb[0]=rgb[2]=0
            if seed==4:rgb[:2]=[0,0]
            data.extend([a*rgb[2]//255,a*rgb[1]//255,a*rgb[0]//255,a])
    return bytes(data)

def sample(ls,uv,lod=0):
    return [half(value(products(ls,*uv,lod,k,80),80,k)) for k in (2,1,0,3)]
