import json,base64,struct,pathlib,hashlib,sys
root=pathlib.Path(sys.argv[1]);a=json.loads((root/'events.json').read_text())
h=lambda x:struct.unpack('<e',struct.pack('<e',x))[0]
out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
cases=[]
for enc in (list(map(int,sys.argv[3:])) if len(sys.argv)>3 else [38,50,59,73,84,97]):
 r=next(x for x in a if x['event']=='render' and x.get('enc')==enc)
 t=r['attachments'][0]['texture'];tw,th=t['width'],t['height']
 sc=next(x['rect'] for x in a if x.get('enc')==enc and x['event']=='scissor')
 assert r['attachments'][0]['load']==2 and r['attachments'][0]['clear']==[0,0,0,0]
 frames=[];srcs=[]
 for d in [x for x in a if x['event']=='geometry-binding' and x.get('enc')==enc]:
  tex=next(x for x in reversed(a) if x['seq']<d['seq'] and x.get('enc')==enc and x['event']=='texture' and x['index']==3)['texture']
  ss=next(x for x in reversed(a) if x['seq']<d['seq'] and x['event']=='snapshot' and x['texture']['id']==tex['id'])
  w=d['ranges']['bounded-shared-ranges'];v=base64.b64decode(w['vertex/1']['base64']);m=struct.unpack_from('<16f',base64.b64decode(w['vertex/2']['base64']))
  pts=[struct.unpack_from('<6f',v,i*48) for i in range(4)]
  assert d['vertexCount']==4
  target=[((m[0]*x+m[12]+1)*tw/2,(1-m[5]*y-m[13])*th/2) for x,y,_,_,u,v in pts]
  assert all(abs(x-round(x))<.00002 and abs(y-round(y))<.00002 for x,y in target)
  x0,y0=map(round,target[0]);x1,y1=map(round,target[2]);u0,v0=pts[0][4:];u1,v1=pts[2][4:]
  assert target[1][0]==target[2][0] and target[3][1]==target[2][1] and u1-u0==x1-x0 and v1-v0==y1-y0
  assert all(struct.unpack_from('<4H',v,i*48+32)==(0x3c00,)*4 or d['fragment']=='TimgA2Xhfcu_Isrc' for i in range(4))
  raw=(root/ss['file']).read_bytes()
  name=f'{enc}-source-{len(frames)}.bin';(out/name).write_bytes(raw)
  frames.append(dict(source=name,sourceSize=[tex['width'],tex['height']],sourceOrigin=[int(u0),int(v0)],targetRect=[x0,y0,x1-x0,y1-y0],operation='copy' if not frames else 'over',nativeDraw=d['seq'],nativeTexture=tex['id'],sourceSnapshot=ss['seq']))
  srcs.append(list(struct.iter_unpack('<4H',raw)))
 final=next(x for x in a if x['event']=='snapshot' and x.get('enc')==enc and x['texture']['id']==t['id'])
 actual=(root/final['file']).read_bytes();expected=list(struct.iter_unpack('<4H',actual));result=[(0,)*4]*(tw*th)
 f=lambda x:struct.unpack('<e',struct.pack('<H',x))[0]
 b=lambda x:struct.unpack('<H',struct.pack('<e',x))[0]
 for z,src in zip(frames,srcs):
  x0,y0,w,he=z['targetRect'];u0,v0=z['sourceOrigin'];sw,sh=z['sourceSize']
  for y in range(max(sc[1],y0),min(sc[1]+sc[3],y0+he)):
   for x in range(max(sc[0],x0),min(sc[0]+sc[2],x0+w)):
    u=u0+x-x0;v=v0+y-y0;assert 0<=u<sw and 0<=v<sh
    c=src[v*sw+u];i=y*tw+x
    if z['operation']=='copy':result[i]=c
    else:result[i]=tuple(b(f(k)+h(1-f(c[3]))*f(l)) for k,l in zip(c,result[i]))
 valid=[y*tw+x for y in range(sc[1],sc[1]+sc[3]) for x in range(sc[0],sc[0]+sc[2])]
 bad=sum(x!=y for i in valid for x,y in zip(result[i],expected[i]));print(enc,"residual",bad);assert bad==0,enc
 raw=b''.join(struct.pack('<4H',*result[i]) for i in valid);expectedName=f'{enc}-expected-defined.bin';(out/expectedName).write_bytes(raw)
 cases.append(dict(encoder=enc,size=[tw,th],definedRect=sc,draws=frames,expected=expectedName,definedWords=len(valid)*4,undefinedWords=(tw*th-len(valid))*4,sha256=hashlib.sha256(raw).hexdigest()))
print([(x['encoder'],x['definedWords'],x['undefinedWords']) for x in cases],sum(x['definedWords'] for x in cases))
(out/'cases.json').write_text(json.dumps(cases,indent=2)+'\n')
