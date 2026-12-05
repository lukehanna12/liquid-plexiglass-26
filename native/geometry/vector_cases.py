"""Simple nested/disjoint line, quadratic and cubic outlines; no intersections."""
import json,random
def cases():
    rng=random.Random(730021)
    def shape(x,y,r,degree):
        p=[[x-r,y-r],[x+r,y-r],[x+r,y+r],[x-r,y+r]]
        if degree==1:return [[p[i],p[(i+1)%4]] for i in range(4)]
        p=[[x,y-r],[x+r,y],[x,y+r],[x-r,y]]
        k=r*(.5522847498 if degree==3 else 1)
        c=[[[x+k,y-r],[x+r,y-k]],[[x+r,y+k],[x+k,y+r]],[[x-k,y+r],[x-r,y+k]],[[x-r,y-k],[x-k,y-r]]]
        if degree==2:c=[[[x+r,y-r]],[[x+r,y+r]],[[x-r,y+r]],[[x-r,y-r]]]
        return [[p[i],*c[i],p[(i+1)%4]] for i in range(4)]
    for i in range(192):
        outer=shape(0,0,12,1+i%3);inner=shape(0,0,4,1+(i//3)%3)
        if i%2:inner=[s[::-1] for s in inner[::-1]]
        contours=[outer,inner] if i%4!=0 else [outer,shape(29,0,4,1+i%3)]
        points=[[0,0],[1,2],[7,0],[0,-8],[6,6],[15,0],[29,0],[-20,-2],[0,18]]
        scale=2.**rng.randrange(-15,16)
        a=(-1 if i%5==0 else 1)*scale;b=.25*scale;c=-.125*scale;d=1.25*scale
        tx,ty=scale*rng.uniform(-9,9),scale*rng.uniform(-9,9)
        def t(p):return [a*p[0]+c*p[1]+tx,b*p[0]+d*p[1]+ty]
        yield dict(id=i,contours=[[list(map(t,s)) for s in co] for co in contours],points=list(map(t,points)),scale=scale)
if __name__=='__main__':
    for c in cases():print(json.dumps(c,separators=(',',':')))
