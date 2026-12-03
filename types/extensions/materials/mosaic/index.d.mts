export type MosaicRGB=readonly [number,number,number];
export type MosaicRGBA=readonly [number,number,number,number];
export interface MosaicPoint {
 /** Native refracted/bleed clock body, before gradient and vibrancy. */
 base:MosaicRGB;
 /** Signed logical distance (negative inside), in points/CSS px. */
 distance:number;
 normal:readonly [number,number];
 /** Logical derivative footprint (not device pixels). */
 edgeWidth:number;
 /** Actual presented font size in logical points, including live transform. */
 size:number;
 /** Normalized RGB(A) tuple, CSS rgb()/rgba() with byte RGB, or #RRGGBB/#RRGGBBAA. Omitted means opaque white. */
 tint?:MosaicRGB|MosaicRGBA|string;
 /** Authored light gain: 0 native-only; 1 rest; 1.4 hover; 1.8 press. */
 gain?:number;
 /** Normalized dark, light, mixed weights from mosaicBackdropWeights. */
 backdrop:MosaicRGB;
 /** Optional exact host neutral color including gain, for zero-alpha identity. */
 untinted?:MosaicRGB;
}
export declare const mosaicProbePositions:readonly (readonly [number,number])[];
export declare function mosaicBackdropWeights(samples:readonly MosaicRGB[]):[number,number,number];
export declare function sampleMosaicBackdrop(rect:readonly [number,number,number,number],sample:(point:[number,number],lod:number)=>MosaicRGB):[number,number,number];
export declare function evaluateMosaic(point:MosaicPoint):[number,number,number];
export declare const mosaicShaderURL:string;
export declare function loadMosaicShader():Promise<string>;
/** Structurally typed device, to avoid requiring global WebGPU declarations. */
export declare function createMosaicEvaluator(options?:{device?:unknown;shaderSource?:string}):Promise<{
 readonly adapter:{vendor:string;architecture:string;isFallbackAdapter:boolean}|null;
 evaluate(points:readonly MosaicPoint[]):Promise<[number,number,number][]>;
 dispose():void;
}>;
