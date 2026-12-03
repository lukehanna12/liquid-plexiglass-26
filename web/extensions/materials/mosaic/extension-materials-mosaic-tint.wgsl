// Mosaic | authored extension. Site calibration f1f4fcc, not native evidence.
// Concatenate into an existing shader; these functions declare no bindings.
fn mosaic_nativeHalf1(v:f32)->f32{return unpack2x16float(pack2x16float(vec2<f32>(v,0.0))).x;}
fn mosaic_nativeHalf3(v:vec3<f32>)->vec3<f32>{return vec3<f32>(unpack2x16float(pack2x16float(v.xy)),mosaic_nativeHalf1(v.z));}
fn mosaic_clockHighlightLobe(distance:f32,aa:f32,normal:vec2<f32>,direction:vec2<f32>)->f32{
 let height=0.75;
 let t=clamp(distance/height,0.0,1.0);
 let curve=mix(select(0.0,1.0,t<1.0),1.0-t,0.7);
 let band=clamp(0.5+distance/aa,0.0,1.0)*curve*clamp(0.5+(height-distance)/aa,0.0,1.0);
 let spread=mosaic_nativeHalf1(cos(0.8726646259971648));
 let angular=clamp((mosaic_nativeHalf1(dot(normal,direction))-spread)/max(1.0-spread,0.0001),0.0,1.0);
 let a=mosaic_nativeHalf1(band*angular);
 return mosaic_nativeHalf1(a/max(mosaic_nativeHalf1(1.0+(1.0-a)*1.0),0.0001));
}
fn mosaic_clockTextVibrancy(base:vec3<f32>,signed:f32,normal:vec2<f32>,pointScale:f32,edgeWidth:f32)->vec3<f32>{
 // LP26 0f92757: native stops [-1,0,0], white/white/transparent.
 // The nonlinear timing function belongs to the coincident terminal
 // interval, not an invented finite-width fade. The browser's independent
 // glyph coverage is applied at output; do not apply a second edge mask.
 // Backdrop-aware vibrant matrix identity with RGB bias +.25.
 let gradient=mosaic_nativeHalf3(base+vec3<f32>(0.25));
 let len=max(length(normal),0.0001);
 let dist=-signed/pointScale/len;
 let aa=max(edgeWidth/pointScale/len,0.0001);
 let n=normal/len;
 let k=mosaic_clockHighlightLobe(dist,aa,n,vec2<f32>(0.7071067811865476,-0.7071067811865476));
 let f=mosaic_clockHighlightLobe(dist,aa,n,vec2<f32>(-0.7071067811865476,0.7071067811865476));
 let highlight=clamp(mosaic_nativeHalf1(k+f),0.0,1.0);
 let c=mosaic_nativeHalf3(gradient);
 let v=mosaic_nativeHalf3(vec3<f32>(
 dot(c,mosaic_nativeHalf3(vec3<f32>(1.6030999422073364,-1.3351999521255493,-0.13459999859333038)))+mosaic_nativeHalf1(1.1999999284744263),
 dot(c,mosaic_nativeHalf3(vec3<f32>(-0.3967999815940857,0.6649999618530273,-0.1348000019788742)))+mosaic_nativeHalf1(1.1999999284744263),
 dot(c,mosaic_nativeHalf3(vec3<f32>(-0.3969999849796295,-1.3349000215530396,1.8651999235153198)))+mosaic_nativeHalf1(1.1999999284744263)));
 // Opaque destination specialization of vibrant_color_matrix_sover.
 return mosaic_nativeHalf3(mix(c,clamp(v,vec3<f32>(-0.75),vec3<f32>(mosaic_nativeHalf1(1.2))),highlight));
}
const mosaic_CLOCK_W=vec3<f32>(0.2126,0.7152,0.0722);
const mosaic_CLOCK_ONE=vec3<f32>(1.0);
fn mosaic_clockTintLum(c:vec3<f32>)->f32{return dot(c,mosaic_CLOCK_W);}
fn mosaic_clockTintGamut(c:vec3<f32>,y:f32)->vec3<f32>{
 let z=c-vec3<f32>(y);var s=1.0;
 for(var i=0u;i<3u;i++){if(z[i]>0.0){s=min(s,(1.0-y)/z[i]);}else if(z[i]<0.0){s=min(s,-y/z[i]);}}
 return vec3<f32>(y)+z*clamp(s,0.0,1.0);
}
fn mosaic_clockTintChroma(c:vec3<f32>,t:vec3<f32>,a:f32)->vec3<f32>{let y=clamp(mosaic_clockTintLum(c),0.0,1.0);return mosaic_clockTintGamut(c+(t-vec3<f32>(mosaic_clockTintLum(t)))*a,y);}
fn mosaic_clockTintRecolor(c:vec3<f32>,t:vec3<f32>,a:f32)->vec3<f32>{let y=clamp(mosaic_clockTintLum(c),0.0,1.0);return mix(c,mosaic_clockTintGamut(vec3<f32>(y)+(t-vec3<f32>(mosaic_clockTintLum(t)))*min(y*2.0,1.0),y),a);}
fn mosaic_clockTintVibrant(c:vec3<f32>)->vec3<f32>{
 return clamp(mosaic_nativeHalf3(vec3<f32>(
 dot(c,mosaic_nativeHalf3(vec3<f32>(1.6030999422073364,-1.3351999521255493,-0.13459999859333038)))+mosaic_nativeHalf1(1.1999999284744263),
 dot(c,mosaic_nativeHalf3(vec3<f32>(-0.3967999815940857,0.6649999618530273,-0.1348000019788742)))+mosaic_nativeHalf1(1.1999999284744263),
 dot(c,mosaic_nativeHalf3(vec3<f32>(-0.3969999849796295,-1.3349000215530396,1.8651999235153198)))+mosaic_nativeHalf1(1.1999999284744263))),vec3<f32>(-0.75),vec3<f32>(mosaic_nativeHalf1(1.2)));
}

fn mosaic_clockTintAtten(c:vec3<f32>,density:f32,floorv:f32)->vec3<f32>{
 return c*mix(1.0,floorv,clamp(density,0.0,1.0));
}
fn mosaic_clockTintDye(c:vec3<f32>,t:vec3<f32>,a:f32,floorv:f32,power:f32)->vec3<f32>{
 return c*mix(mosaic_CLOCK_ONE,vec3<f32>(floorv)+(1.0-floorv)*pow(clamp(t,vec3<f32>(0.0),mosaic_CLOCK_ONE),vec3<f32>(power)),a);
}
fn mosaic_clockTintShapedLuma(c:vec3<f32>,targetY:f32)->vec3<f32>{
 let y=clamp(mosaic_clockTintLum(c),0.0,1.0);
 return mosaic_clockTintGamut(vec3<f32>(targetY)+(c-vec3<f32>(y))*min(1.0,targetY/max(y,.001)),targetY);
}
fn mosaic_clockTintReserve(c:vec3<f32>,v:vec3<f32>,h:f32,edgeScale:vec3<f32>)->vec3<f32>{return c+(v-c)*clamp(h,0.0,1.0)*edgeScale;}
// Authored adaptive tint fitted to Round 02 perceptual judgments.
// HSV values use the lab's normalized RGB domain, not linearized HSV.
struct mosaic_ClockTintState {
 b:vec3<f32>, c:vec3<f32>, v:vec3<f32>, t:vec3<f32>,
 opponent:vec3<f32>, blend:vec3<f32>, transmission:vec3<f32>, bias:vec3<f32>,
 h:f32, y:f32, rho:f32, mid:f32, tl:f32, value:f32, sat:f32
};
fn mosaic_clockTintCandidate(id:u32,x:mosaic_ClockTintState,edgeScale:vec3<f32>)->vec3<f32>{
 let b=x.b;let c=x.c;let v=x.v;let t=x.t;let h=x.h;let y=x.y;let rho=x.rho;let mid=x.mid;let tl=x.tl;
 let A=x.opponent;let B=x.blend;let C=x.transmission;let bias=x.bias;
 switch id {
 case 3u: {return mosaic_clockTintAtten(mosaic_clockTintReserve(A,mosaic_clockTintVibrant(A),h,edgeScale),rho,.075);}
 case 9u: {let g=mosaic_clockTintDye(b,t,1.0,.12,.75)+mosaic_clockTintAtten(A-b,rho,.20);return mosaic_clockTintReserve(g,v,h*.75,edgeScale);}
 case 11u: {return mosaic_clockTintReserve(B,v,h,edgeScale);}
 case 13u: {return mosaic_clockTintReserve(mosaic_clockTintAtten(B,rho,.055),v,h,edgeScale);}
 case 14u: {return mosaic_clockTintReserve(mosaic_clockTintAtten(B,rho*(.45+.55*mid),.055),v,h*.82,edgeScale);}
 case 15u: {return mosaic_clockTintReserve(mosaic_clockTintAtten(B,rho*(.25+.75*sqrt(1.0-y)),.04),v,h*.76,edgeScale);}
 case 16u: {return mosaic_clockTintReserve(mosaic_clockTintAtten(B,rho,.09),v,pow(h,1.8),edgeScale);}
 case 17u: {return mosaic_clockTintReserve(mosaic_clockTintAtten(B,rho,.08),mix(v,mosaic_clockTintDye(v,t,1.0,.16,1.0),.55),h*.55,edgeScale);}
 case 19u: {let g=mosaic_clockTintChroma(B,t,.08+.22*(1.0-tl));return mosaic_clockTintReserve(mosaic_clockTintAtten(g,rho,.12),v,h*.78,edgeScale);}
 case 25u: {let g=mosaic_clockTintDye(b,t,1.0,.035,1.6)+bias*mix(1.0,.11,rho);return mosaic_clockTintReserve(g,v,h*.78,edgeScale);}
 case 26u: {let g=mosaic_clockTintDye(b,t,1.0,.07,1.0)+bias*mix(1.0,.13,rho);return mosaic_clockTintReserve(g,v,min(1.0,h*1.25),edgeScale);}
 case 27u: {let g=mosaic_clockTintChroma(mosaic_clockTintDye(b,t,1.0,.09,.65)+bias*mix(1.0,.22,rho),t,.22);return mosaic_clockTintReserve(g,v,h*.72,edgeScale);}
 case 28u: {let g=mosaic_clockTintDye(b,t,1.0,.012,2.0)+bias*mix(1.0,.025,rho);return mosaic_clockTintReserve(g,v,h*h*.82,edgeScale);}
 case 29u: {let g=mosaic_clockTintDye(b,t,1.0,.14,.85)+bias*mix(1.0,.08,rho*(.52+.48*mid));return mosaic_clockTintReserve(g,v,h*.64,edgeScale);}
 case 30u: {let targetY=clamp(mosaic_clockTintLum(C),0.0,1.0)*mix(1.0,.13,rho);let g=mosaic_clockTintShapedLuma(C,targetY);return mosaic_clockTintReserve(g,v,h*.82,edgeScale);}
 // 26 softened: same body, softer highlight mixture toward 25.
 case 31u: {let g=mosaic_clockTintDye(b,t,1.0,.07,1.0)+bias*mix(1.0,.13,rho);return mosaic_clockTintReserve(g,v,mix(min(1.0,h*1.25),h*.78,.48),edgeScale);}
 // 03 structure + 09 brightness: retain 03 edge delta, re-anchor body
 // luminance to 09 without adding an extra rim.
 case 32u: {
  let body3=mosaic_clockTintAtten(A,rho,.075);
  let edge3=mosaic_clockTintAtten(mosaic_clockTintVibrant(A),rho,.075);
  let body9=mosaic_clockTintDye(b,t,1.0,.12,.75)+mosaic_clockTintAtten(A-b,rho,.20);
  let body=mosaic_clockTintShapedLuma(body3,clamp(mosaic_clockTintLum(body9),0.0,1.0));
  return body+(edge3-body3)*h*edgeScale;
 }
 default: {return mosaic_clockTintReserve(c,v,h,edgeScale);}
 }
}
// Circular hue coordinates with a continuous achromatic limit.
fn mosaic_clockTintHue(t:vec3<f32>,value:f32,sat:f32)->vec3<f32>{
 if(value-min(t.r,min(t.g,t.b))<=.000001){return vec3<f32>(0.0);}
 let h=atan2(sqrt(3.0)*(t.g-t.b),2.0*t.r-t.g-t.b)*57.2957795131;
 let angle=h+select(0.0,360.0,h<0.0);
 let deep=smoothstep(195.0,228.0,angle)*(1.0-smoothstep(275.0,310.0,angle))*smoothstep(.35,.80,sat);
 let cyan=smoothstep(145.0,173.0,angle)*(1.0-smoothstep(195.0,226.0,angle));
 let warm=smoothstep(18.0,43.0,angle)*(1.0-smoothstep(145.0,176.0,angle));
 return vec3<f32>(deep,warm,cyan)*smoothstep(.03,.20,sat);
}
// Coefficients are accumulated before optical evaluation. A candidate
// shared by adjacent knots is evaluated once; zero-weight candidates
// never execute. This avoids a combinatorial expansion of shader paths.
const mosaic_CLOCK_TINT_IDS=array<u32,17>(3u,9u,11u,13u,14u,15u,16u,17u,19u,25u,26u,27u,28u,29u,30u,31u,32u);
fn mosaic_clockTintAdd(w:ptr<function,array<f32,17>>,k:u32,regime:u32,a:f32,bg:vec3<f32>,hue:vec3<f32>,h:f32){
 if(a<=0.0){return;}
 if(regime==0u){
  switch k {
   case 0u:{(*w)[0]+=a;}
   case 1u:{(*w)[15]+=.45*a;(*w)[9]+=.35*a;(*w)[3]+=.20*a;}
   case 2u:{(*w)[3]+=.40*a;(*w)[7]+=.35*a;(*w)[14]+=.25*a;}
   case 3u:{(*w)[4]+=a;}
   default:{(*w)[6]+=.85*a;(*w)[7]+=.15*a;}
  }
  return;
 }
 if(regime==1u){
  switch k {
   case 0u:{(*w)[2]+=a;}
   case 1u:{(*w)[7]+=a;}
   case 2u:{(*w)[8]+=.40*a;(*w)[13]+=.35*a;(*w)[1]+=.25*a;}
   case 3u:{(*w)[16]+=a;}
   default:{(*w)[6]+=a;}
  }
  return;
 }
 let deep=hue.x;let warm=hue.y;let cyan=hue.z;let cool=clamp(deep+cyan,0.0,1.0);
 switch k {
  case 0u:{let f=.7*deep+.5*cyan;(*w)[5]+=a*(1.0-f);(*w)[7]+=a*f;}
  case 1u:{
   let f=.55*bg.y+.40*bg.z;
   // Small indigo was too light on light backgrounds. Protect the rim.
   let b=a*mix(1.0,.68,deep*bg.y*(1.0-h));
   (*w)[7]+=b*(1.0-f);(*w)[14]+=b*f;
  }
  case 2u:{
   let w27=clamp(warm+.5*cyan,0.0,1.0-deep);
   (*w)[1]+=a*deep;(*w)[11]+=a*w27;(*w)[10]+=a*(1.0-deep-w27);
  }
  case 3u:{
   let w26=deep*.50+(1.0-deep)*(.60*bg.y+.25*bg.z);
   let w29=deep*.30+(1.0-deep)*(.50*bg.x+.25*bg.y+.40*bg.z);
   (*w)[10]+=a*w26;(*w)[13]+=a*w29;(*w)[9]+=a*(1.0-w26-w29);
  }
  default:{
   (*w)[13]+=a*bg.y*.55;(*w)[10]+=a*bg.y*.45;
   (*w)[11]+=a*bg.x*(.45-.20*deep);(*w)[8]+=a*bg.x*.30;(*w)[1]+=a*bg.x*(.25+.20*deep);
   (*w)[9]+=a*bg.z*(1.0-cool);(*w)[12]+=a*bg.z*cool;
  }
 }
}
fn mosaic_clockTintAtScale(w:ptr<function,array<f32,17>>,k:u32,a:f32,x:mosaic_ClockTintState,bg:vec3<f32>,hue:vec3<f32>){
 if(a<=0.0){return;}
 if(x.value<=.5){
  let q=smoothstep(0.0,.5,x.value);
  mosaic_clockTintAdd(w,k,0u,a*(1.0-q),bg,hue,x.h);
  mosaic_clockTintAdd(w,k,1u,a*q,bg,hue,x.h);
 }else{
  let q=smoothstep(.5,1.0,x.value);
  mosaic_clockTintAdd(w,k,1u,a*(1.0-q),bg,hue,x.h);
  mosaic_clockTintAdd(w,k,2u,a*q,bg,hue,x.h);
 }
}
// Host-independent continuous logical probe positions (normalized rectangle).
fn mosaicProbe(i:u32)->vec2<f32>{
 return vec2<f32>(.16+.34*f32(i%3u),.20+.30*f32(i/3u));
}
fn mosaicBackdropWeights(samples:array<vec3<f32>,9>)->vec3<f32>{
 var sum=0.0;var sum2=0.0;
 for(var i=0u;i<9u;i++){
  let y=clamp(mosaic_clockTintLum(samples[i]),0.0,1.0);
  sum+=y;sum2+=y*y;
 }
 let mean=sum/9.0;let spread=sqrt(max(0.0,sum2/9.0-mean*mean));
 let mixed=smoothstep(.055,.17,spread);
 let light=smoothstep(.25,.70,mean);
 return vec3<f32>((1.0-mixed)*(1.0-light),(1.0-mixed)*light,mixed);
}
fn mosaicTint(base:vec3<f32>,untinted:vec3<f32>,signed:f32,normal:vec2<f32>,pointScale:f32,edgeWidth:f32,tint:vec4<f32>,size:f32,bg:vec3<f32>,gain:f32)->vec3<f32>{
 if(tint.a<=0.0){return untinted;}
 let t=clamp(tint.rgb,vec3<f32>(0.0),mosaic_CLOCK_ONE);
 let value=max(t.r,max(t.g,t.b));let sat=(value-min(t.r,min(t.g,t.b)))/max(value,.000001);
 // White is the neutral material, with a continuous near-white approach.
 let white=smoothstep(.85,1.0,min(t.r,min(t.g,t.b)));
 if(white>=1.0){return untinted;}
 let c=mosaic_nativeHalf3(base+vec3<f32>(.25));let v=mosaic_clockTintVibrant(c);
 let len=max(length(normal),.0001);let dist=-signed/pointScale/len;let aa=max(edgeWidth/pointScale/len,.0001);let n=normal/len;
 let h=clamp(mosaic_nativeHalf1(mosaic_clockHighlightLobe(dist,aa,n,vec2<f32>(.7071067811865476,-.7071067811865476))+mosaic_clockHighlightLobe(dist,aa,n,vec2<f32>(-.7071067811865476,.7071067811865476))),0.0,1.0);
 let tl=clamp(mosaic_clockTintLum(t),0.0,1.0);let rho=clamp(1.0-value+.22*value*(1.0-tl),0.0,1.0);
 let bias=vec3<f32>(.25)+(t-vec3<f32>(tl))*.25;let y=clamp(mosaic_clockTintLum(c),0.0,1.0);
 let x=mosaic_ClockTintState(base,c,v,t,mosaic_clockTintChroma(c,t,.5),mosaic_clockTintRecolor(c,t,.85),mosaic_clockTintChroma(base,t,.28)+bias,bias,h,y,rho,4.0*y*(1.0-y),tl,value,sat);
 let pos=clamp((size-10.0)/86.0,0.0,1.0)*4.0;
 let lo=min(u32(floor(pos)),3u);let w=smoothstep(0.0,1.0,pos-f32(lo));
 let hue=mosaic_clockTintHue(t,value,sat);
 var weights:array<f32,17>;
 mosaic_clockTintAtScale(&weights,lo,1.0-w,x,bg,hue);
 mosaic_clockTintAtScale(&weights,lo+1u,w,x,bg,hue);
 // Authored highlight-only correction; original mask and recipe weights are retained.
 let darkness=.85*(1.0-smoothstep(.10,.95,value))+.15*(1.0-smoothstep(.10,.95,tl));
 let retention=1.0-.85*darkness*smoothstep(.15,.55,clamp(mosaic_clockTintLum(base),0.0,1.0))*(1.0-.15*bg.z);
 let pigment=.18*(value-min(t.r,min(t.g,t.b)));
 let edgeScale=retention*(vec3<f32>(1.0)-pigment*(vec3<f32>(1.0)-t/max(value,.000001)));
 var q=vec3<f32>(0.0);
 for(var i=0u;i<17u;i++){
  if(weights[i]>0.0){q+=weights[i]*mosaic_clockTintCandidate(mosaic_CLOCK_TINT_IDS[i],x,edgeScale);}
 }
 // Interaction was not part of the fit. Use R2's dark-body protection.
 q=clamp(q+(.075*gain*(vec3<f32>(mix(1.0,.20,rho))+.80*h*rho*edgeScale)),vec3<f32>(-.75),vec3<f32>(1.2));
 return mix(untinted,q,clamp(tint.a,0.0,1.0)*(1.0-white));
}

// Standalone convenience path. A compositor with its own neutral result
// should call mosaicTint instead, retaining its exact neutral pixels.
fn mosaicNeutral(base:vec3<f32>,distance:f32,normal:vec2<f32>,edgeWidth:f32,gain:f32)->vec3<f32>{
 let c=mosaic_clockTextVibrancy(base,distance,normal,1.0,edgeWidth);
 if(gain>0.0){return clamp(c+vec3<f32>(.075*gain),vec3<f32>(-.75),vec3<f32>(1.2));}
 return c;
}
