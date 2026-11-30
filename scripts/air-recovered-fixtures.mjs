// Deterministic authored operands for independent implementation parity, not native captures.
export const bleedCases=[
 {rows:[.9,.1,-.1,.05,.15,.8,-.02,.02,.1,.15,.7,.08],darken:[-.4,1],amount:3,height:9,blurWord:1.5,start:-4,end:0,opacity:.85},
 {rows:[.6,0,0,.1,0,.5,0,.1,0,0,.4,.1],darken:[.4,.5],amount:-4,height:3,blurWord:2.25,start:1,end:-6,opacity:.6},
 {rows:[1,0,0,0,0,1,0,0,0,0,1,0],darken:[0,1],amount:0,height:1,blurWord:0,start:-4,end:-4,opacity:0}
];
export const bleedLanes=b=>[...b.rows,b.amount,b.height,b.blurWord,b.opacity,b.start,b.end,...b.darken];
export function foregroundControls(){
 const base={displacementMatrix:[.03,.001,-.002,.02],refractionAngle:[1,0],aberrationAngle:[.6,.8],refractionAmount:-3,refractionInvHeight:.25,refractionOffset:.5,aberrationAmount:2,aberrationInvHeight:.4,aberrationOffset:-.3,edgeStart:-3,edgeEnd:2,edgeOpacityStart:.1,edgeOpacityEnd:.6,edr:1.2};
 const uniforms=[base,{...base,refractionAmount:0,aberrationAmount:0,edgeOpacityStart:0,edgeOpacityEnd:0,edr:1},{...base,refractionAngle:[0,1],aberrationAngle:[0,-1],edgeStart:2,edgeEnd:-3,edr:2}];
 const points=[];
 for(const d of [-6,-2,-.5,0,.1,.5,2])for(const fieldOpacity of [0,.0005,.1,.7,1])for(const fwidth of [.25,1.5]){
  points.push({uv:[.45+d*.023,.5+fieldOpacity*.15],normal:[.6,.8],distance:d,fwidth,fieldOpacity});
 }
 return {uniforms,points};
}
export const foregroundLanes=(p,u)=>[...p.uv,...p.normal,p.distance,p.fwidth,p.fieldOpacity,0,...u.displacementMatrix,u.refractionAmount,u.refractionInvHeight,u.refractionOffset,0,u.aberrationAmount,u.aberrationInvHeight,u.aberrationOffset,0,...u.refractionAngle,...u.aberrationAngle,u.edgeStart,u.edgeEnd,u.edgeOpacityStart,u.edgeOpacityEnd,u.edr];
