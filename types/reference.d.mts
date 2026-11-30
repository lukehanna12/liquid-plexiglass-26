import type {Vec2} from "./index.mjs";
export function clamp(x:number,a:number,b:number):number;
export function roundedBoxField(x:number,y:number,width:number,height:number,radius:number):{distance:number;gradient:Vec2|null;levelCurvature:number|null};
export function refractionEnvelope(distance:number,amount:number,height:number):{displacement:number;derivative:number|null};
export function logicalPoint(rasterX:number,rasterY:number,options?:{originX?:number;originY?:number;density?:number;magnification?:number}):{x:number;y:number;pixelWidth:number};
export function quantizedUnitUV(u:number):number;
export function boxAxisWeights(n:number,lo:number,hi:number):number[];
export function reconstructBilinear(samples:ArrayLike<number>,width:number,height:number,x:number,y:number):number;
export function integrateBox(samples:ArrayLike<number>,width:number,height:number,x0:number,x1:number,y0:number,y1:number):number;
