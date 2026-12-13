export const heldCornerCode=`
fn hh(x:f32)->f32 {return unpack2x16float(pack2x16float(vec2f(x,0))).x;}
fn sat(x:f32)->f32{return clamp(x,0.,1.);}
fn mix2(a:f32,b:f32,t:f32)->f32{return fma(b,t,fma(-a,t,a));}
fn dot2(a:vec2f)->f32{return fma(a.y,a.y,a.x*a.x);}
fn rs(x:f32)->f32{if(x==0.){return 0.;}return inverseSqrt(x);}
fn corner(p:vec2f,hw:f32,hh0:f32)->vec3f{
 let k:f32=28.*1.5286649465560913;
 let q=abs(p);
 let n=max(vec2f(0), (q+vec2f(k-hw,k-hh0))*(1./k));
 let v=q+vec2f(28.-hw,28.-hh0);let px=max(v,vec2f(0));
 let ds=dot2(n);let rr=rs(ds);let r=ds*rr;let big=max(n.x,n.y);
 var u=0.;if(big>0.){u=sat(min(n.x,n.y)*(1./big));}
 let poly=fma(fma(fma(fma(-.9260540008544922,u,3.1560099124908447),u,-3.6412200927734375),u,1.268030047416687),u,.2685309946537018);
 let den=fma(-poly,(u*u)*sat(r),1.);
 let rounded=fma(ds,rr,1.)-(1./den);
 let sv=max(vec2f(0),fma(n,vec2f(1.5286649465560913),vec2f(-.5286650061607361)));
 let sq=dot2(sv);let smoothed=fma(sq*rs(sq),.6541655659675598,.3458344340324402);
 let a=rounded;let b=smoothed;
 let sign=select(-1.,1.,n.y>n.x);
 let value=mix2(a,b,sat(fma(sign,u,.5-sign)));
 let z=hh(hh(k*hh(value-1.))+min(0.,max(hh(v.x),hh(v.y))));
 let inv=rs(dot2(px));
 var na=vec2f(hh(px.x*inv),hh(px.y*inv));
 if(hh(na.x+na.y)<=0.){na=select(vec2f(0,1),vec2f(1,0),v.x>v.y);}
 na=na*select(vec2f(-1),vec2f(1),p>=vec2f(0));
 let invn=hh(rs(hh(fma(na.y,na.y,hh(na.x*na.x)))));
 return vec3f(z,na.x,na.y);
}
`;

export const heldFieldShaderV1=`
${heldCornerCode}
struct V { @builtin(position) p:vec4f, @location(0) @interpolate(linear) sdf:vec2f }
struct Params { hw:f32, blend:f32, height:f32, part:u32, generic:u32 }
@group(0) @binding(0) var<uniform> u:Params;
@vertex fn vert(@location(0) pos:vec4f,@location(1) sdf:vec2f)->V{return V(pos,sdf);}
fn geom(p:vec2f)->vec3f{
 var g:vec3f;
 if(u.part==21u){g=corner(p,u.hw,28.);}
 else{let v=vec2f(hh(abs(p.x)-u.hw),hh(abs(p.y)-28.));g=vec3f(max(v.x,v.y),select(vec2f(0.,select(-1.,1.,p.y>=0.)),vec2f(select(-1.,1.,p.x>=0.),0.),v.x>v.y));}
 let r=vec2f(p.x,p.y*u.hw/28.);
 let ir=rs(dot2(r));let radial=vec2f(hh(r.x*ir),hh(r.y*ir));
 var n=vec2f(hh(hh(g.y*(1.-u.blend))+radial.x*u.blend),hh(hh(g.z*(1.-u.blend))+radial.y*u.blend));
 let inv=hh(rs(hh(fma(n.y,n.y,hh(n.x*n.x)))));
 n=vec2f(hh(n.x*inv),hh(n.y*inv));return vec3f(g.x,n);
}

@fragment fn profileOperands(in:V)->@location(0) vec4u{
 let g=geom(in.sdf);let depth=-g.x;let t=sat(depth/u.height);
 let z=1.-t;let v=fma(-z,z,1.);let circle=sqrt(v);
 return bitcast<vec4u>(vec4f(t,v,circle,1.-circle));
}

@fragment fn normalOperands(in:V)->@location(0) vec4u{
 let g=geom(in.sdf);let depth=-g.x;let fw=max(fwidth(depth),.0001);let reciprocal=1./fw;
 let t=sat(depth/u.height);let z=1.-t;let v=fma(-z,z,1.);let circle=sqrt(v);
 let mag=hh(1.-circle);let coverage=hh(sat(fma(u.height-depth,reciprocal,.5)));
 let out=vec4f(mag,g.y,g.z,coverage);
 let words=vec4u(pack2x16float(vec2f(out.x,0.))&65535u,pack2x16float(vec2f(out.y,0.))&65535u,pack2x16float(vec2f(out.z,0.))&65535u,pack2x16float(vec2f(out.w,0.))&65535u);
 if(u.generic==1u){return select(words,vec4u(0), (words&vec4u(32767))==vec4u(0));}
 return words;
}
@fragment fn alphaOperands(in:V)->@location(0) vec4u{
 let g=geom(in.sdf);let depth=-g.x;let fw=max(fwidth(depth),.0001);let reciprocal=1./fw;
 let a=hh(select(sat(fma(depth,reciprocal,.5)),0.,depth < -5.));
 return vec4u(pack2x16float(vec2f(a,0.))&65535u,0u,0u,15360u);
}`;
