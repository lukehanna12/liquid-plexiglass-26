import json,pathlib,struct,hashlib,math,sys
out=pathlib.Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
f=lambda u:struct.unpack('<e',struct.pack('<H',u))[0]
h=lambda v:struct.unpack('<H',struct.pack('<e',v))[0]
f32=lambda v:struct.unpack('<f',struct.pack('<f',v))[0]
def taps(u,n):
 z=max(0,min(n-1,f32(f32(f32(u)*n)-.5)));a=math.floor(z);return a,min(a+1,n-1),math.floor((z-a)*256+.5)
cases=[];adverse=[]
for c in json.load(open('cases.json')):
 name=c['name'];w=c['width'];s=c['scissor'];a=list(struct.iter_unpack('<4H',open('replay-'+name+'-isolated.bin','rb').read()));exp=list(struct.iter_unpack('<4H',open(c['expected'],'rb').read()));dst=list(struct.iter_unpack('<4H',open(c['destination'],'rb').read())) if c['blend'] else [(0,)*4]*len(a)
 coords=list(struct.iter_unpack('<4f',open('replay-'+name+'-coords.bin','rb').read()));warp=list(struct.iter_unpack('<4f',open('replay-'+name+'-warped.bin','rb').read()));fd=list(struct.iter_unpack('<4f',open('replay-'+name+'-sampledField.bin','rb').read()));sd=list(struct.iter_unpack('<4f',open('replay-'+name+'-sampledSource.bin','rb').read()))
 srcs={}
 for key in ['source','field']:
  d=c[key];raw=bytearray(open(d['file'],'rb').read());bad=set(i//8 for i in range(0,len(raw),2) if struct.unpack_from('<H',raw,i)[0]&0x7c00==0x7c00)
  srcs[key]=(d,raw,bad)
 rows=[];full=0;blend_match=0
 for y in range(s[1],s[1]+s[3]):
  for x in range(s[0],s[0]+s[2]):
   i=y*w+x
   full+=4
   if warp[i][3]==1:
    for key,uv in [('field',coords[i][2:]),('source',warp[i][:2])]:
     d,raw,bad=srcs[key];xa,xb,kx=taps(uv[0],d['width']);ya,yb,ky=taps(uv[1],d['height'])
     for j,k in zip([ya*d['width']+xa,ya*d['width']+xb,yb*d['width']+xa,yb*d['width']+xb],[(256-kx)*(256-ky),kx*(256-ky),(256-kx)*ky,kx*ky]):
      assert not (k and j in bad),(name,key,i,j)
    assert all(math.isfinite(x) for x in [*coords[i],*warp[i],*fd[i],*sd[i]])
    rows.append(struct.pack('<4f4H',*coords[i],*a[i]))
   for k in range(4):
    got=h(f(a[i][k])+f(h(1-f(a[i][3])))*f(dst[i][k])) if c['blend'] else a[i][k]
    if not c['blend'] or got==exp[i][k]:blend_match+=1
    else:adverse.append([name,x,y,k,a[i][k],a[i][3],dst[i][k],got,exp[i][k]])
 for key,(d,raw,bad) in srcs.items():
  # Retain finite fixture copy only after proving no invalid word contributes.
  count=0
  for i in range(0,len(raw),2):
   if struct.unpack_from('<H',raw,i)[0]&0x7c00==0x7c00:struct.pack_into('<H',raw,i,0);count+=1
  fn=name+'-'+key+'.bin';(out/fn).write_bytes(raw)
  c[key]=dict(width=d['width'],height=d['height'],file=fn,excludedNonfiniteWords=count,originalSHA256=hashlib.sha256(open(d['file'],'rb').read()).hexdigest())
 data=b''.join(rows);fn=name+'-coords-expected.bin';(out/fn).write_bytes(data)
 c['records']=fn;c['activeSamples']=len(rows);c['scissorWords']=full;c['blendMatch']=blend_match
 cases.append(c)
(out/'cases.json').write_text(json.dumps(cases,indent=2)+'\n')
import base64
with (out/'cases.tsv').open('w') as f0:
 for c in cases:
  src=c['source'];field=c['field'];u=struct.unpack('<8f',base64.b64decode(c['fragment/1']))
  f0.write('\t'.join(map(str,[c['name'],src['file'],src['width'],src['height'],field['file'],field['width'],field['height'],c['records'],c['activeSamples'],*u]))+'\n')
(out/'blend-adverse.json').write_text(json.dumps(adverse,indent=2)+'\n')
print('scissor words',sum(c['scissorWords'] for c in cases),'active',sum(c['activeSamples']*4 for c in cases),'blend adverse',len(adverse))
