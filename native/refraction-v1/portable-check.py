"""Standalone portable candidate check, independent of captured native outputs."""
import argparse
import json
import math
import pathlib
import struct
import subprocess

HERE = pathlib.Path(__file__).resolve().parent

def h(x): return struct.unpack('<e', struct.pack('<e',x))[0]
def f(x): return struct.unpack('<f', struct.pack('<f',x))[0]
def word(x): return struct.unpack('<H',struct.pack('<e',x))[0]
def sat(x): return max(0,min(1,x))

def expected(row):
    d,u,v,nx,ny,a,b,c,e,ia,ii,oa,oi,start,end,op,complex_,cov=row
    n=[h(f(f(a*nx)+f(b*ny))),h(f(f(c*nx)+f(e*ny)))]
    def coord(amount,inv):
        t=sat(h(-h(d)*h(inv)))
        r=sat(h(math.sqrt(h(h(2-t)*t))))
        shift=h(h(amount)-h(r*h(amount)))
        return [shift,h(h(u)+h(n[0]*shift)),h(h(v)+h(n[1]*shift))]
    w=h(op*h(sat(f(h(d)*f(1/f(end-start))+f(-start/f(end-start)))))) if complex_ and op>0 else 0
    return list(map(word,[*coord(ia,ii),*coord(oa,oi),w]))

def rows():
    profiles=[
        (0,0,0,-8,-1,0,[1/32,0,0,1/32]),
        (1,5,0,-8,-1,0,[1/32,0,0,1/32]),
        (1,0,7,-8,-1,1,[1/32,0,0,1/32]),
        (1,5,7,-8,-1,.75,[1/32,0,0,1/32]),
        (1,-3,6,-1,-8,.5,[1/64,1/128,-1/32,1/64]),
        (1,3.125,-4.375,-10,-2,.625,[-3/128,1/64,1/32,-1/128]),
        (1,5,7,-8,-1,1,[1/32,0,0,1/32]),
        (1,5,7,-8,-1,.75,[1/32,1/128,-1/64,1/32]),
        (1,5,7,-8,-1,1,[1/32,0,0,1/32]),
    ]
    for i,(complex_,ia,oa,start,end,op,m) in enumerate(profiles):
        for y in range(4):
            for x in range(64):
                d=-16+(x+.5)/4+(.125 if i==6 else 0)
                yield [d,.375+(x+.5)/256,.4375+(y+.5)/32,*([.75,-.5] if i==7 else [1,0]),*m,ia,1/8,oa,1/16,start,end,op,complex_,0 if i==8 else sat(.5-d/.25)]

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--chromium',help='Optional local Chromium executable for portable WebGPU diagnostics')
    args=parser.parse_args()
    inp=list(rows());ref=[expected(r) for r in inp]
    module=(HERE/'coordinate-reference.mjs').as_uri()
    script=f"import fs from 'node:fs';import {{coordinateReference}} from {json.dumps(module)};const r=JSON.parse(fs.readFileSync(0,'utf8'));console.log(JSON.stringify(r.map(coordinateReference)));"
    js=json.loads(subprocess.check_output(['node','--input-type=module','-e',script],input=json.dumps(inp),text=True))
    assert js==ref, 'JS word mismatch'
    print(f'Portable Python/JS: {len(inp)} rows, {len(inp)*7} exact words')
    if args.chromium:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=args.chromium,headless=True,args=['--no-sandbox','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
            page=browser.new_page()
            page.route("http://localhost/",lambda route:route.fulfill(status=200,content_type="text/html",body="<html></html>"))
            page.goto("http://localhost/")
            result=page.evaluate('''async ({rows,shader})=>{
             const adapter=await navigator.gpu?.requestAdapter();if(!adapter)throw Error('WebGPU unavailable');
             const d=await adapter.requestDevice(),code=d.createShaderModule({code:shader});
             const info=await code.getCompilationInfo();if(info.messages.some(m=>m.type==='error'))throw Error(JSON.stringify(info.messages));
             const pipe=await d.createComputePipelineAsync({layout:'auto',compute:{module:code,entryPoint:'main'}});
             const words=new Float32Array(rows.flat()),size=rows.length*7*4;
             const a=d.createBuffer({size:words.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});
             const b=d.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
             const out=d.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
             d.queue.writeBuffer(a,0,words);const group=d.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:a}},{binding:1,resource:{buffer:b}}]});
             const enc=d.createCommandEncoder(),pass=enc.beginComputePass();pass.setPipeline(pipe);pass.setBindGroup(0,group);pass.dispatchWorkgroups(Math.ceil(rows.length/64));pass.end();enc.copyBufferToBuffer(b,0,out,0,size);d.queue.submit([enc.finish()]);await out.mapAsync(GPUMapMode.READ);const actual=Array.from(new Uint32Array(out.getMappedRange()));out.unmap();a.destroy();b.destroy();out.destroy();d.destroy();return {actual,adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter}};
            }''',{'rows':inp,'shader':(HERE/'coordinate-reference.wgsl').read_text()})
            browser.close()
        want=[x for row in ref for x in row];got=result['actual']
        mismatches=[(i,a,b) for i,(a,b) in enumerate(zip(want,got)) if a!=b]
        print(json.dumps(dict(adapter=result['adapter'],words=len(want),exact=len(want)-len(mismatches),mismatches=mismatches[:20])))
        assert len(got)==len(want) and not mismatches, 'WGSL candidate mismatch'
if __name__=='__main__':main()
