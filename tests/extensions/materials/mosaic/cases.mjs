export function cases(){
 const points=[];
 for(const size of [8,10,16.1622,31.5,53,56.8455,74.5,96,157.5])
 for(const tint of [[0,0,0,1],[.5,.5,.5,1],[.2,.1,.5,1],[.3,.1,1,1],[1,.6,.1,1],[.1,.9,.2,1],[.1,.9,1,1],[1,.3,.7,1],[1,1,1,1],[.2,.3,.9,0],[.2,.3,.9,.38]])
 for(const [base,backdrop] of [[[.12,.14,.17],[1,0,0]],[[.76,.81,.88],[0,1,0]],[[.37,.22,.55],[0,0,1]],[[.2,.6,.3],[.2,.3,.5]]])
 for(const [distance,normal,edgeWidth] of [[-4,[1,0],1],[-.21,[.70710678,-.70710678],.75],[-.45,[-.70710678,.70710678],.5],[.12,[.4,.6],.33]])
 for(const gain of [0,1.4]){
  points.push({base,tint:[...tint.slice(0,3),tint[3]*.8],backdrop,size,distance,normal,edgeWidth,gain});
 }
 for(let r=0;r<=8;r++)for(let g=0;g<=8;g++)for(let b=0;b<=8;b++)
 for(const size of [10,31.5,53,74.5,96])
 for(const [base,backdrop] of [[[.12,.14,.17],[1,0,0]],[[.76,.81,.88],[0,1,0]],[[.37,.22,.55],[0,0,1]]]){
  points.push({base,backdrop,size,tint:[r/8,g/8,b/8,1],distance:-.21,normal:[.70710678,-.70710678],edgeWidth:.75,gain:0});
 }
 return points;
}
