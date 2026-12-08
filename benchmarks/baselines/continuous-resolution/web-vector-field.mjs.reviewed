import {sdfFma64} from "./native-field.mjs";
// Continuous vector reference: closed line/quadratic/cubic Bézier contours.
// No raster distance field or fixed tessellation. Bounds are mathematical AABB/control-hull
// bounds with conservative floating-point padding, not interval-arithmetic certification.
// Exact filled-boundary semantics require nonintersecting contours; use outline contours,
// not stroke centerlines. Overlapping/self-intersecting paths are outside this contract.
const lerp=(a,b,t)=>[(1-t)*a[0]+t*b[0],(1-t)*a[1]+t*b[1]];
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function point(p){if(!Array.isArray(p)||p.length!==2||!Number.isFinite(p[0])||!Number.isFinite(p[1]))throw new RangeError("Finite 2D point required");}
function segment(c){if(!Array.isArray(c)||c.length<2||c.length>4)throw new RangeError("Line, quadratic or cubic controls required");c.forEach(point);}
function split(c,t=.5){
 let row=c.slice(),left=[row[0]],right=[row.at(-1)];
 while(row.length>1){row=row.slice(1).map((b,i)=>lerp(row[i],b,t));left.push(row[0]);right.push(row.at(-1));}
 return [left,right.reverse()];
}
export function evaluate(c,t){segment(c);if(!Number.isFinite(t)||t<0||t>1)throw new RangeError("Parameter outside curve");return split(c,t)[0].at(-1);}
function bounds(c,p){
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 for(const [x,y] of c){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
 const pad=64*Number.EPSILON*Math.max(Number.MIN_VALUE,Math.abs(x0),Math.abs(x1),Math.abs(y0),Math.abs(y1),Math.abs(p[0]),Math.abs(p[1]));
 return Math.max(0,Math.hypot(Math.max(x0-p[0],0,p[0]-x1),Math.max(y0-p[1],0,p[1]-y1))-pad);
}
function closestLine(c,p){
 const [a,b]=c,dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
 const t=len===0?0:Math.max(0,Math.min(1,((p[0]-a[0])*(dx/len)+(p[1]-a[1])*(dy/len))/len));
 return {t,point:lerp(a,b,t)};
}
// Stationary points of squared distance are roots of B(t) dot B'(t).
// A degree-n Bezier has a degree-(2n-1) stationary polynomial. Isolate
// sign-changing roots between derivative roots, retaining all derivative
// roots as harmless additional curve candidates (including repeated roots).
// The existing control-hull distance bound still independently guards the
// result. No flattened curves or sampled optical fields are introduced.
function polynomialCandidates(coefficients){
 const c=coefficients.slice();while(c.length>1&&c.at(-1)===0)c.pop();
 const scale=Math.max(...c.map(Math.abs));
 if(!(scale>0)||!Number.isFinite(scale)||c.length===1)return [];
 for(let i=0;i<c.length;i++)c[i]/=scale;
 if(c.length===2){const t=-c[0]/c[1];return t>0&&t<1?[t]:[];}
 const critical=polynomialCandidates(c.slice(1).map((v,i)=>v*(i+1)));
 const knots=[0,...critical,1],roots=critical.slice();
 const value=t=>{let v=c.at(-1);for(let i=c.length-2;i>=0;i--)v=v*t+c[i];return v;};
 for(let i=1;i<knots.length;i++){
  let lo=knots[i-1],hi=knots[i],a=value(lo),b=value(hi);
  if(a===0||b===0||Math.sign(a)===Math.sign(b))continue;
  for(let j=0;j<64;j++){
   const mid=(lo+hi)*.5;if(mid===lo||mid===hi)break;
   const m=value(mid);if(m===0){lo=hi=mid;break;}
   if(Math.sign(m)===Math.sign(a)){lo=mid;a=m;}else hi=mid;
  }
  roots.push((lo+hi)*.5);
 }
 return [...new Set(roots.filter(t=>t>0&&t<1))].sort((a,b)=>a-b);
}
function stationaryCandidates(local){
 const n=local.length-1,extent=Math.max(...local.flat().map(Math.abs));
 if(!(extent>0)||!Number.isFinite(extent))return [];
 const a=local.map(p=>p.map(x=>x/extent)),coeff=[a[0]];
 coeff.push(a[1].map((v,k)=>n*(v-a[0][k])));
 if(n>=2)coeff.push(a[2].map((v,k)=>(n===2?1:3)*(v-2*a[1][k]+a[0][k])));
 if(n===3)coeff.push(a[3].map((v,k)=>v-3*a[2][k]+3*a[1][k]-a[0][k]));
 const dot=Array(2*n).fill(0);
 for(let i=0;i<=n;i++)for(let j=1;j<=n;j++)dot[i+j-1]+=j*(coeff[i][0]*coeff[j][0]+coeff[i][1]*coeff[j][1]);
 return polynomialCandidates(dot);
}
function curveTangent(c,t){
 if(!(t>0&&t<1)||c.length===2)return null;
 const n=c.length-1,d=c.slice(1).map((p,i)=>p.map((v,k)=>n*(v-c[i][k])));
 const tangent=split(d,t)[0].at(-1),length=Math.hypot(...tangent);
 return length>0&&Number.isFinite(length)?tangent.map(v=>v/length):null;
}
export function closestCurve(c,p,{tolerance=1e-6,maxNodes=200000}={}){
 segment(c);point(p);
 if(!Number.isFinite(tolerance)||tolerance<=0||!Number.isSafeInteger(maxNodes)||maxNodes<1)throw new RangeError("Invalid distance budget");
 // Translate to query-local coordinates to avoid large world origins in the solver.
 const local=c.map(a=>[a[0]-p[0],a[1]-p[1]]),origin=[0,0];
 const shift=a=>[a[0]+p[0],a[1]+p[1]];
 if(c.length===2){const a=closestLine(local,origin),d=Math.hypot(...a.point);return {...a,point:shift(a.point),offset:a.point,distance:d,lower:d,upper:d,converged:true,nodes:1};}
 let best={distance:Infinity,t:0,point:local[0]},nodes=0,stack=[{c:local,a:0,b:1,lower:bounds(local,origin)}],discarded=Infinity;
 function candidate(q,t){const d=Math.hypot(...q);if(d<best.distance)best={distance:d,t,point:q};}
 candidate(local[0],0);candidate(local.at(-1),1);
 for(const t of stationaryCandidates(local))candidate(split(local,t)[0].at(-1),t);
 while(stack.length&&nodes<maxNodes){
  const n=stack.pop();nodes++;
  if(n.lower>=best.distance-Math.min(tolerance,best.distance/8)){discarded=Math.min(discarded,n.lower);continue;}
  const m=(n.a+n.b)/2;
  if(m===n.a||m===n.b){discarded=Math.min(discarded,n.lower);continue;}
  const [l,r]=split(n.c);candidate(l.at(-1),m);
  const children=[{c:l,a:n.a,b:m,lower:bounds(l,origin)},{c:r,a:m,b:n.b,lower:bounds(r,origin)}].sort((a,b)=>b.lower-a.lower);
  stack.push(...children);
 }
 const lower=Math.min(best.distance,discarded,...stack.map(n=>n.lower));
 return {...best,point:shift(best.point),offset:best.point,lower,upper:best.distance,converged:best.distance-lower<=tolerance,nodes};
}
// Split at roots of y'(t). A monotone interval can contain at most one
// half-open upward/downward crossing. Horizontal extrema cancel by construction.
function extremaY(c){
 const ys=c.map(a=>a[1]),d=ys.slice(1).map((y,i)=>y-ys[i]);
 const magnitude=Math.max(...d.map(Math.abs));if(magnitude===0)return [];
 const z=d.map(x=>x/magnitude);let roots=[];
 if(z.length===2){const a=z[1]-z[0];if(a!==0)roots=[-z[0]/a];}
 if(z.length===3){
  const a=z[0]-2*z[1]+z[2],b=2*(z[1]-z[0]),cc=z[0];
  if(a===0){if(b!==0)roots=[-cc/b];}
  else {const disc=b*b-4*a*cc;if(disc>=0){const q=-.5*(b+(b>=0?1:-1)*Math.sqrt(disc));roots=q===0?[-b/(2*a)]:[q/a,cc/q];}}
 }
 return [...new Set(roots.filter(t=>t>0&&t<1))].sort((a,b)=>a-b);
}
function crossing(c,p){
 const local=c.map(a=>[a[0]-p[0],a[1]-p[1]]);
 const ts=[0,...extremaY(local),1];let winding=0,uncertain=false;
 const eps=128*Number.EPSILON*Math.max(Number.MIN_VALUE,...local.flat().map(Math.abs));
 for(let i=1;i<ts.length;i++){
  let lo=ts[i-1],hi=ts[i],a=evaluate(local,lo)[1],b=evaluate(local,hi)[1];
  const dir=a<=0&&b>0?1:b<=0&&a>0?-1:0;if(!dir)continue;
  for(let j=0;j<64;j++){const m=(lo+hi)/2;if(m===lo||m===hi)break;
   const y=evaluate(local,m)[1];if((y<=0)===(dir===1))lo=m;else hi=m;}
  const x=evaluate(local,(lo+hi)/2)[0];
  if(Math.abs(x)<=eps)uncertain=true;else if(x>0)winding+=dir;
 }
 return {winding,uncertain};
}
function signedArea(c){
 const origin=c[0][0],g=Math.sqrt(3/5)/2;
 // Only orientation is used. Normalize extreme coordinate magnitudes before products.
 const extent=c.reduce((m,s)=>s.reduce((m,q)=>Math.max(m,Math.abs(q[0]-origin[0]),Math.abs(q[1]-origin[1])),m),0);
 if(!Number.isFinite(extent))return NaN;
 const unit=extent>1e100||extent<1e-100&&extent>0?extent:1;
 const nodes=[.5-g,.5,.5+g],weights=[5/18,4/9,5/18];
 let area=0;
 for(const s of c){
  const a=s.map(q=>[(q[0]-origin[0])/unit,(q[1]-origin[1])/unit]),n=a.length-1;
  const derivative=a.slice(1).map((q,i)=>[(q[0]-a[i][0])*n,(q[1]-a[i][1])*n]);
  for(let i=0;i<3;i++){
   const q=evaluate(a,nodes[i]),d=derivative.length===1?derivative[0]:evaluate(derivative,nodes[i]);
   area+=weights[i]*(q[0]*d[1]-q[1]*d[0]);
  }
 }
 return area/2;
}
const preparedTopology=new WeakMap();
function classifyTopology(contours,fillRule){
 const active=[];
 for(let i=0;i<contours.length;i++){
  const c=contours[i];let outsideWinding=0,classificationUncertain=false;
  for(let j=0;j<contours.length;j++)if(i!==j)for(const s of contours[j]){
   const w=crossing(s,c[0][0]);outsideWinding+=w.winding;classificationUncertain||=w.uncertain;
  }
  const orientation=Math.sign(signedArea(c));
  if(!orientation||classificationUncertain)throw new RangeError("Degenerate or unresolved contour nesting");
  active.push(fillRule==="evenodd"||(outsideWinding===0)!==(outsideWinding+orientation===0));
 }
 return active;
}
export function contourField(contours,p,{tolerance=1e-6,fillRule="nonzero",maxNodes=200000}={}){
 point(p);
 if(!Array.isArray(contours)||!contours.length||!["nonzero","evenodd"].includes(fillRule))throw new RangeError("Closed outline contours and valid fill rule required");
 let winding=0,uncertain=false,best=null,lower=Infinity,nodes=0,converged=true;
 const cached=preparedTopology.get(contours);
 if(!cached)for(const c of contours){
  if(!Array.isArray(c)||!c.length)throw new RangeError("Empty contour");
  c.forEach(segment);
  for(let i=0;i<c.length;i++)if(dist(c[i].at(-1),c[(i+1)%c.length][0])!==0)throw new RangeError("Contour is not closed");
 }
 const topology=cached?.fillRule===fillRule?cached.active:classifyTopology(contours,fillRule);
 for(let i=0;i<contours.length;i++){
  const c=contours[i],active=topology[i];
  for(const s of c){
   const w=crossing(s,p);winding+=w.winding;uncertain||=active&&w.uncertain;
   if(!active)continue;
   const a=closestCurve(s,p,{tolerance,maxNodes});nodes+=a.nodes;converged&&=a.converged;
   if(!best||a.distance<best.distance)best={...a,tangent:curveTangent(s,a.t)};lower=Math.min(lower,a.lower);
  }
 }
 if(!best)throw new RangeError("No active boundary");
 const inside=fillRule==="evenodd"?Math.abs(winding)%2===1:winding!==0;
 const signKnown=!uncertain&&lower>0;
 const signedInterval=signKnown?(inside?[-best.upper,-lower]:[lower,best.upper]):[-best.upper,best.upper];
 // At an interior smooth nearest point the normal is perpendicular to the
 // original curve tangent. Computing it from a tiny nearest-point offset
 // amplifies parameter roundoff into visible rim-light angular errors.
 // Endpoint and degenerate tangent cases retain the geometric offset.
 const sign=inside?-1:1;
 let opticalNormal=null;
 if(signKnown){
  const offset=best.offset.map(v=>-v/best.distance*sign);
  if(best.tangent){
   const n=[-best.tangent[1],best.tangent[0]],dot=n[0]*offset[0]+n[1]*offset[1];
   opticalNormal=dot===0?offset:n.map(v=>v*(dot<0?-1:1));
  }else opticalNormal=offset;
 }
 return {distance:signKnown?(inside?-best.distance:best.distance):null,signedInterval,inside:signKnown?inside:null,
  winding,converged:converged&&best.upper-lower<=tolerance,nodes,nearest:best.point,nearestOffset:best.offset,lower,upper:best.upper,
  // Nearest point alone cannot certify uniqueness at medial axes or seams.
  gradient:null,opticalNormal};
}

// Exact curve degree elevation plus monotone-y splitting; no fixed tessellation.
// Assumes simple, mutually disjoint or nested contours, not arbitrary intersections.
export function prepareVectorPath(contours,{fillRule="nonzero",tolerance=1e-4}={}){
 if(!Array.isArray(contours)||!contours.length||!["nonzero","evenodd"].includes(fillRule)||!Number.isFinite(tolerance)||tolerance<=0)throw new RangeError("Invalid path");
 for(const c of contours){
  if(!Array.isArray(c)||!c.length)throw new RangeError("Empty contour");c.forEach(segment);
  for(let i=0;i<c.length;i++)if(dist(c[i].at(-1),c[(i+1)%c.length][0])!==0)throw new RangeError("Unclosed path");
 }
 // A prepared path is a stable CPU/GPU snapshot. Freeze copied controls
 // rather than letting external mutations alter one backend only.
 contours=Object.freeze(contours.map(c=>Object.freeze(c.map(s=>Object.freeze(s.map(p=>Object.freeze(p.slice())))))));
 const topology=classifyTopology(contours,fillRule);
 const active=contours.filter((_,i)=>topology[i]);
 preparedTopology.set(contours,{fillRule,active:topology});
 const coords=active.flat(2),minX=Math.min(...coords.map(p=>p[0])),maxX=Math.max(...coords.map(p=>p[0])),minY=Math.min(...coords.map(p=>p[1])),maxY=Math.max(...coords.map(p=>p[1]));
 const middle=(a,b)=>Number.isFinite(a+b)?(a+b)/2:a/2+b/2;
 const origin=[middle(minX,maxX),middle(minY,maxY)],scale=Math.max(maxX-minX,maxY-minY);
 if(!Number.isFinite(scale)||scale<=0)throw new RangeError("Degenerate path scale");
 const rows=[];
 for(const c of active)for(const s of c){
  const points=s.map(p=>[(p[0]-origin[0])/scale,(p[1]-origin[1])/scale]);
  const pieces=[];let rest=points,last=0;
  for(const t of extremaY(points)){const [left,right]=split(rest,(t-last)/(1-last));pieces.push(left);rest=right;last=t;}
  pieces.push(rest);
  for(const p of pieces){
   const deg=p.length-1;let cubic=p;
   if(deg===1)cubic=[p[0],lerp(p[0],p[1],1/3),lerp(p[0],p[1],2/3),p[1]];
   if(deg===2)cubic=[p[0],lerp(p[0],p[1],2/3),lerp(p[2],p[1],2/3),p[2]];
   rows.push(...cubic.flat(),deg,0,0,0);
  }
 }
 if(!rows.length||rows.length>1024*12)throw new RangeError("Path segment budget exceeded");
 const normalizedTolerance=tolerance/scale;
 const transport=Float32Array.from(rows);
 return Object.freeze({origin:Object.freeze(origin),scale,tolerance,normalizedTolerance,gpuEligible:normalizedTolerance>=1e-5&&Math.fround(scale)>=2**-126&&[...origin,scale,normalizedTolerance].every(v=>Number.isFinite(Math.fround(v))),get curves(){return transport.slice();},contours,fillRule});
}

// Public Path compact element storage: all lanes of one command are tested
// together. The same convention is used for an explicit affine record.
const compactPathWords=v=>v.every(x=>Math.abs(x)<=32767)?v.map(Math.fround):v;
const finiteArray=(v,n)=>Array.isArray(v)&&v.length===n&&Array.from(v).every(Number.isFinite);
const affinePathPoint=([a,b,c,d,tx,ty],[x,y])=>{
 const p=[sdfFma64(c,y,sdfFma64(a,x,tx)),sdfFma64(d,y,sdfFma64(b,x,ty))];
 point(p);return p;
};
// This is a finite materialization adapter, not the continuous outline solver.
// Each supplied subpath is explicit and nonempty, with a move and close.
export function nativePublicPathElements(elements,transform=[1,0,0,1,0,0]){
 if(!Array.isArray(elements)||elements.length<3||elements.length>1024||!finiteArray(transform,6))throw new RangeError("Invalid public Path commands");
 const matrix=compactPathWords(transform),counts=[1,1,2,3,0],out=[];
 let open=false,drawn=false;
 for(const el of elements){
  if(!el||!Number.isInteger(el.kind)||el.kind<0||el.kind>4||!Array.isArray(el.points)||el.points.length!==counts[el.kind]||!Array.from(el.points).every(p=>finiteArray(p,2)))throw new RangeError("Invalid public Path element");
  if(el.kind===0){if(open)throw new RangeError("Unclosed subpath");open=true;drawn=false;}
  else if(!open)throw new RangeError("Missing public Path move");
  else if(el.kind===4){if(!drawn)throw new RangeError("Empty public Path subpath");open=false;}
  else drawn=true;
  const lanes=compactPathWords(el.points.flat()),points=[];
  for(let i=0;i<lanes.length;i+=2)points.push(affinePathPoint(matrix,[lanes[i],lanes[i+1]]));
  out.push({kind:el.kind,points});
 }
 if(open)throw new RangeError("Unclosed public Path subpath");
 return out;
}
// Separate observed near-zero storage branch. Axis-aligned and axis-swap
// optimized built-in paths are not assumed to materialize here.
function collapsedPublicPath(shape,rect,radii,transform){
 const uneven=shape.startsWith("uneven");
 if(!uneven&&((transform[1]===0&&transform[2]===0)||(transform[0]===0&&transform[3]===0)))return null;
 let [x,y,w,h]=rect;
 if(shape==="circle"){const d=Math.min(Math.abs(w),Math.abs(h));x+=(Math.abs(w)-d)/2;y+=(Math.abs(h)-d)/2;w=h=d;}
 const extra=uneven?radii:["continuous","circular"].includes(shape)?radii.slice(0,2):[];
 if([...extra,x,y,w,h].some(v=>Math.abs(v)>Math.fround(1e-5)))return null;
 const [,,,,tx,ty]=compactPathWords(transform);
 const kinds=shape==="circle"?[0,3,3,3,3,4]:shape==="rectangle"||shape.startsWith("capsule")&&Math.min(Math.abs(w),Math.abs(h))===0||["continuous","circular"].includes(shape)&&radii[0]===0&&radii[1]===0?[0,1,1,1,4]:[0,1,1,1,1,4];
 return kinds.map(kind=>({kind,points:Array.from({length:[1,1,2,3,0][kind]},()=>[tx,ty])}));
}
// Bounded 25F80 public Path control producer. Not the private glass SDF.
// Raw element order is retained, including degenerate elements.
export function nativePublicPath(shape,rect,radii=[0,0,0,0],transform=[1,0,0,1,0,0]){
 return publicPathModel(shape,rect,radii,transform,true);
}
function publicPathModel(shape,rect,radii=[0,0,0,0],transform=[1,0,0,1,0,0],nativeStorage=false){
 const kinds=["rectangle","circle","capsule","capsule-circular","continuous","circular","uneven-continuous","uneven-circular"];
 const valid=(v,n)=>Array.isArray(v)&&v.length===n&&Array.from(v).every(Number.isFinite);
 if(!kinds.includes(shape)||!valid(rect,4)||!valid(radii,4)||!valid(transform,6))throw new RangeError("Invalid public path inputs");
 if(nativeStorage){const collapsed=collapsedPublicPath(shape,rect,radii,transform);if(collapsed)return collapsed;}
 const f=Math.fround,uneven=shape.startsWith("uneven"),materialized=transform[1]!==0||transform[2]!==0;
 const continuous=["continuous","capsule","uneven-continuous"].includes(shape),capsule=shape.startsWith("capsule");
 let [ox,oy,w,h]=rect;
 if(materialized&&["continuous","circular"].includes(shape)){
  const z=compactPathWords([...rect,...radii.slice(0,2)]);[ox,oy,w,h]=z.slice(0,4);radii=z.slice(4);
 }else if(materialized&&!uneven&&shape!=="circle"){[ox,oy,w,h]=compactPathWords(rect);}
 const [a,b,c,d,tx,ty]=materialized||uneven?compactPathWords(transform):transform;
 if(![ox,oy,w,h,a,b,c,d,tx,ty].every(Number.isFinite))throw new RangeError("Public path precision exhausted");
 let x=ox+Math.min(w,0),y=oy+Math.min(h,0);w=Math.abs(w);h=Math.abs(h);
 const matrix=[a,b,c,d,tx,ty],identity=a===1&&b===0&&c===0&&d===1&&tx===0&&ty===0;
 const out=[],add=(kind,...points)=>out.push({kind,points:points.map(p=>{if(identity){point(p);return p.map(v=>v+0);}return affinePathPoint(matrix,p);})});
 const box=()=>{add(0,[x,y]);add(1,[x+w,y]);add(1,[x+w,y+h]);add(1,[x,y+h]);add(4);return out;};
 if(shape==="rectangle")return box();
 const q=.5522847498;
 if(shape==="circle"){
  let r=Math.min(w,h)/2;
  if(w>h)x=ox+(w/2-r);if(h>w)y=oy+(h/2-r);w=h=2*r;
  if(materialized){[x,y,w,h]=compactPathWords([x,y,w,h]);r=w/2;}
  add(0,[x+w,y+r]);
  for(const [cx,cy,sx,sy,rev] of [[x+w,y+h,-1,-1,false],[x,y+h,1,-1,true],[x,y,1,1,false],[x+w,y,-1,1,true]]){
   const pts=rev?[[r*(1-q),0],[0,r*(1-q)],[0,r]]:[[0,r*(1-q)],[r*(1-q),0],[r,0]];
   add(3,...pts.map(([u,v])=>[cx+sx*u,cy+sy*v]));
  }add(4);return out;
 }
 let rx,ry;
 if(uneven){
  [x,y,w,h]=[x,y,w,h].map(f);
  let r=radii.map(v=>f(Math.max(0,v)));
  if(!r.every(Number.isFinite))throw new RangeError("Public path precision exhausted");
  r=r.map((v,i)=>Math.min(v,Math.max(w/2,w-r[i^1])));
  r=r.map((v,i)=>Math.min(v,Math.max(h/2,h-r[3-i])));
  rx=ry=r;
 }else{
  const r=Math.min(w,h)/2;
  rx=Array(4).fill(capsule?r:Math.min(r,radii[0]));ry=Array(4).fill(capsule?r:Math.min(r,radii[1]));
  if(Math.min(...rx,...ry)<=0){
   if(!materialized||capsule||(radii[0]===0&&radii[1]===0))return box();
   rx=rx.map(v=>Math.max(0,v));ry=ry.map(v=>Math.max(0,v));
  }
 }
 if(![x,y,w,h,...rx,...ry].every(Number.isFinite))throw new RangeError("Public path precision exhausted");
 if([...rx,...ry].every(v=>v===0)){
  add(0,[x+w,y+h/2]);add(1,[x+w,y+h]);add(1,[x,y+h]);add(1,[x,y]);add(1,[x+w,y]);add(4);return out;
 }
 const k=f(1.528665),u=f(.96),v=f(.82);
 const axis=(r,l,adj)=>{
  if(!continuous)return [r,r*(1-q),0];
  if(r===0)return Array(7).fill(0);
  const e=Math.min(k*r,l/(r+adj)*r),t=Math.max(0,Math.min(1,(e/r-1)/(k-1)));
  return [e,r*f(u+f(f(f(1.08849)-u)*t)),r*f(v+f(f(f(.868407)-v)*t)),r*f(.631494),r*f(.372824),r*f(.16906),r*f(.0749114)];
 };
 add(0,[x+w,y+(h+ry[1]-ry[2])/2]);
 for(const [i,cx,cy,sx,sy,rev] of [[2,x+w,y+h,-1,-1,false],[3,x,y+h,1,-1,true],[0,x,y,1,1,false],[1,x+w,y,-1,1,true]]){
  const X=axis(rx[i],w,rx[i^1]),Y=axis(ry[i],h,ry[3-i]);
  const pts=continuous?[[0,Y[0]],[0,Y[1]],[0,Y[2]],[X[6],Y[3]],[X[5],Y[4]],[X[4],Y[5]],[X[3],Y[6]],[X[2],0],[X[1],0],[X[0],0]]:[[0,Y[0]],[0,Y[1]],[X[1],0],[X[0],0]];
  if(rev)pts.reverse();const p=pts.map(([u,v])=>[cx+sx*u,cy+sy*v]);add(1,p[0]);
  for(let j=1;j<p.length;j+=3)add(3,...p.slice(j,j+3));
 }add(4);return out;
}

// Convert built-in shapes to original-degree closed contours. The initial
// right-edge move is only a split/retrace of a straight edge; omit it.
export function nativePublicOutline(shape,rect,radii,transform){
 const e=publicPathModel(shape,rect,radii,transform,false);
 const rounded=e[1].kind===1&&e.length>5;
 const start=e[rounded?1:0].points[0];let last=start,curves=[];
 for(const el of e.slice(rounded?2:1)){
  const p=el.kind===4?[start]:el.points;
  if(el.kind===4||el.kind===1||el.kind===3){
   const c=[last,...p];if(c.some(v=>v[0]!==last[0]||v[1]!==last[1]))curves.push(c);
   last=c.at(-1);
  }
 }
 const area=curves.length?signedArea(curves):0;
 if(!Number.isFinite(area)||area===0)throw new RangeError("Degenerate public outline");
 return [curves];
}
