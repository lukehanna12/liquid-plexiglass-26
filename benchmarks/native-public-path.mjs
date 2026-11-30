// Independent public boundary distance: polynomial stationary points on captured
// native line/cubic Bezier controls. Not the native glass optical-distance field.
const val=(p,t)=>p.reduceRight((a,b)=>a*t+b,0);
const der=p=>p.slice(1).map((a,i)=>a*(i+1));
function roots(p){
 const s=Math.max(...p.map(Math.abs));if(s===0)return [];
 p=p.map(v=>v/s);while(p.length>1&&Math.abs(p.at(-1))<1e-15)p.pop();
 if(p.length===1)return [];
 if(p.length===2){const t=-p[0]/p[1];return t>0&&t<1?[t]:[];}
 const bounds=[0,...roots(der(p)),1],out=[];
 for(const t of bounds.slice(1,-1))if(Math.abs(val(p,t))<1e-13)out.push(t);
 for(let i=1;i<bounds.length;i++){
  let a=bounds[i-1],b=bounds[i],fa=val(p,a),fb=val(p,b);
  if(fa*fb>=0)continue;
  for(let k=0;k<55;k++){const m=(a+b)/2,fm=val(p,m);if(fm===0){a=b=m;break;}if(Math.sign(fm)===Math.sign(fa)){a=m;fa=fm;}else b=m;}
  out.push((a+b)/2);
 }
 return [...new Set(out.filter(t=>t>0&&t<1))].sort((a,b)=>a-b);
}
function polynomial(c,k,r){
 const p=c.map(a=>a[k]/r);
 if(p.length===2)return [p[0],p[1]-p[0]];
 if(p.length===4)return [p[0],3*(p[1]-p[0]),3*(p[0]-2*p[1]+p[2]),-p[0]+3*p[1]-3*p[2]+p[3]];
 throw Error("Unexpected native path segment");
}
export function pathDistance(row,x,y){
 const r=row.radius,X=Math.abs(x)/r,Y=Math.abs(y)/r;
 let best=Infinity,edgeX=-Infinity;
 for(const c of row.corner){
  const px=polynomial(c,0,r),py=polynomial(c,1,r),dx=der(px),dy=der(py);
  const ax=px.slice(),ay=py.slice();ax[0]-=X;ay[0]-=Y;
  const p=Array(2*px.length-2).fill(0);
  for(let i=0;i<ax.length;i++)for(let j=0;j<dx.length;j++)p[i+j]+=ax[i]*dx[j]+ay[i]*dy[j];
  for(const t of [0,...roots(p),1])best=Math.min(best,Math.hypot(val(ax,t),val(ay,t)));
  const y0=c[0][1]/r,y1=c.at(-1)[1]/r;
  if(Y>=y0&&Y<y1){
   let a=0,b=1;for(let i=0;i<55;i++){const m=(a+b)/2;if(val(py,m)<Y)a=m;else b=m;}
   edgeX=Math.max(edgeX,val(px,(a+b)/2));
  }
 }
 return (X<edgeX&&Y<row.height/(2*r)?-best:best)*r;
}
export function measurePublicPath(evaluate,points,rows){
 const lookup=new Map(rows.map(r=>[[r.width,r.height,r.radius].join(","),r]));
 let sum=0,square=0,max=0,signMismatch=0;
 for(const p of points){
  const row=lookup.get([p.w,p.h,p.r].join(","));if(!row)throw Error("Missing native public geometry witness");
  const native=pathDistance(row,p.x,p.y),got=evaluate(p.x,p.y,p.w,p.h,p.r);
  if(!Number.isFinite(got)||!Number.isFinite(native))throw Error("Nonfinite native path comparison");
  const e=Math.abs(got-native)/p.r;sum+=e;square+=e*e;max=Math.max(max,e);
  if((got<0)!==(native<0)&&Math.abs(native)>1e-8*p.r&&Math.abs(got)>1e-8*p.r)signMismatch++;
 }
 return {points:points.length,normalizedMae:sum/points.length,normalizedRmse:Math.sqrt(square/points.length),normalizedMaxError:max,signMismatch};
}
