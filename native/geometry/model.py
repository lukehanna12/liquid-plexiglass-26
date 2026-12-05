"""Independent public-path coordinate model (not private SDF or raster state)."""
import math,struct
def f(x):return struct.unpack('>f',struct.pack('>f',x))[0]
K=f(1.528665); A=f(1.08849); B=f(.868407); C=f(.631494); D=f(.372824); E=f(.16906); G=f(.0749114)
U=f(.96); V=f(.82)
Q=.5522847498
def model(case):
    ox,oy,w,h=case['rect'];kind=case['shape'];v=case['radii'];t=case['transform'];materialized=t[1]!=0 or t[2]!=0
    if materialized and not kind.startswith('uneven'):ox,oy,w,h=map(f,(ox,oy,w,h))
    x,y=ox,oy
    a,b,c,d,tx,ty=map(f,t) if materialized or kind.startswith('uneven') else t
    x+=min(w,0);y+=min(h,0);w=abs(w);h=abs(h)
    result=[]
    def add(k,*points):
        result.append((k,[(a*u+c*v+tx,b*u+d*v+ty) for u,v in points]))
    def rectangle():
        add(0,(x,y));add(1,(x+w,y));add(1,(x+w,y+h));add(1,(x,y+h));add(4)
    if kind=='rectangle':
        rectangle();return result
    if kind=='circle':
        r=min(w,h)/2
        if w>h:x=ox+(w/2-r)
        if h>w:y=oy+(h/2-r)
        w=h=2*r
        add(0,(x+w,y+r))
        for cx,cy,sx,sy,reverse in [(x+w,y+h,-1,-1,False),(x,y+h,1,-1,True),(x,y,1,1,False),(x+w,y,-1,1,True)]:
            pts=[(0,r*(1-Q)),(r*(1-Q),0),(r,0)]
            if reverse:pts=[(r*(1-Q),0),(0,r*(1-Q)),(0,r)]
            # Quarter beginning at vertical side for first; subsequent reversed.
            add(3,*[(cx+sx*u,cy+sy*v) for u,v in pts])
        add(4);return result
    uneven=kind.startswith('uneven');cont=kind in ('continuous','capsule','uneven-continuous')
    if uneven:
        # Uneven public producer uses edge-limited radii and narrows geometry.
        x,y,w,h=map(f,(x,y,w,h))
        r=list(map(lambda x:f(max(0,x)),v))
        def limit(i,j,L):return max(L/2,L-r[j])
        r=[min(r[i],limit(i,i^1,w)) for i in range(4)]
        r=[min(r[i],limit(i,3-i,h)) for i in range(4)]
        rx=r[:];ry=r[:]
    else:
        rad=min(w,h)/2
        rx=[min(rad,v[0])]*4;ry=[min(rad,v[1])]*4
        if kind.startswith('capsule'):rx=ry=[rad]*4
        if min(rx+ry)<=0:
            if not materialized or kind.startswith('capsule') or v[:2]==[0,0]:
                rectangle();return result
            rx=[max(0,r) for r in rx];ry=[max(0,r) for r in ry]
    if not any(rx+ry):
        add(0,(x+w,y+h/2));add(1,(x+w,y+h));add(1,(x,y+h));add(1,(x,y));add(1,(x+w,y));add(4);return result
    def axes(r,L,adj):
        ex=min(K*r,L*r/(r+adj)) if cont and r+adj else r
        if not cont:return [r,r*(1-Q),0]
        if r==0:return [0]*7
        t=max(0,min(1,(ex/r-1)/(K-1)))
        return [ex,r*(U+(A-U)*t),r*(V+(B-V)*t),r*C,r*D,r*E,r*G]
    start=(x+w,y+(h+ry[1]-ry[2])/2)
    add(0,start)
    for i,cx,cy,sx,sy,rev in [(2,x+w,y+h,-1,-1,False),(3,x,y+h,1,-1,True),(0,x,y,1,1,False),(1,x+w,y,-1,1,True)]:
        xx=axes(rx[i],w,rx[i^1]);yy=axes(ry[i],h,ry[3-i])
        if cont:
            x0,x1,x2,x3,x4,x5,x6=xx;y0,y1,y2,y3,y4,y5,y6=yy
            pts=[(0,y0),(0,y1),(0,y2),(x6,y3),(x5,y4),(x4,y5),(x3,y6),(x2,0),(x1,0),(x0,0)]
        else:
            xx0,xx1,_=xx;yy0,yy1,_=yy
            pts=[(0,yy0),(0,yy1),(xx1,0),(xx0,0)]
        if rev:pts.reverse()
        pts=[(cx+sx*u,cy+sy*v) for u,v in pts]
        add(1,pts[0])
        for j in range(1,len(pts),3):add(3,*pts[j:j+3])
    add(4)
    return result
