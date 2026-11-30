import type {ContinuousScene,OpticalQuery,Vec2,Vec4,Field} from "./index.mjs";
export {createEvaluator,renderTile,WebGPUUnavailableError} from "./index.mjs";
export const LANES:56;
export const OUTPUT:16;
export interface QueryOptions {x:number;y:number;w:number;h:number;r:number;mode?:4|5|6|7;radii?:Vec4;amount?:number;depth?:number;sceneX?:number;sceneY?:number;blur?:Vec2;diamondStep?:Vec2|null;regular?:boolean;airBackground?:boolean;face?:Vec2;tint?:Vec4;film?:number;pointer?:Vec4;hover?:number;press?:number;rows?:readonly number[]}
export function query(options:QueryOptions):OpticalQuery;
export function pointReference(a:OpticalQuery,scene:ContinuousScene,options?:{kernel?:"box"|"diamond"|"mip-continuous"|"mip-native";lod?:number|null;field?:Field|null;precision?:"transport"|"logical"}):number[];
export function packPrefix(width:number,height:number,source:ArrayLike<number>):Float32Array;
