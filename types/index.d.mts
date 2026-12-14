/** Portable logical-space renderer. Native compatibility helpers retain bounded contracts. */
export type Vec2 = readonly [number, number];
export type Vec4 = readonly [number, number, number, number];
export type RGBA = [number, number, number, number];
export type Rect = Vec4;
export type Scheme = "light" | "dark";
export type GlassStyle = "regular" | "clear" | "identity";
export type OpticalStyle = Exclude<GlassStyle, "identity">;
export type Shape = "auto" | "rectangle" | "rounded-rectangle" | "square" | "circle" | "capsule" | "path";
export type Key = string | number | bigint | boolean | symbol;
export type Backend = "auto" | "cpu" | "gpu";
export type BackendOptions = { backend?: Backend };
export interface Viewport {
  width: number;
  height: number;
  origin?: Vec2;
  density?: number;
  magnification?: number;
  samples?: number;
}
export interface ValidatedViewport extends Required<Viewport> { rate: number; pixel: number; span: Vec2 }
export interface Interaction { pointer?: Vec4; hover?: number; press?: number; fieldTolerance?: number }
export interface PrecisionPlan { readonly route: "gpu" | "cpu" | "unsupported"; readonly rate: number; readonly pixel: number; readonly budget: number; readonly gpuEstimate: number; readonly cpuEstimate: number; readonly pathTolerance: number; readonly gpuGrid: boolean }
export const TARGET: string;
export const SCOPE: string;
export const MAX_OUTPUT_PIXELS: number;
export const MAX_FINAL_SAMPLES: number;
export function validateViewport(viewport: Viewport): ValidatedViewport;
export function precisionPlan(surface: Surface, scene: Pick<ContinuousScene,"origin"|"step">, viewport: Viewport): PrecisionPlan;

export class Glass {
  constructor(options?: { style?: GlassStyle; tint?: Vec4 | null; interactive?: boolean; scheme?: Scheme });
  static readonly regular: Glass;
  static readonly clear: Glass;
  static readonly identity: Glass;
  readonly style: GlassStyle;
  readonly hasTint: boolean;
  readonly rgba: Vec4;
  readonly isInteractive: boolean;
  readonly scheme: Scheme;
  tint(rgba: Vec4 | null): Glass;
  equals(other: unknown): boolean;
  interactive(enabled?: boolean): Glass;
  appearance(scheme: Scheme): Glass;
}
export type Curve = readonly [Vec2, Vec2] | readonly [Vec2, Vec2, Vec2] | readonly [Vec2, Vec2, Vec2, Vec2];
export type Contours = readonly (readonly Curve[])[];
export interface PreparedPath {
  readonly origin: Vec2;
  readonly scale: number;
  readonly tolerance: number;
  readonly normalizedTolerance: number;
  readonly gpuEligible: boolean;
  readonly curves: Float32Array;
  readonly contours: Contours;
  readonly fillRule: "nonzero" | "evenodd";
}
export interface BlurContext { helperWidth: number; helperHeight: number; otherRadius: number; transformScale?: number; globalMipGate?: number }
export interface ResolvedBlurContext { readonly readbackAffine: Vec4; readonly preMipmapScale: number; readonly surfaceFlags: number }
export interface ResolvedBlurResult { readonly transformScale:number; readonly captureScale:number; readonly selectedSurfaceScale:number; readonly surfaceFlags:number; readonly blurWord:number }
export interface SurfaceOptions {
  rect: Rect;
  id?: Key | null;
  glass?: Glass;
  shape?: Shape;
  radii?: Vec4;
  path?: PreparedPath | null;
  union?: Key | null;
  namespace?: Key;
  unionNamespace?: Key | null;
  blurContext?: BlurContext | ResolvedBlurContext | null;
  projection?: "presentation" | "air-background";
  /** Explicit host-confirmed window activity; null/omitted retains portable positive tint. */
  windowActive?: boolean | null;
  nativeFaceBinding?: string | null;
  nativeUniformSRGB?: readonly [number,number,number] | null;
}
export interface Surface extends Readonly<Required<Omit<SurfaceOptions,"nativeFaceBinding"|"nativeUniformSRGB"|"windowActive">>> {
  readonly windowActive?: boolean;
  readonly nativeFaceBinding?: string;
  readonly nativeUniformSRGB?: readonly [number,number,number];
  readonly geometry: Readonly<{ shape:Exclude<Shape,"path"|"auto">;minDimension:number;layer:number;backdrop:string;content:string;material:OpticalStyle;source:string;geometryScope:string;radius: number; radii: Vec4; cornerLanes: Vec4; renderMode: number; nativeMode: number; width: number; height: number }>;
}
export function glassEffect(options: SurfaceOptions): Surface;
export function defaultGlassEffect(options: SurfaceOptions): Surface;
export const DefaultGlassEffectShape: Readonly<{ role: "fill"; layoutDirectionBehavior: "fixed"; sizeThatFits(proposal?: readonly [number|null,number|null]): Vec2; path(rect: Rect): Surface }>;
export function glassEffectID(surface: Surface,id: Key|null,namespace?: Key): Surface;
export function glassEffectUnion(surface: Surface,union: Key|null,namespace?: Key): Surface;
export type Transition = "matchedGeometry"|"materialize"|"identity";
export const GlassEffectTransition: Readonly<Record<Transition,Transition>>;
export function glassEffectPresence(surface:Surface,t:number,options?:{appearing?:boolean;style?:"matchedGeometry"|"materialize"|"identity"}):{surface:Surface;opacity:number};
export function nativeMaterializationPose(surface:Surface,progress:number,geometryProgress?:number):Readonly<{surface:Surface;opacity:number;contentBlurRadius:number;foreground:Readonly<{aberrationAmount:number;aberrationAngle:number;refractionHeight:number;refractionOffset:number;edgeOpacityEnd:number}>;scalars:ContainerFilterScalars&Readonly<{faceOpacity:number;outerOpacity:number;outerStart:number;outerEnd:number;bleedStart:number;holdingWhite:number;blurOpacities:readonly number[];blurDistances:readonly number[]}>}>;
export function resolveMaterializationFilter(surface:Surface,progress:number,template:Uint8Array,inputs:ResolvedFilterInputs,geometryProgress?:number):{pose:ReturnType<typeof nativeMaterializationPose>;binding:ReturnType<typeof resolveNativeFilter>};
export function glassEffectTransition(from: Surface,to: Surface,t: number,style?: Transition): {surface: Surface; opacity: number};
export function glassButtonStyle(prominent?: boolean|Glass,tint?: Vec4|null): Glass;
export function glassProminentButtonStyle(tint?: Vec4|null): Glass;
export function stepInteraction(value: number,velocity: number,target: number,dt: number,rate?: number): [number,number];

export class ContinuousScene {
  constructor(width: number,height: number,rgba: ArrayLike<number>,options?: {origin?: Vec2; step?: Vec2});
  readonly width: number; readonly height: number; readonly origin: Vec2; readonly step: Vec2; readonly rgba: Float64Array; readonly uniformGray:number|null; readonly uniformRGB:readonly [number,number,number]|null;
  withOrigin(origin: Vec2): ContinuousScene;
  toFloat32(): Float32Array;
  rect(a:number,b:number,c:number,d:number,channel:number): number;
  box(x:number,y:number,rx?:number,ry?:number): RGBA;
}
export interface Field { distance: number; gradient?: Vec2|null; opticalNormal?: Vec2; levelCurvature?: number|null }
export interface ContourResult { distance: number|null; signedInterval: Vec2|null; inside: boolean|null; converged: boolean; nearestOffset: Vec2; opticalNormal: Vec2|null; [key:string]: unknown }
export function prepareVectorPath(contours: Contours,options?: {fillRule?: PreparedPath["fillRule"]; tolerance?: number}): PreparedPath;
export function contourField(contours: Contours,p: Vec2,options?: {fillRule?: PreparedPath["fillRule"]; tolerance?: number; maxNodes?: number}): ContourResult;
export function field(surface: Surface,x:number,y:number,options?: {tolerance?:number}): Field;
export interface Material { readonly amount:number; readonly depth:number; readonly regular:boolean; readonly useFaceMatrix:boolean; readonly airBackground:boolean; readonly rows:readonly number[]; readonly face:Vec2; readonly film:number; readonly pitch:number; readonly filter:PublicFilterScalars; readonly faceScope:string; readonly scope:string }
export function material(surface:Surface): Material|null;
export function resolveSceneMaterial(surface:Surface,scene:ContinuousScene):Surface;
export interface OpticalQuery extends Float32Array { readonly logical?: {geometry:readonly number[];source:Vec2;diamondStep:Vec2|null;lanes:Float64Array} }
export function makeQuery(surface:Surface,x:number,y:number,state?:Interaction): OpticalQuery;
export function sample(surface:Surface,scene:ContinuousScene,x:number,y:number,state?:Interaction): RGBA;
export function renderReference(surface:Surface,scene:ContinuousScene,viewport:Viewport,state?:Interaction): Float32Array;
export function render(surface:Surface,scene:ContinuousScene,viewport:Viewport,state?:Interaction,options?:BackendOptions): Promise<Float32Array>;
export function render(surface:Surface,scene:AirMipSource,viewport:Viewport,state:undefined,options:BackendOptions&{nativeCapture:AppKitCaptureV2}):Promise<Float32Array>;
export interface RebaseOptions {anchor?:Vec2;originOffset?:Vec2}
export interface RebasedFrame {readonly surface:Surface;readonly scene:ContinuousScene;readonly viewport:Viewport;readonly state:Interaction}
export function rebaseFrame(surface:Surface,scene:ContinuousScene,viewport:Viewport,state?:Interaction,options?:RebaseOptions): RebasedFrame;
export function renderRebasedReference(surface:Surface,scene:ContinuousScene,viewport:Viewport,state?:Interaction,options?:RebaseOptions): Float32Array;
export function renderRebased(surface:Surface,scene:ContinuousScene,viewport:Viewport,state?:Interaction,options?:RebaseOptions&BackendOptions): Promise<Float32Array>;

export interface GlassView<T=unknown> {readonly contentView:T;readonly style:OpticalStyle;readonly cornerRadius:number;readonly tintColor:Vec4|null;readonly effectIsInteractive:boolean;readonly surface:Surface}
export function glassEffectView<T=unknown>(options:{rect:Rect;style?:OpticalStyle;cornerRadius?:number;tintColor?:Vec4|null;contentView?:T;id?:Key|null;namespace?:Key;effectIsInteractive?:boolean}):GlassView<T|null>;
export interface ContainerFilterScalars {readonly minDimension:number;readonly maxDimension:number;readonly blurRadius:number;readonly innerAmount:number;readonly innerHeight:number;readonly outerAmount:number;readonly outerHeight:number;readonly bleedAmount:number;readonly bleedHeight:number;readonly bleedBlurRadius:number;readonly bleedOpacity:number;readonly shadowAmount:number;readonly shadowHeight:number;readonly shadowRadius:number;readonly shadowBlurRadius:number;readonly shadowOpacity:number;readonly shadowVibrancyContribution:number;readonly sdrShadowOpacity:number;readonly blurDistance0:number;readonly blurDistance4:number}
export function nativeContainerFilterScalars(style:"regular"|"clear",minDimension:number,maxDimension?:number,scheme?:"dark"|"light"):ContainerFilterScalars;
export function nativeInactiveContainerFilterScalars(style:"regular"|"clear",minDimension:number,maxDimension?:number,scheme?:"dark"|"light"):ContainerFilterScalars;
export interface ContainerMemberIdentity {readonly index:number;readonly id:Key|null;readonly namespace:Key}
export interface ContainerElementDescriptor {readonly unionIdentity:Readonly<{id:Key;namespace:Key}>|null;readonly members:readonly ContainerMemberIdentity[];readonly materialOwner:ContainerMemberIdentity;readonly surface:Surface}
export interface ContainerGroupDescriptor {readonly style:"regular"|"clear";readonly scheme:"dark"|"light";readonly spacing:number;readonly elements:readonly ContainerElementDescriptor[];readonly bounds:Rect;readonly geometryDimensions:Vec2}
export interface ResolvedContainerElement {readonly id:Key;readonly rect:Rect}
export interface ResolvedContainerMaterial {readonly style:"regular"|"clear";readonly scheme:"dark"|"light";readonly profile:"active"|"inactive";readonly minDimension:number;readonly maxDimension:number;readonly progress?:number}
export interface ResolvedContainerGroup {readonly groupId:Key;readonly sourceId:Key;readonly spacing:number;readonly elements:readonly ResolvedContainerElement[];readonly bounds:Rect;readonly geometryDimensions:Vec2|null;readonly material:(ResolvedContainerMaterial&Readonly<{progress:number}>)|null;readonly filter:ContainerFilterScalars|null}
export function nativeResolvedContainerGroup(input:{groupId:Key;sourceId:Key;spacing:number;elements:readonly ResolvedContainerElement[];material?:ResolvedContainerMaterial|null}):ResolvedContainerGroup;
export interface ContainerGroupOwner {readonly sourceId:Key;readonly index:number}
export interface ContainerElementOwner {readonly groupId:Key;readonly sourceId:Key;readonly index:number}
export interface ContainerOwnershipChange<T> {readonly id:Key;readonly previous:T|null;readonly current:T|null}
export interface ResolvedContainerOwnership {readonly groups:readonly ContainerOwnershipChange<ContainerGroupOwner>[];readonly elements:readonly ContainerOwnershipChange<ContainerElementOwner>[]}
export function nativeResolvedContainerOwnership(previous:readonly ResolvedContainerGroup[],current:readonly ResolvedContainerGroup[]):ResolvedContainerOwnership;
export function nativeInactiveContainerMaterialDimensions(rects:readonly Rect[]):Vec2;
export function nativeInactiveContainerBlurAlphas(phase:number):readonly [number,number,number,number];
export interface ContainerRegistration {readonly viewId:Key;readonly effectId:Key;readonly namespace:Key}
export interface ContainerRegistrationMatch {readonly currentIndex:number;readonly priorIndex:number|null;readonly kind:"retained"|"replacement"|"new"}
export interface ResolvedContainerRegistrations {readonly ordered:readonly ContainerRegistrationMatch[];readonly removed:readonly number[]}
export function nativeResolvedContainerRegistrations(previous:readonly ContainerRegistration[],current:readonly ContainerRegistration[]):ResolvedContainerRegistrations;
export interface ContainerMorphStart extends ContainerRegistration {readonly rect:Rect;readonly cornerRadius:7}
export interface ContainerMorphTarget extends ContainerMorphStart {readonly elementId:Key;readonly priorTarget:Rect;readonly priorPhase:number;readonly phase:number}
export interface ResolvedContainerMorph {readonly parentId:Key;readonly index:number;readonly role:"stable";readonly phase:1;readonly faceOpacity:1;readonly refractionDistances:Vec2;readonly bleedDistances:Vec2;readonly group:ResolvedContainerGroup;readonly members:readonly ContainerTransferElement[]}
export function nativeResolvedContainerMorph(input:{owner:ContainerTransferOwner;previous:readonly ContainerMorphStart[];target:readonly ContainerMorphTarget[];scheme:"dark"|"light";spacing:number;edgeScale:2}):ResolvedContainerMorph;
export interface ContainerTransferOwner {readonly parentId:Key;readonly groupId:Key;readonly sourceId:Key;readonly index:number}
export interface ContainerTransferMember {readonly id:Key;readonly fromId:Key;readonly toId:Key;readonly rect:Rect;readonly cornerRadius:number}
export interface ContainerTransferElement {readonly id:Key;readonly logicalId:Key;readonly rect:Rect;readonly cornerRadius:number}
export interface ResolvedContainerTransferBranch {readonly parentId:Key;readonly index:number;readonly role:"outgoing"|"incoming";readonly phase:number;readonly faceOpacity:number;readonly refractionDistances:Vec2;readonly bleedDistances:Vec2;readonly group:ResolvedContainerGroup;readonly members:readonly ContainerTransferElement[]}
export function nativeResolvedContainerTransfer(input:{from:ContainerTransferOwner;to:ContainerTransferOwner;members:readonly ContainerTransferMember[];style:"regular"|"clear";scheme:"dark"|"light";spacing:number;phase:number;targetOrder?:readonly Key[]|null}):readonly ResolvedContainerTransferBranch[];
export function resolveNativeContainerTransferBinding(branch:ResolvedContainerTransferBranch|ResolvedContainerMorph,binding:NativeBindingWordsV1,inputs:ResolvedFilterInputs,blurAlphas?:readonly [number,number,number,number]):Readonly<{rawBytes:Uint8Array;normalized:ReturnType<typeof resolveNativeFilter>}>;
export class GlassEffectContainer {
  constructor(options?:{spacing?:number|null});
  spacing:number; surfaces:Surface[];
  add(surface:Surface):this;
  groups():Surface[][];
  batches():Surface[][];
  backdropBatches():Surface[][];
  backdropDescriptors(previous?:readonly ContainerGroupDescriptor[],options?:{readonly replacement?:"reject"|"remove-append"}):readonly ContainerGroupDescriptor[];
}
export class GlassEffectContainerView<T=unknown> extends GlassEffectContainer {
  constructor(options?:{spacing?:number;contentView?:T});
  contentView:T|null;
  addView(view:GlassView):this;
}
export interface UnionOptions extends BackendOptions {spacing?:number;state?:Interaction}
export function nativeSDFUnionPair(a:{distance:number;opticalNormal:Vec2},b:{distance:number;opticalNormal:Vec2},spacing:number):{distance:number;opticalNormal:Vec2};
export function unionField(group:readonly Surface[],x:number,y:number,spacing?:number,tolerance?:number): {distance:number;opticalNormal:Vec2};
export function sampleUnion(group:readonly Surface[],scene:ContinuousScene,x:number,y:number,options?:Omit<UnionOptions,"backend">):RGBA;
export function renderUnion(group:readonly Surface[],scene:ContinuousScene,viewport:Viewport,options?:UnionOptions):Promise<Float32Array>;
export function sampleContainer(container:GlassEffectContainer,scene:ContinuousScene,x:number,y:number,state?:Interaction):RGBA;
export function renderContainerReference(container:GlassEffectContainer,scene:ContinuousScene,viewport:Viewport,state?:Interaction):Float32Array;
export function renderContainer(container:GlassEffectContainer,scene:ContinuousScene,viewport:Viewport,state?:Interaction,options?:BackendOptions):Promise<Float32Array>;
export function rebaseContainer(container:GlassEffectContainer,scene:ContinuousScene,viewport:Viewport,state?:Interaction,options?:RebaseOptions):{container:GlassEffectContainer;scene:ContinuousScene;viewport:Viewport;state:Interaction};

export class WebGPUUnavailableError extends Error {constructor(message?:string)}
export interface AdapterInfo {vendor:string;architecture:string;device?:string;description?:string;isFallbackAdapter:boolean}
export interface CanvasRenderer {
 readonly adapter:AdapterInfo; readonly lastRoute:"gpu"|"cpu"|"identity"|null;readonly status:"ready"|"failed"|"disposed";
 readonly deviceLost:Promise<Readonly<{reason:string;message:string;disposed:boolean}>>;
 updateScene(next:ContinuousScene):void;
 draw(surface:Surface,viewport?:Omit<Viewport,"width"|"height">,state?:Interaction):void;
 idle():Promise<void>;readPixels():Promise<Uint8Array>;dispose():void;
}
export interface CanvasOptions {path?:PreparedPath|null;integrator?:"direct"|"prefix";offscreen?:boolean}
export function createCanvasRenderer(canvas:HTMLCanvasElement|OffscreenCanvas,scene:ContinuousScene,options?:CanvasOptions):Promise<CanvasRenderer>;
export function createCanvasRenderer(canvas:{width:number;height:number},scene:ContinuousScene,options:CanvasOptions&{offscreen:true}):Promise<CanvasRenderer>;
export interface Evaluator {adapter:AdapterInfo;evaluate(rows:readonly OpticalQuery[]):Promise<Float32Array>;dispose():void}
export function createEvaluator(scene:ContinuousScene,options?:{path?:PreparedPath|null;integrator?:"direct"|"prefix";kernel?:"box"|"diamond"}):Promise<Evaluator>;
export function renderTile(evaluator:Evaluator,viewport:Viewport&{makeQuery:(x:number,y:number)=>OpticalQuery}):Promise<Float32Array>;

export interface AirUniforms {
 readonly displacementMatrix:readonly number[];readonly innerAmount:number;readonly innerHeight:number;readonly outerAmount:number;readonly outerHeight:number;readonly outerStart:number;readonly outerEnd:number;readonly blurWord:number;
 readonly shadowAmount:number;readonly shadowHeight:number;readonly shadowOffset?:Vec2;readonly shadowBlurWord:number;readonly shadowCoverageScale:number;readonly faceRows:readonly number[];readonly shadowRows:readonly number[];
 readonly shadowFaceOpacity:number;readonly shadowBaseAlpha:number;readonly blurWeights:Vec4;readonly blurDistances:Vec4;readonly faceOpacity:number;readonly shadowDistanceOffset:number;readonly shadowOpacity:number;readonly outerOpacity:number;
 readonly holdingOpacity:number;readonly holdingStart:number;readonly holdingEnd:number;readonly clampLimit:number;readonly preserveHue:boolean;readonly holdingWhite:number;readonly complex:boolean;readonly edr:number;
}
export interface AirPoint {uv:Vec2;normal:Vec2;distance:number;shadowDistance:number;coverage:number;shadowShapeOpacity:number}
export interface AirResult {rgba:RGBA;discarded:boolean;innerLOD:number|null;outerLOD:number|null;shadowLOD:number|null;shadowWeight:number}
export interface MipLevel {width:number;height:number;values:ArrayLike<number>}
export class AirMipSource {
 constructor(levels:readonly MipLevel[],options?:{sampling?:"continuous"|"native-half"|"native-bgra8"});readonly count:number;readonly texels:number;readonly width:number;readonly height:number;readonly sampling:"continuous"|"native-half"|"native-bgra8";
 static fromHalfWords(levels:readonly {width:number;height:number;words:ArrayLike<number>}[]):AirMipSource;
 static fromBGRA8Bytes(levels:readonly MipLevel[]):AirMipSource;
 static fromFixedMipScenes(entries:readonly FixedMipEntry[]):AirMipSource;
 sampleBGRA8Float32(uv:Vec2,lod:number):RGBA;
 sample(uv:Vec2,lod:number):RGBA;transport():{texels:Float32Array;meta:Uint32Array;words:Uint32Array|null};
}
export function decodeAirNoBleedUniforms(bytes:Uint8Array,options:{layout:"base224"|"sdf272"|"sdf264";edr:number}):AirUniforms;
export function validateAirUniforms<T extends AirUniforms>(uniforms:T):T;
export function evaluateAirNoBleed(p:AirPoint,u:AirUniforms,sample:(uv:Vec2,lod:number)=>RGBA):AirResult;
export interface AirBleed { rows:readonly number[];darken:Vec2;amount:number;height:number;blurWord:number;start:number;end:number;opacity:number }
export interface AirForegroundUniforms {nativeFiniteForeground?:boolean;displacementMatrix:Vec4;refractionAngle:Vec2;aberrationAngle:Vec2;refractionAmount:number;refractionInvHeight:number;refractionOffset:number;aberrationAmount:number;aberrationInvHeight:number;aberrationOffset:number;edgeStart:number;edgeEnd:number;edgeOpacityStart:number;edgeOpacityEnd:number;edr:number}
export interface AirForegroundPoint {uv:Vec2;normal:Vec2;distance:number;fwidth:number;fieldOpacity:number}
export function validateAirBleed<T extends AirBleed>(bleed:T):T;
export type FiniteRefractionState = {readonly inverse:Vec2;readonly wide:boolean;readonly background?:false} | {readonly inverse:Vec4;readonly wide:boolean;readonly background:true};
export function evaluateAirBackground(p:AirPoint,u:AirUniforms,sample:(uv:Vec2,lod:number)=>RGBA,bleed?:AirBleed|null,finiteRefraction?:FiniteRefractionState|null):AirResult;
/** Explicit sampled geometry and shifted shadow operands; no automatic source/derivative inference. */
export function evaluateSampledSdfBackgroundV1(p:{uv:Vec2;fieldWords:[number,number,number,number];shadowWords:[number,number];derivativeWidthWord:number},u:AirUniforms,sample:(uv:Vec2,lod:number)=>RGBA,bleed:AirBleed|null,state:Extract<FiniteRefractionState,{background:true}>):AirResult;
export function decodeAirBackgroundUniforms(bytes:Uint8Array,options:{layout:"base224"|"sdf272"|"sdf264";edr:number;nativeFiniteRefraction?:boolean;nativeFiniteBackground?:boolean}):Readonly<{uniforms:AirUniforms;bleed:AirBleed;finiteRefraction?:FiniteRefractionState}>;
export function validateAirForeground<T extends AirForegroundUniforms>(uniforms:T):T;
export function decodeAirForegroundUniforms(bytes:Uint8Array,options:{layout:"base80"|"sdf128";edr:number}):AirForegroundUniforms;
export function evaluateAirForeground(p:AirForegroundPoint,u:AirForegroundUniforms,sample:(uv:Vec2,lod:number)=>RGBA):RGBA;
/** Sampled geometry, explicit promoted f32 derivative width and source coordinate. */
export function evaluateSampledSdfForegroundV1(p:{uv:Vec2;fieldWords:[number,number,number,number];derivativeWidth:number},u:AirForegroundUniforms,sample:(uv:Vec2,lod:number)=>RGBA):RGBA;
export function createAirOpticsEvaluator(source:AirMipSource):Promise<{adapter:AdapterInfo;evaluate(points:readonly AirPoint[],uniforms:AirUniforms,bleed?:AirBleed|null,finiteBackground?:Extract<FiniteRefractionState,{background:true}>|null):Promise<AirResult[]>;evaluateForeground(points:readonly AirForegroundPoint[],uniforms:AirForegroundUniforms):Promise<RGBA[]>;evaluateBinding(points:readonly (AirPoint|AirForegroundPoint)[],bytes:Uint8Array,route:NativeBindingRouteV1&{layout:NativeBindingLayoutV1}):Promise<AirResult[]>;dispose():void}>;
export function renderAirFrame(surface:Surface,source:AirMipSource,uniforms:AirUniforms,viewport:Viewport,options:BackendOptions&{sourceRect:Rect;shadowOffset?:Vec2;bleed?:AirBleed|null;tintProjection?:boolean}):Promise<{rgba:Float32Array;backend:"gpu"|"cpu";precision:PrecisionPlan}>;
/** Explicit owned native finite straight-strip route; no automatic mounted binding/geometry selection. */
export type FiniteSpatialMapping={rect:Rect;sdfRect:readonly [number,number,number,number]};
export type FiniteSpatialStage =
 | {kind?:"optical";sourceIndex?:number;captureCurrent?:{base:readonly [number,number]};bytes:Uint8Array;edrWord:number;bleedPositive:boolean|null;mapping:FiniteSpatialMapping;scissor?:Rect}
 | {kind:"vibrant"|"backdrop";uniform:Uint16Array;coverage?:number;scissor?:Rect}
 | {kind:"highlight";uniform:Uint16Array;normal:Vec2;mapping:FiniteSpatialMapping;scissor?:Rect}
 | {kind:"mask";coverage?:number;mapping:FiniteSpatialMapping;scissor?:Rect};
export interface FiniteSpatialFrame {initial:Uint16Array;sources?:readonly AirMipSource[];stages:readonly FiniteSpatialStage[];retainStages?:boolean}
export function renderAirFrame(surface:Surface,source:AirMipSource,uniforms:null,viewport:Viewport,options:BackendOptions&{sourceRect:Rect;finiteSpatial:FiniteSpatialFrame}):Promise<{rgba:Float32Array;backend:"gpu"|"cpu";precision:PrecisionPlan;stageWords?:Uint16Array[]}>;
export function renderAirUnionFrame(group:readonly Surface[],spacing:number,source:AirMipSource,uniforms:AirUniforms,viewport:Viewport,options:BackendOptions&{sourceRect:Rect;shadowOffset?:Vec2;bleed?:AirBleed|null;tintProjection?:boolean}):Promise<{rgba:Float32Array;backend:"gpu"|"cpu";precision:PrecisionPlan}>;
export const AIR_LPH_EPSILON:number;
export function continuousAirLOD(x:number):number;
export function airCoverage(distance:number,fwidth:number,opacity?:number):number;
/** Explicit finite sampled-SDF coverage from resolved half words; not a native geometry or derivative producer. */
export function sampledSdfCoverageWordV1(distanceWord:number,derivativeWidthWord:number,opacityWord:number):number;
export function explicitSdfFieldWordV1(point:[number,number],seed:[number,number],pointAlpha:number,seedAlpha:number,threshold:number,scale:number,bias:number):[number,number,number,number];
export function explicitSdfGradientWordV1(center:number,left:number,right:number,up:number,down:number,scale:number,bias:number,normalScale:number,normalBias:number):[number,number,number,number];
export function airLPHFace(sample:Vec4,rows:readonly number[],opacity?:number):RGBA;
export function airLPHBackground(sample:Vec4,rows:readonly number[]):RGBA;
export function airLPHComposite(shadow:Vec4,face:Vec4,coverage:number,options?:Partial<Pick<AirUniforms,"holdingOpacity"|"holdingStart"|"holdingEnd"|"holdingWhite"|"clampLimit"|"preserveHue"|"edr">>&{distance?:number}):RGBA;

export function nativeAffineMatrix(white:number,black:number,saturation:number):number[];
export function nativeFaceMatrix(options:{white:number;black:number;saturation:number;premultipliedFill:Vec4}):Readonly<{matrix:readonly number[];nativeFaceBinding:string;scope:string}>;
export function nativeRegularCapsuleLatticeBinding(level:number,scheme:Scheme):string;
/** Explicit resolved native callback operands, not automatic source sampling. */
export type BackdropLumaInput = {kind:"bgra8";bgra:Vec4}|{kind:"rgba-sums";rgba:Vec4;scale:number}|{kind:"luma-alpha-tiles";tiles:readonly Vec2[];scale:number};
export interface BackdropSpringState {readonly position:number;readonly velocity:number;readonly acceleration:number;readonly time:number;}
export function nativeBackdropLuma(input:BackdropLumaInput):number;
export function nativeBackdropScheme(context:Scheme,current:Scheme,luminance:number):Scheme;
export function nativeBackdropSpring(state:BackdropSpringState,target:number,elapsed:number):BackdropSpringState;
export type ResolvedSpringKind="scalar32"|"scalar64"|"pair64";
export interface ResolvedSpringParameters {readonly response:number;readonly dampingFraction:number;readonly blendDuration:number;}
export interface ResolvedSpringState {readonly kind:ResolvedSpringKind;readonly position:readonly number[];readonly velocity:readonly number[];readonly acceleration:readonly number[];readonly time:number;readonly start:number;readonly blendDelta:number;readonly logicalComplete:boolean;readonly finished:boolean;}
export function resolvedSpringZero(kind:ResolvedSpringKind):ResolvedSpringState;
export interface ResolvedCubicCurve {readonly value:number;readonly velocity:number|null;}
export interface ResolvedCubicAnimation {readonly position:readonly number[]|null;readonly velocity:null;readonly logicalComplete:false;readonly finished:boolean;}
export type ResolvedMaterialSparseEntry=readonly [number,number];
export interface ResolvedMaterialNorm {readonly partial:number;readonly total:number;}
export function resolvedMaterialSparseCombine(lhs:readonly ResolvedMaterialSparseEntry[],rhs:readonly ResolvedMaterialSparseEntry[],subtract?:boolean):readonly ResolvedMaterialSparseEntry[];
export function resolvedMaterialSparseScale(entries:readonly ResolvedMaterialSparseEntry[],factor:number):readonly ResolvedMaterialSparseEntry[];
export function resolvedMaterialNorm(scalar:number,pair:readonly [number,number],orderedSparse:readonly number[],extraNorm:number):ResolvedMaterialNorm;
export type ResolvedMaterialHDR=readonly [number,number,number,number,number];
export function resolvedMaterialHDRCombine(lhs:ResolvedMaterialHDR,rhs:ResolvedMaterialHDR,subtract?:boolean):ResolvedMaterialHDR;
export function resolvedMaterialHDRScale(color:ResolvedMaterialHDR,factor:number):ResolvedMaterialHDR;
export function resolvedMaterialHDRNorm(orderedColors:readonly ResolvedMaterialHDR[]):number;
export interface ResolvedMaterialHDRColor {readonly linearRGBA:readonly [number,number,number,number];readonly headroom:number|null;}
export function resolvedMaterialHDREncode(linearRGBA:readonly [number,number,number,number],headroom?:number|null):ResolvedMaterialHDR;
export function resolvedMaterialHDRDecode(payload:ResolvedMaterialHDR):ResolvedMaterialHDRColor;
export type ResolvedMaterialStyleKey=string;
export type ResolvedMaterialStyleEntry=readonly [ResolvedMaterialStyleKey,number];
export function resolvedMaterialStyleKey(descriptor:string):ResolvedMaterialStyleKey;
export function resolvedMaterialStyleCombine(lhs:readonly ResolvedMaterialStyleEntry[],rhs:readonly ResolvedMaterialStyleEntry[],subtract?:boolean):readonly ResolvedMaterialStyleEntry[];
export function resolvedMaterialFocusEncode(point:readonly [number,number]):readonly [number,number];
export function resolvedMaterialFocusDecode(payload:readonly [number,number]):readonly [number,number];
export type ResolvedMaterialColorSpace="srgb"|"linear"|"p3";
export function resolvedMaterialLinearP3(rgb:readonly [number,number,number]):readonly [number,number,number];
export function resolvedMaterialColor(space:ResolvedMaterialColorSpace,rgba:readonly [number,number,number,number],opacityFactors?:readonly number[],headroom?:number|null):ResolvedMaterialHDRColor;
/** Explicit material-vector equality labels and slot-order inputs, not native allocation. */
export type ResolvedMaterialTintEntry=readonly [number,ResolvedMaterialHDR];
export type ResolvedMaterialResolvedTintEntry=readonly [number,ResolvedMaterialHDRColor];
export interface ResolvedMaterialVector {readonly scalar:number;readonly pair:readonly [number,number];readonly styles:readonly ResolvedMaterialStyleEntry[];readonly tints:readonly ResolvedMaterialTintEntry[];}
export function resolvedMaterialVectorFromResolved(scalar:number,focus:readonly [number,number],styles:readonly ResolvedMaterialStyleEntry[],tints:readonly ResolvedMaterialResolvedTintEntry[]):ResolvedMaterialVector;
export interface ResolvedMaterialVectorFields {readonly scalar:number;readonly focus:readonly [number,number];readonly styles:readonly ResolvedMaterialStyleEntry[];readonly tints:readonly ResolvedMaterialResolvedTintEntry[];}
export function resolvedMaterialVectorToResolved(vector:ResolvedMaterialVector):ResolvedMaterialVectorFields;
export function resolvedMaterialVectorDecodeTints(vector:ResolvedMaterialVector):readonly ResolvedMaterialResolvedTintEntry[];
export function resolvedMaterialVectorCombine(lhs:ResolvedMaterialVector,rhs:ResolvedMaterialVector,subtract?:boolean):ResolvedMaterialVector;
export function resolvedMaterialVectorScale(vector:ResolvedMaterialVector,factor:number):ResolvedMaterialVector;
export function resolvedMaterialVectorNorm(vector:ResolvedMaterialVector,styleOrder:readonly ResolvedMaterialStyleKey[],tintOrder:readonly number[]):ResolvedMaterialNorm;
/** Explicit ordered key universes; active subsets reduced at each norm. */
export interface ResolvedMaterialSpringOrder {readonly styles:readonly ResolvedMaterialStyleKey[];readonly tints:readonly number[];}
export interface ResolvedMaterialSpringNormOrders {readonly velocity:ResolvedMaterialSpringOrder;readonly acceleration:ResolvedMaterialSpringOrder;readonly tolerance:ResolvedMaterialSpringOrder;readonly residual:ResolvedMaterialSpringOrder;}
export interface ResolvedMaterialSpringState {readonly position:ResolvedMaterialVector;readonly velocity:ResolvedMaterialVector;readonly acceleration:ResolvedMaterialVector;readonly time:number;readonly start:number;readonly blendDelta:number;readonly logicalComplete:boolean;readonly finished:boolean;}
export function resolvedMaterialSpringZero():ResolvedMaterialSpringState;
export function resolvedMaterialSpringFromSample(position:ResolvedMaterialVector,elapsed:number,logicalComplete:boolean):ResolvedMaterialSpringState;
export function resolvedMaterialSpringAdvance(state:ResolvedMaterialSpringState,params:ResolvedSpringParameters,target:ResolvedMaterialVector,elapsed:number,orders:ResolvedMaterialSpringNormOrders):ResolvedMaterialSpringState;
export function resolvedMaterialSpringRetarget(state:ResolvedMaterialSpringState,previous:ResolvedSpringParameters,previousTarget:ResolvedMaterialVector,next:ResolvedSpringParameters,elapsed:number,previousOrders:ResolvedMaterialSpringNormOrders):ResolvedMaterialSpringState;
export type ResolvedAnimationWrapper={readonly kind:"delay"|"speed"|"logical";readonly value:number};
export interface ResolvedAnimationClock {readonly time:number;readonly logicalComplete:boolean;readonly logicalOverride:boolean|null;readonly delegatesVelocity:false;readonly delegatesMerge:false;}
export function resolvedAnimationClock(wrappers:readonly ResolvedAnimationWrapper[],elapsed:number,logicalComplete?:boolean):ResolvedAnimationClock;
export function resolvedAnimationClockComplete(clock:ResolvedAnimationClock,childLogicalComplete:boolean):boolean;
/** Shared repeat state within a single resolved native animation context. */
export type ResolvedAnimationStackWrapper=ResolvedAnimationWrapper|{readonly kind:"repeat";readonly count:number|null;readonly autoreverses:boolean};
export interface ResolvedAnimationStackState {readonly start:number;readonly lastTime:number;readonly cycle:number;readonly logicalComplete:boolean;readonly finished:boolean;}
export interface ResolvedAnimationStackStep {readonly state:ResolvedAnimationStackState;readonly position:readonly number[]|null;readonly resetChild:boolean;readonly velocity:null;}
export function resolvedAnimationStackZero():ResolvedAnimationStackState;
export function resolvedAnimationStackClock(wrappers:readonly ResolvedAnimationStackWrapper[],state:ResolvedAnimationStackState,elapsed:number):ResolvedAnimationClock;
export function resolvedAnimationStackAdvance(kind:ResolvedSpringKind,wrappers:readonly ResolvedAnimationStackWrapper[],state:ResolvedAnimationStackState,target:readonly number[],elapsed:number,childPosition:readonly number[]|null,childLogicalComplete:boolean):ResolvedAnimationStackStep;
export interface ResolvedRepeatState {readonly start:number;readonly lastTime:number;readonly cycle:number;readonly logicalComplete:boolean;readonly finished:boolean;}
export interface ResolvedRepeatStep {readonly state:ResolvedRepeatState;readonly position:readonly number[]|null;readonly resetChild:boolean;readonly velocity:null;}
export function resolvedRepeatZero():ResolvedRepeatState;
export function resolvedRepeatClock(state:ResolvedRepeatState,elapsed:number):ResolvedAnimationClock;
export function resolvedRepeatAdvance(kind:ResolvedSpringKind,state:ResolvedRepeatState,count:number|null,autoreverses:boolean,target:readonly number[],elapsed:number,childPosition:readonly number[]|null,childLogicalComplete:boolean):ResolvedRepeatStep;
export interface ResolvedAnimationTransaction {readonly animation:string|null;readonly disablesAnimations:boolean;}
export type ResolvedTransactionOperation={readonly kind:"implicit";readonly animation:string|null;readonly changed:boolean}|{readonly kind:"explicit";readonly animation:string|null}|{readonly kind:"disable";readonly value:boolean};
export function resolvedAnimationTransaction(state:ResolvedAnimationTransaction,operation:ResolvedTransactionOperation):ResolvedAnimationTransaction;
export type ResolvedTraversalOperation={readonly kind:"checkpoint"}|{readonly kind:"implicit";readonly animation:string|null;readonly value:string}|Exclude<ResolvedTransactionOperation,{readonly kind:"implicit"}>;
export interface ResolvedAnimationTraversal {readonly eventID:number;readonly values:readonly string[];readonly checkpoints:readonly ResolvedAnimationTransaction[];}
export function resolvedAnimationTraversal(previous:readonly string[],root:ResolvedAnimationTransaction,eventID:number,operations:readonly ResolvedTraversalOperation[]):ResolvedAnimationTraversal;
export interface ResolvedScheduledInput {readonly eventID:number;readonly root:ResolvedAnimationTransaction;readonly payload:string;readonly values:readonly string[];}
export type ResolvedScheduleAction={readonly kind:"write";readonly input:ResolvedScheduledInput}|{readonly kind:"drain"};
export interface ResolvedScheduleStep {readonly pending:ResolvedScheduledInput|null;readonly visits:readonly ResolvedScheduledInput[];}
export function resolvedAnimationSchedule(pending:ResolvedScheduledInput|null,action:ResolvedScheduleAction):ResolvedScheduleStep;
export type ResolvedCircularKind="in"|"out"|"inOut";
export interface ResolvedCircularAnimation {readonly position:readonly number[]|null;readonly velocity:readonly number[]|null;readonly logicalComplete:false;readonly finished:boolean;readonly velocitySingular:boolean;}
export interface ResolvedInterpolatingSpringParameters {readonly mass:number;readonly stiffness:number;readonly damping:number;readonly initialVelocity:number;}
export interface ResolvedInterpolatingSpring {readonly position:readonly number[]|null;readonly velocity:null;readonly logicalComplete:boolean;readonly finished:boolean;readonly settlingTime:number|null;}
export function resolvedCircularCurve(kind:ResolvedCircularKind,progress:number):ResolvedCubicCurve;
export function resolvedCircularAnimation(kind:ResolvedSpringKind,curve:ResolvedCircularKind,duration:number,target:readonly number[],elapsed:number):ResolvedCircularAnimation;
export function resolvedInterpolatingSpring(kind:ResolvedSpringKind,params:ResolvedInterpolatingSpringParameters,target:readonly number[],elapsed:number,logicalComplete?:boolean):ResolvedInterpolatingSpring;
export function resolvedCubicCurve(controls:readonly [number,number,number,number],progress:number):ResolvedCubicCurve;
export function resolvedCubicAnimation(kind:ResolvedSpringKind,controls:readonly [number,number,number,number],duration:number,target:readonly number[],elapsed:number):ResolvedCubicAnimation;
export function resolvedSpringParameters(duration:number,bounce:number,blendDuration:number,interactive?:boolean):ResolvedSpringParameters;
export function resolvedSpringFromSample(kind:ResolvedSpringKind,position:readonly number[],elapsed:number,logicalComplete:boolean):ResolvedSpringState;
export function resolvedSpringAdvance(state:ResolvedSpringState,params:ResolvedSpringParameters,target:readonly number[],elapsed:number):ResolvedSpringState;
export function resolvedSpringRetarget(state:ResolvedSpringState,previousParams:ResolvedSpringParameters,previousTarget:readonly number[],nextParams:ResolvedSpringParameters,elapsed:number):ResolvedSpringState;

export function nativeBackdropFace(luminance:number,materialScheme:Scheme):Readonly<{white:number;black:number;saturation:number;fill:Vec4}>;
export function nativeRegularBackdropFeedback(initial:number,notification:number,scheme:Scheme,elapsed:number):Readonly<{luminance:number;target:number;settled:boolean;face:ReturnType<typeof nativeBackdropFace>}>;
export function nativeLumaNotification(value:number):number;
export function nativeRegularCapsuleNotificationBinding(notification:number,scheme:Scheme):string;
export function nativeHalfBlendBits(taps:ArrayLike<number>,kx:number,ky:number):number;
export function nativeHalfTrilinearBits(tapsA:ArrayLike<number>&Iterable<number>,tapsB:ArrayLike<number>&Iterable<number>,kx:number,ky:number,bx:number,by:number,r:number):number;
export function nativeHalfMipWeights(kx:number,ky:number,r:number):RGBA;
export function nativeHalfAxis(u:number,n:number):[number,number,number];
export class NativeHalfTexture {
 constructor(width:number,height:number,words:ArrayLike<number>);readonly width:number;readonly height:number;
 static fromValues(width:number,height:number,values:ArrayLike<number>):NativeHalfTexture;
 taps(u:number,v:number,c:number):{words:RGBA;kx:number;ky:number};sampleBits(u:number,v:number,c:number):number;sample(u:number,v:number,c:number):number;
}
export class NativeHalfMipTexture {
 constructor(levels:readonly NativeHalfTexture[]);readonly count:number;
 sampleBits(u:number,v:number,lod:number,c:number):number;sample(u:number,v:number,lod:number,c:number):number;
}
export interface HalfQuery {taps:ArrayLike<number>&Iterable<number>;kx:number;ky:number;tapsB?:ArrayLike<number>&Iterable<number>;bx?:number;by?:number;r?:number}
export function createHalfSamplerEvaluator():Promise<{adapter:AdapterInfo;evaluate(rows:readonly HalfQuery[]):Promise<Uint16Array>;dispose():void}>;
export function nativeHalfDownsample(src:ArrayLike<number>,w:number,h:number):{width:number;height:number;values:Float64Array};

export interface PublicFilterScalars {readonly minDimension:number;readonly innerAmount:number;readonly innerHeight:number;readonly outerAmount:number;readonly outerHeight:number;readonly bleedAmount:number;readonly bleedHeight:number;readonly shadowAmount:number;readonly shadowHeight:number;readonly backdropScale:number;readonly radius:number;readonly selectedSurfaceScale:number;readonly transformScale:number;readonly blurWord:number;readonly scope:string}
export interface MipSelection {readonly available:number;readonly maximum:number;readonly level:number;readonly logLevel:number;readonly alignment:number;readonly product:number;readonly otherProduct:number;readonly surfaceFlags:number}
export interface BlurCallerResult extends MipSelection {readonly globalMipGate:number;readonly factor:number;readonly radiusOperand:number;readonly otherOperand:number;readonly captureScale:number;readonly selectedSurfaceScale:number;readonly transformScale:number;readonly blurWord:number}
export function nativePublicBlurRadius(style:OpticalStyle,width:number,height:number):number;
export function nativeReadbackTransformScale(affine:Vec4):number;
export function nativeResolvedBlur(radius:number,context:ResolvedBlurContext):ResolvedBlurResult;
export function observedBlurWord(radius:number,transformScale?:number,surfaceScale?:number):number;
export function airTextureMipLOD(blurWord:number,distribution:number):number;
export function publicFilterScalars(style:OpticalStyle,width:number,height:number,options?:{selectedSurfaceScale?:number;transformScale?:number}):PublicFilterScalars;
export interface MountedFilterScalars {readonly snappedSize:Vec2;readonly innerAmount:number;readonly innerHeight:number;readonly bleedAmount:number;readonly bleedHeight:number;readonly shadowAmount:number;readonly shadowHeight:number;readonly radius:number;readonly refractionDistance0:number;readonly refractionDistance1:number}
export function nativeMountedFilterScalars(style:OpticalStyle,rect:Rect,displayScale:number):MountedFilterScalars;
export function nativeMipSelection(width:number,height:number,radiusOperand:number,otherOperand:number):MipSelection;
export function nativeMipSurfaceFlags(level:number,globalByte?:number):number;
export function nativeMipCaptureBounds(width:number,height:number,radiusOperand:number,otherOperand:number,bounds:Rect):MipSelection&{readonly paddedBounds:Rect};
export function nativeBlurCaller(options:BlurContext&{radius:number;captureScale:number;transformScale:number}):BlurCallerResult;
export function nativeBlurContext(style:OpticalStyle,width:number,height:number,options:BlurContext):BlurCallerResult;
export function nativeBlurAlpha(alpha:Vec4):RGBA;
export function nativeComplexRefraction(inner:number,outer:number,alpha:Vec4):number;
export interface FixedMipOptions {origin?:Vec2;step?:Vec2;base:Vec2;limits:Vec4;baseSize:Vec2;mipSize:Vec2;unorm?:boolean;noBaseMip?:boolean;levelCount?:number}
export interface FixedMipEntry {readonly level:MipLevel&{readonly sourceOrigin:Vec2;readonly sourcePitch:number|null;readonly sourcePitchXY?:Vec2};readonly encoding:"bgra8-unorm-normalized-rgba"|"rgba16float";readonly scene:ContinuousScene}
export function fixedMipScenes(src:ArrayLike<number>,w:number,h:number,options:FixedMipOptions):FixedMipEntry[];
export function fixedMipField(entries:readonly FixedMipEntry[]):Readonly<{encoding:FixedMipEntry["encoding"];uv(x:number,y:number):Vec2;continuous(x:number,y:number,lod:number,rx?:number,ry?:number):RGBA;native(x:number,y:number,lod:number):RGBA}>;
export const nativeContainerTintCurve:readonly number[];
export function nativeContainerTintMatrix(scheme:Scheme,rgba:Vec4):readonly number[]|null;
export function nativeContainerTintWeight(distance:number):number;
export function nativeContainerAppearancePlan(group:readonly Surface[]):Readonly<{tints:readonly {rgba:Vec4;visible:readonly boolean[];matrix:readonly number[]|null}[];gradientDistances:readonly number[];gradientAlpha:readonly number[];gradientCurve:readonly number[];premultiplied:boolean;clip:"destIn"|null;highlight:Readonly<Record<string,number|boolean>>}>;
export function nativeStaticTintGraph(options:{style:OpticalStyle;scheme:Scheme;opacity?:number|null;interactive?:boolean}):Readonly<{layerCount:number;filterCount:number;baseScale:number;tintMatrix:readonly number[]|null;vibrancy:readonly number[];backdropAware:boolean;scope:string}>;
/** Explicit two-style Regular light-host face. White is derived from resolved style weight; black and premultiplied fill remain explicit. */
export function nativeResolvedBackdropStyleFace(luminance:number,darkWeight:number,black:number,fill:Vec4):Readonly<{white:number;black:number;saturation:number;fill:Vec4}>;
export function nativeButtonAppearance(scheme:Scheme,pressed:boolean,resolved?:{bias:number;textAlpha?:number}):Readonly<{textMatrix:readonly number[];overlay:Readonly<{rgba:Vec4;opacity:number;matrix:readonly number[];backdropAware:boolean;clamp:boolean}>|null;backdropScalarsUnchanged:null}>;
export function nativeButtonState(state:{tracking:boolean;pressed:boolean}|undefined,event:"down"|"move"|"up"|"cancel",inside:boolean):Readonly<{tracking:boolean;pressed:boolean;activate:boolean}>;
export function nativeFiniteBlend(mode:"over"|"in",source:ArrayLike<number>,destination:ArrayLike<number>,secondary:ArrayLike<number>,covered?:boolean):{color0:RGBA;color1:RGBA};
export function nativeFirstSuccessor(source:ArrayLike<number>,destination:ArrayLike<number>):RGBA;
export function nativeSecondSuccessor(source:ArrayLike<number>,dest0:ArrayLike<number>,dest1:ArrayLike<number>,maskWord:number,options?:{covered?:boolean}):{color0:RGBA;color1:RGBA};

export type OutputFormat = "rgba16Float"|"bgra8Unorm"|"bgra8Unorm_sRGB"|"bgra10XR"|"bgra10XR_sRGB";
export const OUTPUT_FORMATS:readonly OutputFormat[];
export function decodeSRGB(x:number):number;
export function encodeSRGB(x:number):number;
export function standaloneDisplayConversion(rgba:Vec4):RGBA;
export function encodeFixedOutput(rgba:Vec4,format:OutputFormat):Uint8Array;
export type AttachmentSourceFormat = "rgba16Float"|"rgba32Float";
export function encodeFixedAttachment(bytes:Uint8Array,sourceFormat:AttachmentSourceFormat,format:OutputFormat):Uint8Array;
export function createFixedAttachmentEncoder():Promise<{adapter:AdapterInfo;encode(bytes:Uint8Array,sourceFormat:AttachmentSourceFormat,format:OutputFormat):Promise<Uint8Array>;dispose():void}>;
export interface Subpath {start:Vec2;segments:Curve[];closed:boolean}
export interface SVGOperation {subpaths:Subpath[];fill:boolean;stroke:boolean;width:number;cap:"round"|"butt"|"square";join:"round"|"bevel"|"miter";miter:number;rule:"nonzero"|"evenodd"}
export interface IconSVG {viewBox:Rect;ops:SVGOperation[];arcTolerance:number}
export function parsePath(d:string,options?:{arcTolerance?:number}):Subpath[];
export function parseIconSVG(xml:string,options?:{arcTolerance?:number}):IconSVG;
export interface StrokeUnion {entries:{curve:Curve;r:number;box:Rect}[];error:number;extent:Rect}
export function prepareStrokeUnion(svg:IconSVG):StrokeUnion;
export function strokeImplicit(model:StrokeUnion,p:Vec2,options?:{tolerance?:number}):{lower:number;upper:number;inside:boolean|null;nodes:number};
export function strokeDistance(model:StrokeUnion,p:Vec2,options?:{tolerance?:number;maxCells?:number}):{signedInterval:Vec2|null;converged:boolean;cells:number;inside:boolean|null};

/** Recovered AIR algebra with explicitly resolved sampled/destination colors and row-major matrix. */
export interface VibrantOperands { sourceAlpha:number; sampled:Vec4; destination?:Vec4; clampLimit?:number; preserveHue?:boolean; nativeFiniteAppearance?:boolean }
export interface VibrantQuery extends VibrantOperands { kind:"vibrant"; matrix:readonly number[] }
export interface HighlightOperands { field:Vec4; key:Vec4; fill:Vec4; shaping:Vec4; keyColor:Vec4; fillColor:Vec4; fwidth:number; nativeFiniteAppearance?:boolean; quadNormalConstant?:boolean; quadDerivativeResolved?:boolean }
export interface HighlightQuery extends HighlightOperands { kind:"highlight" }
export interface AppearanceResult { rgba:RGBA; discarded:boolean }
export function vibrantColorMatrix(q:VibrantOperands&{matrix:readonly number[]}):RGBA;
export function buttonVibrantLayer(q:VibrantOperands&{scheme:Scheme;pressed:boolean;layer:"text"|"overlay"}):RGBA|null;
export function tintVibrantLayer(q:VibrantOperands&{style:"regular"|"clear";scheme:Scheme;opacity?:number|null;interactive?:boolean;layer:"tint"|"vibrancy"}):RGBA|null;
export function keyFillHighlight(q:HighlightOperands):AppearanceResult;
export function createNativeAppearanceEvaluator():Promise<{adapter:AdapterInfo;evaluate(rows:readonly (VibrantQuery|HighlightQuery)[]):Promise<AppearanceResult[]>;dispose():void}>;
export function nativeRegularCapsuleResolvedBinding(size:Vec2,notification:number,scheme:Scheme):string;
export function nativeRegularCapsuleEffect(options:SurfaceOptions&{glass:Glass},notification:number):Surface;

/** Exact retained half-word C-stage compatibility, explicit unit alpha and resolved mask. */
/** Host-confirmed inactive opaque RGBA16Float capsule center; already composed face supplied. */
export interface NativeInactiveTintOptions {style:OpticalStyle;scheme:Scheme;active:false;size:Vec2;shape?:"capsule"|"circle"|"rectangle"|"rounded-rectangle";radii?:Vec4;color:ResolvedMaterialHDRColor|null}
export function nativeInactiveTintPlan(options:NativeInactiveTintOptions):Readonly<ReturnType<typeof nativeStaticTintGraph>&{matrixHalf:readonly number[]|null;color:ResolvedMaterialHDRColor|null}>;
export function nativeInactiveTintHalf(options:NativeInactiveTintOptions&{background:ArrayLike<number>}):number[];
export interface ResolvedInactiveFace {white:number;black:number;saturation:number;premultipliedFill:Vec4}
export function nativeInactiveUniformTintHalf(options:NativeInactiveTintOptions&{source:ArrayLike<number>;resolvedFace?:ResolvedInactiveFace}):number[];
export function nativeInactiveTintBytes(options:NativeInactiveTintOptions&{background:ArrayLike<number>}):number[];
export function nativeInactiveUniformTintBytes(options:NativeInactiveTintOptions&{source:ArrayLike<number>}):number[];
export type NativeCompositorQuery = {kind:"blendOver"|"blendIn";source:ArrayLike<number>;destination:ArrayLike<number>;destination1:ArrayLike<number>;covered?:boolean}| {kind:"first";source:ArrayLike<number>;destination:ArrayLike<number>}|{kind:"second";source:ArrayLike<number>;destination:ArrayLike<number>;destination1:ArrayLike<number>;maskWord:number;covered?:boolean}|(NativeInactiveTintOptions&{kind:"inactiveTint";background:ArrayLike<number>})|(NativeInactiveTintOptions&{kind:"inactiveUniformTint";source:ArrayLike<number>;resolvedFace?:ResolvedInactiveFace})|(NativeInactiveTintOptions&{kind:"inactiveTintBytes";background:ArrayLike<number>})|(NativeInactiveTintOptions&{kind:"inactiveUniformTintBytes";source:ArrayLike<number>});
export function createNativeCompositorEvaluator():Promise<{adapter:AdapterInfo;evaluate(rows:readonly NativeCompositorQuery[]):Promise<{color0:RGBA;color1:RGBA}[]>;dispose():void}>;

export interface ResolvedFilterMatrix {white:number;black:number;saturation:number;premultipliedFill:Vec4}
export interface ResolvedFilterInputs {
 layout:"base224"|"sdf272"|"sdf264";edr:number;sourceDimensions:Vec2;transformScale:number;selectedSurfaceScale:number;blurRadius:number;
 bleedOpacity:number;bleedBlurRadius:number;shadowOpacity:number;shadowBlurRadius:number;shadowOffset:Vec2;
 face:ResolvedFilterMatrix;bleed:ResolvedFilterMatrix;shadow:ResolvedFilterMatrix;bleedDarken:boolean;holdingToneEnabled:boolean;clamp:number;gamma:number;debugClampOverride?:number;resolvedAuxiliaryBlurWords?:Vec2|null;
}
export function resolveNativeFilter(template:Uint8Array,inputs:ResolvedFilterInputs):Readonly<{bytes:Uint8Array;uniforms:AirUniforms;bleed:AirBleed;scope:string}>;

export interface CapturedSdfFrameMapping {center:Vec2;unitsPerPoint:number;ySign:1|-1;fwidth:number}
export interface AppKitBindingContextV2 {readbackAffine:Vec4;selectedSurfaceScale:.125|.25;edrWord:15360;clampWord:15360;appearance:"settled-inactive";shadowFillAlpha?:.05|.1|null}
export interface AppKitBindingInputsV2 extends AppKitBindingContextV2 {style:OpticalStyle;scheme:Scheme;rect:Rect;cornerRadius:number;sourceDimensions:Vec2}
export interface AppKitCaptureV2 extends AppKitBindingContextV2 {sourceRect:Rect;capturedSdf:CapturedSdfFrameMapping}
export function resolveNativeAppKitBindingV2(input:AppKitBindingInputsV2):ReturnType<typeof resolveNativeFilter>&{readonly program:NativeBindingProgramV1;readonly sourceDimensions:Vec2};
export function renderResolvedFilterFrame(surface:Surface,source:AirMipSource,template:null,inputs:AppKitBindingContextV2,viewport:Viewport,options:BackendOptions&{sourceRect:Rect;capturedSdf:CapturedSdfFrameMapping}):Promise<{rgba:Float32Array;backend:"gpu"|"cpu";precision:PrecisionPlan}>;
export function renderResolvedFilterFrame(surface:Surface,source:AirMipSource,template:Uint8Array,inputs:ResolvedFilterInputs,viewport:Viewport,options:BackendOptions&{sourceRect:Rect;capturedSdf?:CapturedSdfFrameMapping}):Promise<{rgba:Float32Array;backend:"gpu"|"cpu";precision:PrecisionPlan}>;

export function resolveContainerBatchFilter(group:readonly Surface[],template:Uint8Array,inputs:ResolvedFilterInputs):ReturnType<typeof resolveNativeFilter>;
export function renderResolvedContainerBatchFrame(group:readonly Surface[],spacing:number,source:AirMipSource,template:Uint8Array,inputs:ResolvedFilterInputs,viewport:Viewport,options:BackendOptions&{sourceRect:Rect;tintProjection?:boolean}):ReturnType<typeof renderAirFrame>;
export * from "./shell.mjs";

/** Owned-window native endpoint profiles; fallback selection outside witnesses is portable. */
export interface WindowInactiveProfile {readonly style:OpticalStyle;readonly scheme:Scheme;readonly blurRadius:number;readonly face:Readonly<ResolvedFilterMatrix>;readonly faceRows:readonly number[];readonly vibrancyOpacity:0;readonly scope:string}
export function inactiveWindowProfile(options:{style:OpticalStyle;scheme:Scheme;size:Vec2;face?:ResolvedFilterMatrix|null}):WindowInactiveProfile;
export interface WindowInactiveOptions {sourceRect:Rect;active?:AirUniforms|null;face?:ResolvedFilterMatrix|null;selectedSurfaceScale?:number;transformScale?:number;edr?:number;complex?:boolean}
export function inactiveWindowUniforms(surface:Surface,options:WindowInactiveOptions):AirUniforms;
export interface WindowActivation {readonly requestedActive:boolean;readonly committedActive:boolean;readonly revision:number}
export function windowActivationState(active?:boolean):WindowActivation;
export function requestWindowActivation(state:WindowActivation,active:boolean):WindowActivation;
export function commitWindowActivation(state:WindowActivation,revision:number):WindowActivation;
export function windowAppearanceWeight(fromActive:boolean,toActive:boolean,progress:number):number;
export function windowGlassForeground(options:{style:OpticalStyle;scheme:Scheme;active:boolean;tintOpacity?:number|null;tintMatrix?:readonly number[]|null;surface?:never}|{surface:Surface;active:false;style?:never;scheme?:never;tintOpacity?:never;tintMatrix?:never}):Readonly<{vibrancy:readonly number[];vibrancyOpacity:number;tintMatrix:readonly number[]|null;scope:string}>;
export interface WindowFrameOptions extends WindowInactiveOptions,BackendOptions {inactive?:AirUniforms|null;inactiveBleed?:AirBleed|null}
export interface WindowTransitionOptions extends WindowFrameOptions {active:AirUniforms;activeBleed?:AirBleed|null;inactiveWeight?:number}
export function renderInactiveWindowFrame(surface:Surface,source:AirMipSource,viewport:Viewport,options:WindowFrameOptions):Promise<{rgba:Float32Array;backend:"gpu"|"cpu";precision:PrecisionPlan}>;
export function renderWindowGlassFrame(surface:Surface,source:AirMipSource,viewport:Viewport,options:WindowTransitionOptions):Promise<{rgba:Float32Array;backend:"gpu"|"cpu";precision:PrecisionPlan}>;
export function nativeWindowCapturedBinding(options:{style:OpticalStyle;scheme:Scheme;active:boolean;sourceRect?:Rect|null;edr?:number}):Readonly<{bytes:Uint8Array;uniforms:AirUniforms;bleed:AirBleed;size:readonly [240,48];style:OpticalStyle;scheme:Scheme;active:boolean;scope:string}>;
export function windowGlassForegroundQuery(appearance:ReturnType<typeof windowGlassForeground>,layer:"tint"|"vibrancy",operands:VibrantOperands):VibrantQuery|null;
export function windowGlassForegroundLayer(appearance:ReturnType<typeof windowGlassForeground>,layer:"tint"|"vibrancy",operands:VibrantOperands):RGBA|null;

/** Measured normal-size control graph; host event routing, glyph masks and unmeasured motion are explicit. */
export type NativeControlKind="button"|"segmented"|"slider"|"dropdown"|"glass-segmented"|"toolbar-segmented"|"toggle"|"glass-toggle";
export type NativeControlStyle="regular"|"clear"|"prominent";
export type NativeControlMotion="sliderTap"|"menuCancel"|"menuChoose"|"toggleSet";
export type NativeControlEvent="down"|"move"|"up"|"cancel"|"open"|"choose"|"dismiss"|"key"|"set"|"enable"|"focus"|"tick";
export type NativeControlKey="left"|"right"|"up"|"down"|"home"|"end"|"enter"|"space"|"escape";
export interface NativeControlOptions {scheme?:Scheme;style?:NativeControlStyle;count?:number;selected?:number;value?:number;steps?:number;increment?:number;enabled?:boolean;reduceMotion?:boolean;rtl?:boolean;continuous?:boolean;disabledItems?:readonly number[];time?:number}
export interface NativeControlState extends Readonly<Required<NativeControlOptions>> {readonly kind:NativeControlKind;readonly highlight:number|null;readonly from:number;readonly target:number;readonly start:number;readonly phase:"idle"|"tracking"|"open"|"closing";readonly motion:NativeControlMotion|"none";readonly focused:boolean;readonly tracking:boolean;readonly pressed:boolean;readonly dragging:boolean;readonly dragOffset:number;readonly dragTravel:number|null;readonly dragPosition:number|null;readonly thumbFrom:Vec2;readonly thumbMaterialFrom:number;readonly thumbSpring:boolean;readonly thumbCarry:number|null;readonly switchInitial:number|null;readonly motionVelocity:number|null;readonly thumbStart:number;readonly activate:boolean;readonly changed:boolean}
export interface NativeControlInput {inside?:boolean;index?:number|null;position?:number|null;travel?:number|null;thumb?:boolean;key?:NativeControlKey|null;value?:number|null;enabled?:boolean|null;focused?:boolean|null;animate?:boolean}
export interface NativeControlPose {readonly value:number;readonly opacity:number;readonly visible:boolean;readonly pressed:boolean;readonly selected:number;readonly highlight:number|null;readonly focused:boolean;readonly thumbProgress:Vec2;readonly thumbMaterial:number}
export interface NativeControlMatrix {readonly matrix:readonly number[];readonly clampLimit:number}
/** Explicit settled fresh-mount native delegate notification (1/64 lattice), not inferred from arbitrary RGB. */
export interface NativeControlWrapperFeedback {readonly notification:number;readonly contextGamma:number;readonly freshMount:true;readonly settled:true}
export interface NativeControlWrapperAppearance {readonly notification:number;readonly target:number;readonly branch:Scheme;readonly active:boolean;readonly face:ResolvedFilterMatrix;readonly shadow:ResolvedFilterMatrix;readonly bleed:ResolvedFilterMatrix;readonly rawShadowAlpha:number;readonly clamp:number;readonly scalars:NativeMaterialScalars}
export interface NativeControlLayout {readonly windowActive:boolean;readonly wrapperFeedback?:NativeControlWrapperFeedback;readonly kind:NativeControlKind;readonly scheme:Scheme;readonly rtl:boolean;readonly rect:Rect;readonly regions:Readonly<{items:readonly Rect[];thumb:Rect|null;track:Rect|null;popup:Rect|null;menuSeparators?:readonly Readonly<{index:number;rect:Rect}>[];menuClip?:Rect;menuScrollArrows?:readonly Readonly<{direction:"up"|"down";rect:Rect;glyph:Rect}>[]}>;readonly solid:readonly Readonly<{id:string;rect:Rect;radius:number;color:Vec4;opacity:number;shadowSigma?:number}>[];readonly glass:readonly Readonly<{id:string;rect:Rect;radius:number;profile:NativeControlStyle|"menu"|"slider-thumb";pressed:boolean;opacity:number}>[];readonly backdrop:Readonly<{id:string;rect:Rect;radius:number;profile:"control-wrapper"|"toolbar-wrapper";pressed:boolean;opacity:number}>|null;readonly appearance:Readonly<{text:NativeControlMatrix;overlay:NativeControlMatrix|null;tint:NativeControlMatrix|null}>|null;readonly pose:NativeControlPose}
export interface NativeControlBinding {readonly resolvedWrapper?:NativeControlWrapperAppearance;readonly uniforms:AirUniforms;readonly bleed:AirBleed;readonly foreground?:AirForegroundUniforms;readonly sourceRect:Rect;readonly scope:string;readonly captured:boolean}
export const CONTROL_EVIDENCE:Readonly<{scope:string;sliderSeries:number;runs:number;observations:number;curves:Readonly<Record<Exclude<NativeControlMotion,"toggleSet">,readonly Vec2[]>>;profiles:Readonly<Record<string,unknown>>}>;
export function nativeControlTiming(kind:NativeControlMotion,elapsed:number):number;
export function nativeControlState(kind:NativeControlKind,options?:NativeControlOptions):NativeControlState;
export function nativeControlPose(state:NativeControlState,time?:number):NativeControlPose;
export function advanceNativeControl(state:NativeControlState,event:NativeControlEvent,time:number,options?:NativeControlInput):NativeControlState;
export function nativeButtonRadius(height:number):number;
export function glassSegmentLayerMatrix(scheme:Scheme,role:string):NativeControlMatrix|null;
export function nativeControlLayout(state:NativeControlState,options:{rect:Rect;accent?:Vec4;windowActive?:boolean;wrapperFeedback?:NativeControlWrapperFeedback;time?:number;menuWidth?:number;rowHeight?:number;menuGap?:number;resolvedButtonAppearance?:{bias:number;textAlpha?:number};appKitGeometry?:{kind:"segmented";widths:readonly number[]}|{kind:"slider-rest";displayScale:2}|{kind:"menu-rows";separators:readonly number[];origin?:Vec2;separatorColor?:Vec4;viewport?:Readonly<{height:number;offset:number;up:boolean;down:boolean}>}}):NativeControlLayout;
export function nativeControlHitTest(layout:NativeControlLayout,point:Vec2):Readonly<{inside:boolean;index:number|null;thumb:boolean;position:number|null;travel:number|null}>;
export function nativeControlOptics(profile:NativeControlStyle|"menu"|"slider-thumb"|"control-wrapper"|"toolbar-wrapper",scheme:Scheme,options:{sourceRect:Rect;pressed?:boolean;edr?:number;face?:{white:number;black:number;saturation:number;fill:Vec4}|null;selectedSurfaceScale?:number|null;captured?:boolean;size?:Vec2|null;wrapperFeedback?:NativeControlWrapperFeedback;windowActive?:boolean;sourceDimensions?:Vec2}):NativeControlBinding;
export function nativeControlMatrix(profile:NativeControlStyle|"menu"|"slider-thumb"|"toggle-thumb"|"glass-segmented"|"glass-toggle",scheme:Scheme,index:number):Readonly<{matrix:readonly number[];backdropAware:boolean|null;clampLimit:number|null}>;
export function nativeControlForegroundQuery(layout:NativeControlLayout,layer:"text"|"overlay"|"tint",operands:VibrantOperands):VibrantQuery|null;
export function renderNativeControlFrame(layout:NativeControlLayout,scene:ContinuousScene|null,viewport:Viewport,options?:BackendOptions&{foregroundCoverage?:(x:number,y:number,index:number,sampleX:number,sampleY:number)=>number;source?:{source:AirMipSource;sourceRect:Rect;edr?:number}|null;bindings?:Readonly<Record<string,{uniforms:AirUniforms;bleed?:AirBleed|null;foreground?:AirForegroundUniforms;sourceRect?:Rect}>>}):Promise<Float32Array>;

/** Finite public Metal blit model; not private Glass blur selection. */
/** One separately submitted public blit level; fused multi-level generation is not inferred. */
export function nativePublicBlitXRDownsample(bytes:Uint8Array,width:number,height:number,format:"bgra10XR"|"bgra10XR_sRGB"):{width:number;height:number;values:Uint8Array};
export function nativePublicBlitBGRA8SRGBDownsample(bytes:Uint8Array,width:number,height:number):{width:number;height:number;values:Uint8Array};
export function nativePublicBlitBGRA8Downsample(bytes:Uint8Array,width:number,height:number):{width:number;height:number;values:Uint8Array};
export function nativePublicBlitHalfDownsample(words:ArrayLike<number>,width:number,height:number):{width:number;height:number;words:Uint16Array};

/** Host-resolved public toolbar controls, independent of private geometry generation. */
export type ToolbarVisibility = "automatic"|"visible"|"hidden";
export type ToolbarSpacerSizing = "fixed"|"flexible";
export interface AppKitToolbarItemAppearance { readonly style:"plain"|"prominent"; readonly backgroundTintColor:Vec4|null; readonly bordered:boolean }
export interface ToolbarItem { readonly kind:"item";readonly id:string;readonly group:string;readonly visibility?:ToolbarVisibility;readonly eligible:boolean;readonly automaticVisible:boolean;readonly appearance?:Partial<AppKitToolbarItemAppearance> }
export interface ToolbarSpacer { readonly kind:"spacer";readonly sizing:ToolbarSpacerSizing;readonly placement:string }
export interface ToolbarBackgroundGroup {readonly group:string;readonly ids:readonly string[];readonly visible:boolean;readonly style:"plain"|"prominent";readonly backgroundTintColor:Vec4|null}
export function sharedBackgroundVisibility(item:ToolbarItem,value:ToolbarVisibility):Readonly<ToolbarItem>;
export function toolbarSpacer(sizing?:ToolbarSpacerSizing,placement?:string):ToolbarSpacer;
export const appKitGlassBezelStyle:16;
export function appKitGlassButtonEffect(options:{rect:Rect;radii:Vec4;scheme?:Scheme;tintColor?:Vec4|null}):Surface;
export function appKitToolbarItemAppearance(options?:Partial<AppKitToolbarItemAppearance>):AppKitToolbarItemAppearance;
export function toolbarBackgroundPlan(entries:readonly (ToolbarItem|ToolbarSpacer)[]):readonly ToolbarBackgroundGroup[];
export function toolbarGlassBackground(group:ToolbarBackgroundGroup,options:{rect:Rect;radii:Vec4;scheme?:Scheme;accentColor?:Vec4|null}):Surface|null;
export interface PresentationPlanOptions {rect:Rect;clip:Rect;origin?:Vec2;logicalWidth:number;pixelRatio?:number;samples?:number;tileSize?:number;maxPixels?:number}
export interface PresentationTile {readonly pixel:readonly [number,number,number,number];readonly bounds:readonly [number,number,number,number];readonly viewport:Readonly<Viewport>}
export interface PresentationPlan {readonly rate:number;readonly pixelRatio:number;readonly pixels:number;readonly tiles:readonly PresentationTile[]}
export type PresentationFrame=Float32Array|Float64Array|Uint8ClampedArray|{rgba:Float32Array|Float64Array|Uint8ClampedArray};
export function planPresentation(options:PresentationPlanOptions):PresentationPlan;
export function presentationRGBA8(frame:PresentationFrame,width:number,height:number):Uint8ClampedArray;
export interface FramePresenter {readonly lastPlan:PresentationPlan|null;draw(options:{logicalWidth:number;origin?:Vec2;samples?:number}):Promise<PresentationPlan>;invalidate():void;whenIdle():Promise<PresentationPlan|null>;dispose():void}
export function createFramePresenter(host:HTMLElement,provider:(viewport:Readonly<Viewport>,context:{revision:number;isCurrent:()=>boolean})=>PresentationFrame|Promise<PresentationFrame>,options?:{tileSize?:number;maxPixels?:number;retainLastFrame?:boolean;trackGeometry?:boolean;onError?:(error:unknown)=>void}):FramePresenter;

/** Explicit target analytic SDF prefix; positions are native centered coordinates. */
export interface NativeSdfPrefix {readonly mode:4|-4|5|-5;readonly halfExtents:Vec2;readonly normalBlend:number;readonly normalMatrix:Vec4;readonly lanes:Vec4}
export function decodeNativeSdfPrefix(bytes:Uint8Array):NativeSdfPrefix;
export function nativeSdfMode(raw:Vec4,options:{representation:"cached-f32"|"indirect-f64";secondPairFloor?:number}):Readonly<{normalized:Vec4;mode:4|5}>;
export function nativeSdfMaterialize(options:({mode:4;radius:number}|{mode:5;normalized:Vec4})&{shapeFlags:number;scale:number;halfExtents:Vec2}):Readonly<{mode:4|5;lanes:Vec4;extent:number}>;
export function nativeSdfTransform(transform?:Vec4|null):Readonly<{normalMatrix:Vec4;areaScale:number;reciprocalAxisScale:number}>;
export function nativeSdfHalfExtents(size:Vec2,areaScale:number,inset:number):Vec2;
export function nativeSdfSelectShape(options?:{radiusBits?:number|null;sourceSize?:Vec2|null;cachedRadii?:Vec4|null;indirectRadii?:Vec4|null}):Readonly<{mode:4;radius:number}|{mode:5;normalized:Vec4}>;
export function nativeSdfBounds(options:{bounds:Vec4;offset:Vec2;areaScale:number;faceOutset:number;shiftedOutset:number}):Readonly<{faceBounds:Vec4;shiftedBounds:Vec4;unionBounds:Vec4}>;
export function nativeSdfScissor(clippedBounds:Vec4):Vec4;
export function nativeSdfResolvedPrefix(options:({mode:4;radius:number}|{mode:5;normalized:Vec4})&{transform?:Vec4|null;size:Vec2;inset:number;shapeFlags:number;normalBlend:number;faceEnabled:boolean}):Uint8Array;
export type MountedShape="rectangle"|"capsule"|"circle"|"continuous"|"circular"|"uneven"|"triangle";
export interface MountedShapeElement {readonly mode:"bounds"|"contents";readonly cornerCurve:"continuous"|"circular";readonly elementBounds:Vec4;readonly elementPosition:Vec2;readonly cornerRadius:number;readonly contentsOneValueDistance:number;readonly contentsZeroValueDistance:number;readonly scalars:MountedFilterScalars}
export function nativeMountedShapeBounds(shape:MountedShape,layoutSize:Vec2):Vec4;
export function nativeMountedShapeElement(shape:MountedShape,style:OpticalStyle,backdropBounds:Vec4,radius:number,displayScale:number):MountedShapeElement;
export type PublicMountedShapeRoute=MountedShape|"circularCapsule"|"equalUneven"|"circularUneven";
export interface PublicMountedShapeState {readonly mode:"bounds"|"contents";readonly cornerCurve:"continuous"|"circular";readonly elementBounds:Vec4;readonly elementPosition:Vec2;readonly cornerRadius:number;readonly contentsOneValueDistance:number;readonly contentsZeroValueDistance:number;readonly contentsScale:1|2;readonly contentImage:ObservedSdfContentImage|null}
export function nativePublicMountedShapeRoute(shape:PublicMountedShapeRoute,style:OpticalStyle,backdropBounds:Vec4,radius:number):PublicMountedShapeState;
export interface PublicAnalyticRadiusCandidate {readonly radiusBits:number;readonly maskedShapeWord:0|1}
export function nativePublicAnalyticRadiusCandidate(shape:PublicMountedShapeRoute,backdropBounds:Vec4,radius:number):PublicAnalyticRadiusCandidate|null;
export interface MountedAffine {readonly lanes:Vec4;readonly position:Vec2}
export function nativeMountedAffine(affine:readonly [number,number,number,number,number,number],baseOrigin:Vec2,layoutWidth:number,rtl?:boolean):MountedAffine;
export type PublicAffine=readonly [number,number,number,number,number,number];
export function nativePublicAffineConcat(first:PublicAffine,second:PublicAffine):PublicAffine;
export function nativePublicAffinePoint(transform:PublicAffine,point:Vec2):Vec2;
export interface NativePublicRectRelations {readonly standardizedA:Vec4;readonly standardizedB:Vec4;readonly intersection:Vec4|null;readonly union:Vec4;readonly intersects:boolean;readonly intersectionEmpty:boolean}
export function nativePublicRectRelations(a:Vec4,b:Vec4):NativePublicRectRelations;
export function nativePublicRectTransform(r:Vec4,t:PublicAffine):Vec4;
export interface MountedAffineChain extends MountedAffine {readonly discarded:number}
export function nativeMountedAffineChain(stages:readonly PublicAffine[],baseOrigin:Vec2,layoutWidth:number,rtl?:boolean):MountedAffineChain;
export interface ObservedSdfContentImage {readonly width:number;readonly height:number;readonly bytesPerRow:number;readonly bitsPerComponent:10;readonly bitsPerPixel:32;readonly alphaInfo:6;readonly colorSpace:"kCGColorSpaceSRGB"}
export function nativeObservedSdfContentImage(elementSize:Vec2):ObservedSdfContentImage;
export function nativeMountedTransformedShapeBounds(shape:MountedShape,layoutSize:Vec2,affine:readonly [number,number,number,number,number,number],displayScale:number):Vec4;
export interface NativeSdfDescriptorInput {
 layerFlagsHigh:number;layerFlagsByte:number;shapeFlagsWord:number;descriptorBounds:Vec4;layerBounds?:Vec4|null;
 transform?:Vec4|null;offset:Vec2;faceOutset:number;shiftedOutset:number;clipAccepted:boolean;clippedBounds?:Vec4;
 surfacePresent:boolean;radiusBits?:number|null;cachedRadii?:Vec4|null;indirectRadii?:Vec4|null;normalBlend:number;
}
export interface NativeSdfGrid {readonly x:readonly number[];readonly y:readonly number[];readonly sdfX:readonly number[];readonly sdfY:readonly number[]}
export type NativeSdfPrepared = Readonly<{status:"alternate"}|{status:"culled";bounds:ReturnType<typeof nativeSdfBounds>}|{status:"ready";bounds:ReturnType<typeof nativeSdfBounds>;scissor:Vec4;transform:ReturnType<typeof nativeSdfTransform>;shapeFlags:number;halfExtents:Vec2;unInsetHalfExtents:Vec2;materialExtent:number;threshold:number;shifted:boolean;route:"split-shifted"|"split-face"|"whole-shifted"|"whole-face"|"direct";gridSize:0|2|4|6;grid:NativeSdfGrid|null;prefix:Uint8Array}>;
export function nativeSdfPrepare(input:NativeSdfDescriptorInput):NativeSdfPrepared;
export function nativeSdfBindPrefix(template:Uint8Array,prefix:Uint8Array):Uint8Array;
export type NativeSdfDrawRoute="split-shifted"|"split-face"|"whole-shifted"|"whole-face"|"direct";
export interface NativeSdfDrawBindingV1 {readonly mode:4|-4|5|-5|0|1;readonly helper:"quad-indices"|"one-part-rect";readonly argument3:number;readonly argument4:number;readonly binding:Uint8Array}
export function nativeSdfResolvedGridV1(bounds:ReturnType<typeof nativeSdfBounds>,scale:number,half:Vec2,threshold:number,route:NativeSdfDrawRoute):Readonly<NativeSdfGrid>|null;
export function nativeSdfDrawBindingsV1(template:Uint8Array,options:{prefix:Uint8Array;route:NativeSdfDrawRoute;backend:false;splitFaceComparator?:Vec2}):readonly NativeSdfDrawBindingV1[];
export interface NativeSdfMeshV1 {readonly vertexStride:32;readonly vertices:Float32Array;readonly draws:readonly Readonly<{quads:Uint16Array;indices:Uint16Array}>[]}
export function nativeSdfMeshV1(grid:NativeSdfGrid,options:{transformedPositions:readonly Vec4[];reciprocal:Vec2;negativeOrigin:Vec2;scale:number;route:"split-shifted"|"whole-shifted"}):Readonly<NativeSdfMeshV1>;
export function nativeSdfField(prefix:NativeSdfPrefix,point:Vec2):{distance:number;opticalNormal:Vec2};
export function nativeSdfAirPoint(prefix:NativeSdfPrefix,options:{position:Vec2;uv:Vec2;fwidth:number;shadowOffset?:Vec2}):AirPoint;
/** Bounded native public Path controls; not the private optical field. */
export type PublicPathShape = "rectangle"|"circle"|"capsule"|"capsule-circular"|"continuous"|"circular"|"uneven-continuous"|"uneven-circular";
export interface PublicPathElement {kind:0|1|2|3|4;points:Vec2[]}
export function nativePublicPath(shape:PublicPathShape,rect:Vec4,radii?:Vec4,transform?:readonly [number,number,number,number,number,number]):PublicPathElement[];
export function nativePublicOutline(shape:PublicPathShape,rect:Vec4,radii?:Vec4,transform?:readonly [number,number,number,number,number,number]):Contours;

/** Explicit finite native Path command storage; nonempty closed subpaths. */
export function nativePublicPathElements(elements:readonly PublicPathElement[],transform?:readonly [number,number,number,number,number,number]):PublicPathElement[];

/** Resolved CPU scalar path; renderer reciprocal override is instruction-derived. */
export function nativeCaptureScale(rawLayerScale:number,rendererReciprocal?:number):number;
/** Explicit helper coordinates and flags; no resource allocation or viewport density inferred. */
export function nativeCaptureDescriptor(options:{rawLayerScale:number;rendererReciprocal?:number;helperWidth:number;helperHeight:number;bounds:Rect;radius:number;otherRadius:number;readbackAffine:readonly [number,number,number,number];globalMipGate?:number;surfaceFlags:number}):BlurCallerResult&{readonly paddedBounds:Rect};

/** Resolved local binary64 capture-grid snap; not the native resource allocation descriptor. */
export function nativeCaptureGridRect(bounds:Rect,gridStep:number,bypass?:boolean):Rect;

/** Resolved caller Surface fields, not allocation dimensions or a Metal resource identity. */
export interface CaptureSurfaceWords {readonly gateWords:readonly [number,number];readonly heightWord:number;readonly bounds:Rect;}
/** Null denotes the retained early-return branch, not an absent existing cached resource. */
export function nativeCaptureSurfaceDescriptor(options:{surface:CaptureSurfaceWords|null;rawLayerScale:number;preMipmapScale:number;rendererReciprocal?:number;radius:number;otherRadius:number;readbackAffine:readonly [number,number,number,number];globalMipGate?:number;surfaceFlags:number}):(BlurCallerResult&{readonly paddedBounds:Rect;readonly preMipmapScale:number})|null;

/** Explicit public encoded source contract. No automatic Glass source selection. */
export type NativeEncodedFormat = "bgra8Unorm" | "bgra8Unorm_sRGB" | "bgra10XR" | "bgra10XR_sRGB";
export class NativeEncodedMipTexture {
 constructor(format:NativeEncodedFormat,levels:ReadonlyArray<{width:number;height:number;values:Uint8Array}>);
 readonly format:NativeEncodedFormat; readonly count:number;
 sampleFloat32(u:number,v:number,lod:number):RGBA;
 sampleHalf(u:number,v:number,lod:number):RGBA;
}

/** Instruction-derived explicit aggregate operands, not a native footprint producer. */
export type ResolvedBackdropReduction = {kind:"bgra8";bgra:readonly [number,number,number,number]} | {kind:"rgba-sums";rgba:readonly [number,number,number,number];scale:number} | {kind:"luma-alpha-tiles";tiles:ReadonlyArray<readonly [number,number]>;count:number;scale:number};
export function nativeResolvedBackdropReduction(input:ResolvedBackdropReduction):number;
export function nativeBackdropObserverTarget(notification:number):number;
/** Admission is explicitly host supplied; native scheduler is not inferred. */
export function resolvedBackdropDelivery(input:ResolvedBackdropReduction,delivery:"accepted"|"stale"|"cancelled"):Readonly<{delivery:"accepted"|"stale"|"cancelled";raw:number|null;notification:number|null;target:number|null}>;


export interface NativeMaterialScalars {readonly style:OpticalStyle;readonly scheme:Scheme;readonly profile:"active"|"inactive";readonly filter:ContainerFilterScalars;readonly refractionDistance0:number;readonly refractionDistance1:number;readonly blurDistances:readonly number[];readonly blurOpacities:readonly number[];readonly refractionOpacity:number;readonly sdrGradientDistances:Vec2;readonly sdrHoldingToneEnabled:boolean;readonly sdrHoldingToneWhite:number;readonly shadowDistanceOffset:number;readonly faceOpacity:number;readonly bleedDistances:Vec2;readonly clampPreserveHue:boolean;readonly maxHeadroom:number}
export function nativeMaterialScalars(style:OpticalStyle,scheme:Scheme,profile:"active"|"inactive",minDimension:number,maxDimension:number,displayScale:number):NativeMaterialScalars;
export function nativeAppKitInactiveMaterial(style:OpticalStyle,scheme:Scheme,rect:Rect):Readonly<{frame:Rect;material:NativeMaterialScalars;rawLayerScale:number;empty:boolean}>;
export interface NativeMaterialBlurChainOptions {radius:number;otherRadius:number;rawLayerScale:number;rendererReciprocal:number;helperWidth:number;helperHeight:number;readbackAffine:Vec4;globalMipGate:number;preMipmapScale?:number;renderAffine?:Vec4}
export interface NativeMaterialBlurChainResult extends BlurCallerResult {readonly physicalRadius:number;readonly groupRadius:number;readonly groupOtherRadius:number;readonly preMipmapScale:number;readonly renderTransformScale:number;readonly uniformFactor:number;readonly blurWordBits:number}
export function nativeMaterialBlurChain(options:NativeMaterialBlurChainOptions):NativeMaterialBlurChainResult;
export function nativeBindMaterialBlurWord(template:Uint8Array,blurWordBits:number):Uint8Array;

export type NativeBindingLayoutV1="base224"|"sdf264"|"sdf272"|"base80"|"sdf128";
export interface NativeBindingFieldV1{readonly name:string;readonly offset:number;readonly lanes:number;readonly width:2|4}
export interface NativeBindingWordsV1{readonly layout:NativeBindingLayoutV1;readonly fields:Readonly<Record<string,ArrayLike<number>>>;readonly padding:ArrayLike<number>}
export interface NativeBindingRouteV1{bleedPositive:boolean|null;edrWord:number;nativeFiniteRefraction?:boolean;nativeFiniteForeground?:boolean;nativeFiniteBackground?:boolean}
export interface NativeBindingProgramV1{readonly version:1;readonly programId:number;readonly shader:string;readonly precision:"lph";readonly typeInfoIndex:number;readonly recordFlags:number;readonly argumentIndex:1;readonly argumentBytes:number;readonly argumentAlignment:16;readonly edrIndex:6;readonly edrWord:number;readonly sourceUnit:0;readonly sampledSdfUnit:1|null;readonly sourceTextureIndex:3;readonly sampledSdfTextureIndex:4|null}
export function nativeBindingLayoutV1(layout:NativeBindingLayoutV1):Readonly<{version:1;layout:NativeBindingLayoutV1;size:number;analytic:boolean;foreground:boolean;fields:readonly NativeBindingFieldV1[];paddingOffset:number;paddingLength:number;edrSize:2;alignment:16}>;
export function unpackNativeBindingV1(bytes:Uint8Array,layout:NativeBindingLayoutV1):NativeBindingWordsV1;
export function packNativeBindingV1(binding:NativeBindingWordsV1):Uint8Array;
export function nativeBindingProgramV1(route:NativeBindingRouteV1&{layout:NativeBindingLayoutV1}):NativeBindingProgramV1;
export function decodeNativeBindingV1(binding:NativeBindingWordsV1,route:NativeBindingRouteV1):Readonly<{bytes:Uint8Array;program:NativeBindingProgramV1;uniforms?:AirUniforms;bleed?:AirBleed;foreground?:AirForegroundUniforms;finiteRefraction?:FiniteRefractionState}>;
export interface BackgroundScalarsV1{innerAmount:number;innerHeight:number;outerAmount:number;outerHeight:number;thresholds:Vec2;bleedAmount:number;bleedHeight:number;shadowAmount:number;shadowHeight:number;shadowRadius:number;shadowContribution:number;blurAlphas:Vec4;blurDistances:Vec4;bleedDistances:Vec2;faceOpacity:number;shadowDistanceOffset:number;refractionOpacity:number;holdingDistances:Vec2;holdingWhite:number;preserveHue:boolean}
export function resolveNativeBackgroundBindingV1(binding:NativeBindingWordsV1,inputs:ResolvedFilterInputs,scalars:BackgroundScalarsV1):ReturnType<typeof resolveNativeFilter>;
export interface MaterialBindingContextV1 {style:OpticalStyle;scheme:Scheme;profile:"active"|"inactive";minDimension:number;maxDimension:number;displayScale:number}
export function resolveNativeMaterialBackgroundBindingV1(binding:NativeBindingWordsV1,inputs:Omit<ResolvedFilterInputs,"blurRadius"|"bleedOpacity"|"bleedBlurRadius"|"shadowOpacity"|"shadowBlurRadius"|"holdingToneEnabled">,context:MaterialBindingContextV1):ReturnType<typeof resolveNativeFilter>;
export function nativeEnvelopeHalfV1(distanceWord:number,amountWord:number,invHeightWord:number):Readonly<{t:number;radicand:number;root:number;shift:number;distance:number}>;
export function createNativeBindingEvaluatorV1():Promise<{adapter:AdapterInfo;pack(bindings:readonly {binding:NativeBindingWordsV1;route:NativeBindingRouteV1}[]):Promise<{bytes:Uint8Array;program:NativeBindingProgramV1}[]>;envelope(queries:readonly (readonly [number,number,number])[]):Promise<number[][]>;dispose():void}>;

export function nativeBindingDisplacementV1(affine:Vec4,dimensions:Vec2):Uint8Array;

/** Explicit resolved scalar temporal integration, not automatic native graph clock or material selection. */
export type ResolvedTemporalAnimation=({readonly kind:"cubic";readonly controls:readonly [number,number,number,number];readonly duration:number}|{readonly kind:"circular";readonly curve:ResolvedCircularKind;readonly duration:number}|{readonly kind:"spring";readonly parameters:ResolvedSpringParameters}|{readonly kind:"interpolating";readonly parameters:ResolvedInterpolatingSpringParameters})&{readonly wrappers?:readonly ResolvedAnimationStackWrapper[]};
export type ResolvedNativeAnimationPreset="default"|"spring"|"smooth"|"snappy"|"bouncy"|"interactiveSpring"|"linear"|"easeIn"|"easeOut"|"easeInOut";
export function resolvedNativeAnimationPreset(name:ResolvedNativeAnimationPreset):ResolvedTemporalAnimation;
export type ResolvedNativeAnimationDescriptor=({readonly kind:"default"}|{readonly kind:"spring";readonly parameters:ResolvedSpringParameters}|{readonly kind:"interpolating";readonly parameters:ResolvedInterpolatingSpringParameters}|{readonly kind:"cubic";readonly coefficients:readonly [number,number,number,number,number,number];readonly duration:number}|{readonly kind:"circular";readonly curve:ResolvedCircularKind;readonly duration:number})&{readonly wrappers?:readonly ResolvedAnimationStackWrapper[]};
export function resolvedNativeAnimationDescriptor(descriptor:ResolvedNativeAnimationDescriptor):ResolvedTemporalAnimation;
export type ResolvedTemporalAnimationEntry={readonly id:string}&({readonly animation:ResolvedTemporalAnimation;readonly descriptor?:never}|{readonly descriptor:ResolvedNativeAnimationDescriptor;readonly animation?:never});
export interface ResolvedTemporalState {readonly time:number;readonly dispatchTime:number;readonly position:number;readonly target:number;readonly origin:number;readonly start:number;readonly logicalComplete:boolean;readonly finished:boolean;readonly animation:ResolvedTemporalAnimation|null;readonly animationID:string|null;readonly sampleAnimationID:string|null;readonly sampleTime:number|null;readonly childTime:number|null;readonly sampledPosition:number|null;readonly childPosition:number|null;readonly velocity:number|null;readonly velocitySingular:boolean;readonly eventID:number;readonly sourceGeneration:number|null;readonly pending:ResolvedScheduledInput|null;readonly values:readonly string[];readonly stack:ResolvedAnimationStackState;readonly spring:ResolvedSpringState;}
export interface ResolvedTemporalVisit {readonly eventID:number;readonly root:ResolvedAnimationTransaction;readonly operations:readonly ResolvedTraversalOperation[];readonly target:number;readonly animations?:readonly ResolvedTemporalAnimationEntry[];readonly merge?:boolean;}
export interface ResolvedTemporalTrack {readonly stage:number;readonly kind:"coverage"|"edr"|"sdfX";readonly from:number;readonly to:number;}
export interface ResolvedTemporalFrameOptions extends BackendOptions {state:ResolvedTemporalState;time:number;visit?:ResolvedTemporalVisit|null;sourceGeneration:number;sourceRect:Rect;finiteSpatial:FiniteSpatialFrame;tracks?:readonly ResolvedTemporalTrack[];}
export function resolvedTemporalZero(value?:number):ResolvedTemporalState;
export function resolvedTemporalStep(state:ResolvedTemporalState,time:number,visit?:ResolvedTemporalVisit|null):ResolvedTemporalState;
export function resolvedTemporalSpatialStages(stages:readonly FiniteSpatialStage[],tracks:readonly ResolvedTemporalTrack[],position:number):FiniteSpatialStage[];
export function renderResolvedTemporalFrame(surface:Surface,source:AirMipSource,viewport:Viewport,options:ResolvedTemporalFrameOptions):Promise<{rgba:Float32Array;backend:"gpu"|"cpu";precision:PrecisionPlan;stageWords?:Uint16Array[];state:ResolvedTemporalState;sourceGeneration:number;sourceChanged:boolean;positionChanged:boolean;currentCaptures:number;reusedPriorFrame:false}>;
export type ResolvedTemporalDispatchAction={readonly kind:"write";readonly input:{readonly eventID:number;readonly root:ResolvedAnimationTransaction;readonly target:number;readonly values:readonly string[]}}|{readonly kind:"drain"};
export interface ResolvedTemporalDispatchPlan {readonly operations:readonly ResolvedTraversalOperation[];readonly animations?:readonly ResolvedTemporalAnimationEntry[];}
export function resolvedTemporalDispatch(state:ResolvedTemporalState,time:number,action:ResolvedTemporalDispatchAction,plan:ResolvedTemporalDispatchPlan):ResolvedTemporalState;
/** Explicit, resolved axis-aligned public view hierarchy, not a native event source. */
export interface OwnedHitView {
  readonly id:string;
  readonly frame:Vec4;
  readonly bounds:Vec4;
  readonly flipped:boolean;
  readonly hidden:boolean;
  readonly contentWrapper:boolean;
  readonly children:readonly OwnedHitView[];
}
export interface OwnedViewHit { readonly id:string; readonly local:Vec2 }
export function nativeOwnedViewHitTest(root:OwnedHitView,point:Vec2,parentFlipped?:boolean):Readonly<OwnedViewHit>|null;
/** Programmatic public enabled owned-control binding route, not event dispatch. */
export type OwnedControlActionInput =
  {readonly eventID:number;readonly enabled:true}&
  ({readonly kind:"switch";readonly previous:boolean;readonly requested:boolean}|
   {readonly kind:"slider"|"picker";readonly previous:number;readonly requested:number});
export interface OwnedControlActionResult { readonly eventID:number; readonly kind:OwnedControlActionInput["kind"];readonly value:boolean|number;readonly bindingTransaction:ResolvedAnimationTransaction|null; }
export function nativeOwnedControlAction(input:OwnedControlActionInput):Readonly<OwnedControlActionResult>;

/** Caller-confirmed enabled active/key Regular or Clear button; explicit signed bias. */
export function nativeActiveButtonOperands(bias:number):Readonly<{bias:number;textAlpha:number}>;
export interface OwnedAffineHitView {
 readonly id:string; readonly hitRect:Vec4;
 readonly frameToWindow:readonly [number,number,number,number,number,number];
 readonly localToWindow:readonly [number,number,number,number,number,number];
 readonly flipped:boolean; readonly hidden:boolean; readonly contentWrapper:boolean;
 readonly children:readonly OwnedAffineHitView[];
}
export function nativeOwnedAffineHitTest(root:OwnedAffineHitView,point:Vec2):Readonly<OwnedViewHit>|null;
export interface OwnedDirectEventState {readonly capture:string|null;readonly button:"left"|"right"|null;readonly lastLeft:string|null;readonly clickCount:0|1|2}
export interface OwnedDirectEventInput {readonly kind:"move"|"down"|"drag"|"up"|"rightDown"|"rightDrag"|"rightUp";readonly clickCount:number;readonly hit:string|null;readonly firstResponder:string|null}
export function nativeOwnedDirectEvent(state:OwnedDirectEventState|undefined,event:OwnedDirectEventInput):Readonly<{state:Readonly<OwnedDirectEventState>;target:string|null}>;

/** Explicit active owned SwiftUI rectangular hover, not private optical focus. */
export type OwnedHoverCallback = Readonly<{kind:"active";point:Vec2}|{kind:"enter"|"exit"|"ended"}>;
export function nativeOwnedHover(previous:Vec2|null,rect:Rect,pointer:Vec2):Readonly<{point:Vec2|null;callbacks:readonly OwnedHoverCallback[]}>;
/** Explicit finite half transport of observed enabled active button matrices. */
export function nativeActiveButtonFiniteMatrix(scheme:"dark"|"light",pressed:boolean,layer:"text"|"overlay"):readonly number[]|null;
export type OwnedPressEvent = "down"|"move"|"up"|"disable"|"enable"|"directEscape"|"keyLost"|"keyRestored";
export type OwnedPressState = Readonly<{enabled:boolean;tracking:boolean;pressed:boolean;activate:boolean}>;
export function nativeOwnedPress(state:OwnedPressState|undefined,event:OwnedPressEvent,inside:boolean):OwnedPressState;

/** Observed owned 2x window facts, distinct from responder focus and display animation. */
export interface NativeWindowObservation {readonly appActive:boolean;readonly frontmost:boolean;readonly key:boolean;readonly main:boolean;readonly visible:boolean;readonly scheme:Scheme;readonly displayScale:number}
export interface NativeWindowSelection {readonly active:boolean;readonly scheme:Scheme}
export interface NativeWindowMaterialState {readonly requested:NativeWindowSelection;readonly committed:NativeWindowSelection;readonly revision:number}
export function nativeWindowMaterialState(observation:NativeWindowObservation):NativeWindowMaterialState;
export function requestNativeWindowMaterial(state:NativeWindowMaterialState,observation:NativeWindowObservation):NativeWindowMaterialState;
export function commitNativeWindowMaterial(state:NativeWindowMaterialState,revision:number):NativeWindowMaterialState;
export function nativeWindowStateScalars(state:NativeWindowMaterialState,style:OpticalStyle,minDimension:number,maxDimension:number):NativeMaterialScalars;
export function nativeWindowStateBinding(state:NativeWindowMaterialState,options:{style:OpticalStyle;size:Vec2;sourceRect?:Rect|null;edr?:number}):ReturnType<typeof nativeWindowCapturedBinding>;
export function nativeWindowStateForeground(state:NativeWindowMaterialState,style:OpticalStyle):ReturnType<typeof windowGlassForeground>;


/** Explicit settled material branch and quantized feedback target; light shadow alpha remains host-resolved. */
export interface WindowFeedbackV2 {luminance:number;branch?:Scheme;freshMount?:boolean;shadowFillAlpha?:number|null;inactiveFaceBlack?:number|null}
export interface WindowAppearanceOptionsV2 {style:OpticalStyle;dimension:number;feedback?:WindowFeedbackV2|null}
export interface WindowResolvedAppearanceV2 {readonly style:OpticalStyle;readonly scheme:Scheme;readonly branch:Scheme;readonly active:boolean;readonly dimension:number;readonly face:ResolvedFilterMatrix;readonly shadow:ResolvedFilterMatrix;readonly bleed:ResolvedFilterMatrix;readonly rawShadowAlpha:number;readonly bleedDarken:boolean;readonly clamp:number;readonly scalars:NativeMaterialScalars;readonly foreground:ReturnType<typeof windowGlassForeground>;readonly scope:string}
export type WindowBindingContextV2 = Omit<ResolvedFilterInputs,"blurRadius"|"bleedOpacity"|"bleedBlurRadius"|"shadowOpacity"|"shadowBlurRadius"|"face"|"bleed"|"shadow"|"bleedDarken"|"holdingToneEnabled"|"clamp">;
export function nativeWindowFaceClamp(white:number):number;
export function nativeWindowResolvedAppearance(state:NativeWindowMaterialState,options:WindowAppearanceOptionsV2):WindowResolvedAppearanceV2;
export function nativeWindowAppearanceBytes(template:Uint8Array,layout:ResolvedFilterInputs["layout"],state:NativeWindowMaterialState,options:WindowAppearanceOptionsV2,gamma:number):Uint8Array;
export function resolveNativeWindowMaterialBindingV2(binding:NativeBindingWordsV1,inputs:WindowBindingContextV2,state:NativeWindowMaterialState,options:WindowAppearanceOptionsV2):ReturnType<typeof resolveNativeFilter>;
export function nativeWindowAffineMatrix(white:number,black:number,saturation:number):number[];

/** Bounded AppKit intrinsic route with native-font measured advances. */
export type IntrinsicControlSize="regular"|"small"|"mini"|"large";
export function nativeControlIntrinsicMetrics(kind:"button"|"segmented"|"dropdown"|"toggle"|"slider",options:{controlSize:IntrinsicControlSize;labelWidths?:readonly number[];pullsDown?:boolean;rtl?:boolean;sliderWidth?:number}):Readonly<{fit:Vec2;frame:Vec2;items:readonly Rect[]}>;
export function nativeControlIntrinsicLayout(state:NativeControlState,options:{origin?:Vec2;controlSize:IntrinsicControlSize;labelWidths?:readonly number[];sliderWidth?:number;accent?:Vec4;windowActive?:boolean;time?:number;menuWidth?:number;rowHeight?:number;menuGap?:number;resolvedButtonAppearance?:{bias:number;textAlpha?:number}}):NativeControlLayout;
export function advanceNativeFocusedControlKey(state:NativeControlState,key:NativeControlKey,time:number):NativeControlState;
export interface NativeCommandMenuState {readonly scheme:Scheme;readonly rtl:boolean;readonly count:number;readonly enabled:boolean;readonly disabledItems:readonly number[];readonly time:number;readonly open:boolean;readonly highlight:number|null;readonly lastCommand:number|null;readonly invoked:number|null}
export function nativeCommandMenuState(options?:{scheme?:Scheme;rtl?:boolean;count?:number;enabled?:boolean;disabledItems?:readonly number[];time?:number}):NativeCommandMenuState;
export function advanceNativeCommandMenu(state:NativeCommandMenuState,event:"open"|"move"|"choose"|"dismiss"|"enable"|"tick",time:number,options?:{index?:number;enabled?:boolean}):NativeCommandMenuState;
export function nativeCommandMenuLayout(state:NativeCommandMenuState,options:Parameters<typeof nativeControlLayout>[1]):NativeControlLayout;
export function nativeAppKitMenuPlacement(button:Rect,popupSize:Vec2,screen:Rect,rtl?:boolean,positionedRowTop?:number|null):Rect;

export function nativeActiveControlFaceBlack(luminance:number,darkWeight:number):number;

/** Build-time portable f32 fragment linkage; the host supplies the source sampler. */
export function linkPortableFragmentKernels(airSource:string,appearanceSource:string,options?:{optimize?:boolean;opaqueOnly?:boolean;opaqueRgbSource?:boolean;packedAppearance?:boolean}):Readonly<{air:string;appearance:string}>;
export function specializePortableFragmentSources(source:string,variants:ReadonlyArray<{name:string;sampler:string}>,options:{sourceContract:"opaque-rgb-texture"}):string;
export function sharePortableFragmentOutputs(source:string,options:{outputType:string;outputs:ReadonlyArray<string>;fragments:ReadonlyArray<{entry:string;input:string;wrapperInput?:string;inputType:string;color:string;shared:string}>}):string;

/** Explicit resolved Float32 state; not automatic display profile or headroom selection. */
export type ReferenceWhiteToneMapState = readonly [scale:number,slope:number,sourcePeak:number,target:number,extensionIntercept:number,extensionSlope:number,exponent:number,knee:number,p0:number,p1:number,p2:number,inverseA:number,inverseB:number,inverseC:number,inverseScale:number,targetReciprocal:number,floor:number];
export type ReferenceWhiteToneMapRGB = [number,number,number];
export function normalizeOwnedEDRTarget(request:number):number;
export function nativeReferenceWhiteToneMap(rgb:ReferenceWhiteToneMapRGB,state:ReferenceWhiteToneMapState):ReferenceWhiteToneMapRGB;
/** Independent finite integer/dyadic WGSL route; exponent must be in [0.5,1]. No universal native libm identity. */
export function createReferenceWhiteToneMapEvaluator():Promise<{adapter:AdapterInfo;evaluate(rows:readonly {rgb:ReferenceWhiteToneMapRGB;state:ReferenceWhiteToneMapState}[]):Promise<ReferenceWhiteToneMapRGB[]>;dispose():void}>;

/** Explicit sampled geometry image candidate; no automatic native control producer. */
export function createExplicitSdfImageEvaluatorV1():Promise<{
 readonly adapter:AdapterInfo;
 evaluate(rows:readonly {op:20|21|22;point:Vec2;halfExtents:Vec2;shapeLanes:[number,number,number,number];normalMatrix:[number,number,number,number];normalBlend:number}[]):Promise<Uint16Array>;
 dispose():void;
}>;

export interface SampledControlAssemblyInputsV1 {rect:Rect;radius:number;style:"regular"|"clear";scheme:Scheme}
export function planSampledControlAssemblyV1(q:SampledControlAssemblyInputsV1):Readonly<{rect:Readonly<Rect>;integerExtent:Readonly<Vec2>;textureSize:Readonly<Vec2>;radius:number;cornerExtent:number;route:"whole"|"split";draws:readonly Readonly<{program:"Iscd"|"Irsd";indexCount:number}>[];material:NativeMaterialScalars}>;
export function resolveSampledControlBackgroundBindingV1(binding:Parameters<typeof resolveNativeMaterialBackgroundBindingV1>[0],inputs:Parameters<typeof resolveNativeMaterialBackgroundBindingV1>[1],geometry:SampledControlAssemblyInputsV1):ReturnType<typeof resolveNativeMaterialBackgroundBindingV1>;

export interface HiddenControlMaterialInputsV1 {style:"regular"|"clear";scheme:Scheme;localSize:Vec2;displayScale:number;profile:"settled-hidden-swiftui"}
export function planHiddenControlMaterialV1(q:HiddenControlMaterialInputsV1):Readonly<{material:NativeMaterialScalars;face:ResolvedFilterMatrix;bleed:ResolvedFilterMatrix;shadow:ResolvedFilterMatrix;bleedDarken:boolean;modelShadowOffset:Readonly<Vec2>;modelClamp:number}>;
export function constructResolvedSampledBackgroundV1(inputs:ResolvedFilterInputs,scalars:Parameters<typeof resolveNativeBackgroundBindingV1>[2],shadowFaceOpacity:number):ReturnType<typeof resolveNativeFilter>;
export function constructHiddenSampledControlBindingV1(context:Omit<Parameters<typeof resolveNativeMaterialBackgroundBindingV1>[1],"layout"|"face"|"bleed"|"shadow"|"bleedDarken"|"clamp"|"resolvedAuxiliaryBlurWords">&{shadowFaceOpacity:number},geometry:HiddenControlMaterialInputsV1):ReturnType<typeof resolveNativeFilter>;

export interface SampledControlAssemblyInputsV2 extends HiddenControlMaterialInputsV1 {rect:Rect;axisScale:Vec2;radius:number}
export function planSampledControlAssemblyV2(q:SampledControlAssemblyInputsV2):Readonly<{textureSize:Readonly<Vec2>;expandedIntegerExtent:Readonly<Vec2>;route:"whole"|"split";radius:number;cornerExtent:number;draws:readonly Readonly<{program:"Iscd"|"Irsd";indexCount:number}>[];appearance:ReturnType<typeof planHiddenControlMaterialV1>}>;

/** Explicit bounded geometry mesh candidate. Native lossy storage is required for stored-word equivalence. */
export function planSampledControlMeshV1(q:SampledControlAssemblyInputsV2 & {cornerCurve:"circular"|"continuous"}):Readonly<{
 textureSize:Readonly<Vec2>;faceRect:Readonly<Rect>;halfExtents:Readonly<Vec2>;shapeLanes:readonly number[];cornerExtent:number;normalMatrix:readonly number[];normalBlend:0;vertexStride:32;vertices:Float32Array;draws:readonly Readonly<{op:20|21;indices:Uint16Array}>[];clearColor:readonly number[];storage:"lossy-rgba16float-required";appearance:ReturnType<typeof planHiddenControlMaterialV1>;
}>;

/** Owned portable raster geometry; does not emulate native lossy texture storage. */
export function createSampledControlMeshEvaluatorV1():Promise<{
 readonly adapter:AdapterInfo;
 readonly storage:"lossless-rgba16float";
 evaluate(q:Parameters<typeof planSampledControlMeshV1>[0]):Promise<Readonly<{width:number;height:number;words:Uint16Array;storage:"lossless-rgba16float"}>>;
 dispose():void;
}>;

/** Explicit high-entropy storage suboperator; does not select compression mode. */
export function explicitHalfStorageTruncationV1(word:number):number;

/** Constant 8x4 RGBA16Float identity candidate; null leaves adaptive storage unresolved. */
export function tryConstantHalfStorageBlockV1(words:Uint16Array):Uint16Array|null;

export * from "./ui.mjs";
/** UIKit free-sliding model geometry, qualified at 48pt control height; not C2 presentation. */
export function segmentLensTargetV1(input:{centers:readonly number[];widths:readonly number[];initial:number;target:number;offset:number;lifted:boolean}):Readonly<{center:Vec2;size:Vec2;radius:number}>;
export const segmentLensV1Parameters:Readonly<{edgeLimit:12;edgeCoefficient:0.55;restInset:4;liftX:12;liftY:8;controlHeight:48;trackingResponse:0.2;settlingResponse:0.4;selectionDampingRatio:0.85;liftResponse:0.25;liftDampingRatio:1;hangTime:0.22;backdropDisplacement:9;contentDisplacement:-17.5}>;
/** Native scalar spring flow conditioned on externally provided animation elapsed time. */
export function segmentLensSpringV1(input:{position:number;velocity:number;target:number;elapsed:number;response:number;dampingRatio:number}):Readonly<{position:number;velocity:number}>;
/** Explicit-hit model target lifecycle for the enabled 48pt UIKit glass route. */
export interface SegmentLensModelV1 {
 readonly centers:readonly number[];readonly widths:readonly number[];readonly selected:number;readonly time:number;
 readonly highlight:number|null;readonly dragOrigin:number|null;readonly tracking:boolean;readonly lastX:number|null;readonly offset:number;
 readonly lifted:boolean;readonly liftStart:number|null;readonly unliftAt:number|null;
 readonly center:number;readonly width:number;readonly height:number;readonly changed:boolean;readonly activate:boolean;
}
export type SegmentLensEventV1="down"|"move"|"up"|"cancel"|"tick"|"set";
export interface SegmentLensInputV1 {index?:number|null;position?:number|null;inside?:boolean}
export function segmentLensModelStateV1(input:{centers:readonly number[];widths:readonly number[];selected?:number;time?:number}):SegmentLensModelV1;
export function advanceSegmentLensModelV1(state:SegmentLensModelV1,event:SegmentLensEventV1,time:number,input?:SegmentLensInputV1):SegmentLensModelV1;
export interface SegmentLensWarpUniformsV1 {readonly matrix:readonly [number,number,number,number];readonly clamp:Vec2;readonly offset:Vec2}
export function segmentLensWarpUniformsV1(input:{sourceSize:Vec2;validSize:Vec2;amount:9|-14|-17.5}):Readonly<SegmentLensWarpUniformsV1>;
export function segmentLensWarpSampleV1(input:{source:NativeHalfTexture;field:NativeHalfTexture;sourceUV:Vec2;fieldUV:Vec2;uniforms:SegmentLensWarpUniformsV1;edr?:1}):readonly number[];
/** Explicit selector-65 displacement profile with native half SDF geometry and derivative width. */
export function segmentLensDisplacementProfileV1(input:{geometry:readonly [number,number,number,number];fwidth:number;parameters:readonly number[]}):readonly number[];
export function segmentLensHitTestV1(input:{widths:readonly number[];rtl?:boolean;point:Vec2}):Readonly<{index:number;inside:boolean;position:number}>;
export interface SegmentLensHostV1 {readonly model:SegmentLensModelV1;readonly rtl:boolean;readonly reduceMotion:boolean;readonly tracks:Readonly<Record<string,Readonly<{position:number;velocity:number;target:number;start:number;response:number;dampingRatio:number}>>>}
export interface SegmentLensHostPoseV1 {readonly center:number;readonly width:number;readonly height:number;readonly progress:number}
export function segmentLensHostStateV1(input:{widths:readonly number[];rtl?:boolean;selected?:number;time?:number;reduceMotion?:boolean}):SegmentLensHostV1;
export function segmentLensHostPoseV1(state:SegmentLensHostV1,time?:number):SegmentLensHostPoseV1;
export function segmentLensHostPendingV1(state:SegmentLensHostV1,time?:number):boolean;
export function advanceSegmentLensHostV1(state:SegmentLensHostV1,event:SegmentLensEventV1,time:number,input?:SegmentLensInputV1):SegmentLensHostV1;

export function segmentLensOpticalPhaseV1(phase:number):Readonly<{backdropWarp:number;contentWarp:number;blurDistance0:number;innerRefractionAmount:number;shadowAmount:number;shadowRadius:number;backgroundSdfMaximum:number;innerWarp:number;innerWarpHeight:number;aberrationAmount:number;aberrationOffset:number;edgeStart:number;refractionHeight:number}>;
export function segmentLensHeldBindingV1(bytes:Uint8Array):Readonly<{kind:"background";uniforms:AirUniforms;bleed:AirBleed}|{kind:"foreground";uniforms:AirForegroundUniforms}>;

/** Explicit active native half opacityPair shader; host pruning not included. */
export function segmentLensOpacityPairV1(input:{rgba:readonly [number,number,number,number];amount:number}):readonly number[];

/** Explicit held lens half highlight composition with caller-supplied coverage. */
export function segmentLensHeldHighlightV1(input:{sourceAlpha:number;destination:readonly [number,number,number,number]}):readonly number[];

/** Aligned native half-word capture, compact defined rectangle only. */
export function segmentLensSourceCaptureV1(input:{size:readonly [number,number];definedRect:readonly [number,number,number,number];draws:readonly {sourceSize:readonly [number,number];sourceOrigin:readonly [number,number];targetRect:readonly [number,number,number,number];operation:"copy"|"over";words:Uint16Array}[]}):Readonly<{size:readonly number[];definedRect:readonly number[];words:Uint16Array}>;

/** Generated settled 56pt native lens material; explicit source dimensions and native flag. */
export function segmentLensHeldMaterialV1(input:{kind:"background"|"foreground";width:number;sourceSize:readonly [number,number];part?:-4|0|4;bleedDarken?:boolean;negativeShadowZero?:boolean}):Readonly<{kind:"background";bytes:Uint8Array;uniforms:AirUniforms;bleed:AirBleed}|{kind:"foreground";bytes:Uint8Array;uniforms:AirForegroundUniforms}>;

/** Bounded held field atlas/mesh; storage and shader route selection remain explicit. */
export function segmentLensHeldFieldPlanV1(input:{rect:readonly [number,number,number,56];stage:"backdrop"|"innerCold"|"content"|"innerWarm"}):Readonly<{size:readonly [number,number];origin:readonly [number,number];definedRect:readonly [number,number,number,number];vertices:readonly (readonly number[])[];matrix:readonly number[];parts:readonly Readonly<{op:20|21;indices:readonly number[];prefix:readonly number[]}>[];profile:readonly number[]}>;

export function segmentLensHeldCapturePlanV1(input:{rect:readonly [number,number,number,56];stage:"backdrop"|"background"|"foreground";rootSize:readonly [number,200];label?:Readonly<{rect:readonly [number,number,number,48];size:readonly [number,number]}>|null}):Readonly<{size:readonly [number,number];origin:readonly [number,number];definedRect:readonly [number,number,number,number];draws:readonly Readonly<{sourceSize:readonly [number,number];sourceOrigin:readonly [number,number];targetRect:readonly [number,number,number,number];operation:"copy"|"over"}>[]}>;

export function segmentLensHeldCornerPlanV1(input:{rect:readonly [number,number,number,56]}):Readonly<{size:readonly [number,number];scissor:readonly [number,number,number,number];vertices:readonly (readonly number[])[];matrix:readonly number[];tex:readonly number[];indices:readonly number[]}>;
export function segmentLensCornerMixV1(input:{before:Uint16Array;after:Uint16Array;coverage:Uint16Array}):Uint16Array;

/** Explicit native UIKit 48pt track binding; not an adaptive appearance policy. */
export function segmentTrackBindingV1(input:{width:number;sourceSize:readonly [number,number];part?:-4|0|4;active:boolean;appearance:{face:{white:number;black:number;saturation:number;premultipliedFill:readonly number[]};bleed:{white:number;black:number;saturation:number;premultipliedFill:readonly number[]};shadow:{white:number;black:number;saturation:number;premultipliedFill:readonly number[]};bleedDarken:boolean;clamp:number};shadowOpacity:number}):Readonly<{bytes:Uint8Array;uniforms:AirUniforms;bleed:AirBleed}>;
export function segmentRestMaterialV1(input:{scheme:"dark"|"light"}):Readonly<{radius:20;blurRadius:2;matrix:readonly number[];shadowOpacity:0}>;
export function segmentRestPlanV1(input:{widths:readonly number[];selected?:number;rtl?:boolean;scheme:"dark"|"light"}):Readonly<{trackRect:readonly number[];trackRadius:24;thumbRect:readonly number[];material:ReturnType<typeof segmentRestMaterialV1>}>;

/** Explicit finite native four-tap filter. Returns four RGBA16Float words. */
export function segmentRestFilterSampleV1(input:{source:NativeHalfTexture;uv:readonly [number,number];offsets:readonly (readonly [number,number])[];weights:readonly number[];kind:"downsample"|"narrow";edr?:number;definedRect?:readonly [number,number,number,number]}):readonly number[];

/** Native G14G half column-major resting thumb matrix words. */
export function segmentRestMatrixBindingV1(input:{scheme:"light"|"dark"}):readonly number[];
/** Native finite destination color-matrix arithmetic with explicit coverage. */
export function segmentRestMatrixSampleV1(input:{rgba:readonly number[];coefficients:readonly number[];coverage?:number}):readonly number[];

/** Native resting capsule mesh and explicit quarter-rate filtered atlas. */
export function segmentRestCompositePlanV1(input:{rect:readonly number[];sourceSize:readonly [number,number];atlasOrigin:readonly [number,number];definedSize:readonly [number,number];scissor:readonly number[]}):Readonly<{rect:readonly number[];scissor:readonly number[];sourceSize:readonly number[];definedSize:readonly number[];vertices:readonly (readonly number[])[];indices:readonly number[];tex:readonly number[];clamp:readonly number[]}>;
export function segmentRestCompositeSampleV1(input:{source:NativeHalfTexture;plan:ReturnType<typeof segmentRestCompositePlanV1>;point:readonly [number,number];destination:readonly number[];coverage:number}):readonly number[];

export type SegmentRestFiniteInputV1={root:NativeHalfTexture;geometry:Parameters<typeof segmentRestCompositePlanV1>[0];downsampleSize:readonly [number,number];narrowOffset:readonly [number,number];scheme:"light"|"dark"};
/** Joined finite native capture, blur and matrix stages; explicit capture allocation. */
export function segmentRestFiniteAtlasV1(input:SegmentRestFiniteInputV1):NativeHalfTexture;
/** Joined finite isolated resting thumb render; derivative coverage remains explicit. */
export function renderSegmentRestFiniteV1(input:SegmentRestFiniteInputV1&{coverage:Uint16Array}):Uint16Array;

/** Finite native derivative mask evaluated with the actual WebGPU output mesh. */
export function createSegmentRestCoverageEvaluatorV1(options?:{device?:GPUDevice}):Promise<Readonly<{evaluate(input:{geometry:Parameters<typeof segmentRestCompositePlanV1>[0];size:readonly [number,number]}):Promise<Uint16Array>;evaluatePortal(input:{plan:ReturnType<typeof segmentTrackPortalRestorePlanV1>;size:readonly [number,number]}):Promise<Uint32Array>;evaluateHeldShadowSource(input:{rect:readonly number[]}):Promise<Uint16Array>;evaluateHeldCorner(input:{rect:readonly number[]}):Promise<Uint16Array>;adapter:Readonly<{vendor:string;architecture:string;isFallbackAdapter:boolean}>|null;dispose():void}>>;

/** Explicit native A8 mask, not a glyph producer. */
export function segmentLabelAlphaV1(input:{source:Uint8Array;size:readonly [number,number];uv:readonly [number,number]}):number;
export function segmentRestLabelMatrixV1(input:{scheme:"light"|"dark"}):readonly number[];
export function renderSegmentRestLabelsV1(input:{root:NativeHalfTexture;scheme:"light"|"dark";labels:readonly {rect:readonly number[];size:readonly [number,number];source:Uint8Array}[]}):Uint16Array;

export function segmentTrackLumaTargetV1(notification:number):number;
export type SegmentTrackAppearanceInputV1={notification:number;branch:"dark"|"light";active:boolean};
export function segmentTrackAppearanceV1(input:SegmentTrackAppearanceInputV1):Readonly<Parameters<typeof segmentTrackBindingV1>[0]["appearance"]&{notification:number;target:number;active:boolean;branch:"dark"|"light";rawShadowAlpha:number;sdrShadowOpacity:number;shadowOpacity:number}>;
export function segmentTrackResolvedBindingV1(input:SegmentTrackAppearanceInputV1&{width:number;sourceSize:readonly [number,number];part?:-4|0|4}):Readonly<ReturnType<typeof segmentTrackBindingV1>&{appearance:ReturnType<typeof segmentTrackAppearanceV1>}>;

/** Quarter-rate finite track capture and native two-level mip preparation; allocation and copy bounds are explicit. */
export function segmentTrackSourceV1(input:{root:NativeHalfTexture;sourceSize:readonly [number,number];atlasOrigin:readonly [number,number];definedRect:readonly number[];copyBase:readonly [number,number];copyLimits:readonly number[]}):Readonly<{capture:NativeHalfTexture;source:AirMipSource}>;

/** Native UIKit track mesh for resolved 48-point, split-shifted track state. */
export function segmentTrackMeshV1(input:{rect:readonly number[];sourceSize:readonly [number,number];atlasOrigin:readonly [number,number];copyBase:readonly [number,number];active:boolean;scissor:readonly number[]}):Readonly<{bounds:ReturnType<typeof nativeSdfBounds>;grid:ReturnType<typeof nativeSdfResolvedGridV1>;scissor:readonly number[];vertexStride:32;draws:readonly Readonly<{part:number;vertices:Float32Array;indices:Uint16Array|null}>[]}>;
export function segmentTrackPortalPlanV1(input:{rect:readonly number[];rootSize:readonly [number,number];sourceSize:readonly [number,number];endpoints:readonly ("left"|"right")[]}):Readonly<{rootSize:readonly number[];sourceSize:readonly number[];vertices:readonly (readonly number[])[];indices:readonly number[];draws:readonly Readonly<{rootRect:readonly number[];atlasOrigin:readonly number[]}>[]}>;
export function segmentTrackPortalCaptureV1(input:{root:NativeHalfTexture;plan:ReturnType<typeof segmentTrackPortalPlanV1>}):NativeHalfTexture;
/** Finite native track optical sample with explicit rasterized interpolants and helper derivatives. */
export function segmentTrackOpticalSampleV1(input:{source:AirMipSource;binding:Uint8Array;interpolants:readonly number[];derivatives:readonly number[];pixel:readonly [number,number]}):readonly number[];
export function segmentTrackOpticalDrawsV1(input:{root:NativeHalfTexture;source:AirMipSource;draws:readonly {binding:Uint8Array;interpolants:Float32Array;derivatives:Float32Array;coverage:Uint8Array}[]}):NativeHalfTexture;
/** Independently rasterize the finite native track geometry; hardware derivatives are explicit. */
export function createSegmentTrackRasterEvaluatorV1(options?:{device?:GPUDevice}):Promise<Readonly<{evaluate(input:{geometry:Parameters<typeof segmentTrackMeshV1>[0];size:readonly [number,number]}):Promise<readonly Readonly<{part:number;interpolants:Float32Array;derivatives:Float32Array;coverage:Uint8Array}>[]>;evaluateHighlights(input:{geometry:Parameters<typeof segmentTrackHighlightMeshV1>[0];size:readonly [number,number]}):Promise<readonly Readonly<SegmentTrackHighlightRasterV1>[]>;evaluateHeld(input:SegmentHeldOpticalGeometryV1):Promise<readonly SegmentHeldOpticalRasterV1[]>;evaluateHeldHighlights(input:{rect:readonly number[];scissor:readonly number[];targetSize:readonly number[];targetOrigin:readonly number[]}):Promise<readonly Readonly<SegmentTrackHighlightRasterV1>[]>;adapter:Readonly<{vendor:string;architecture:string;isFallbackAdapter:boolean}>|null;dispose():void}>>;

export interface SegmentTrackHighlightRasterV1 {part:number;field:Float32Array;derivatives:Float32Array;coverage:Uint8Array}
export function segmentTrackHighlightMeshV1(input:{rect:readonly number[];scissor:readonly number[];targetSize?:readonly number[];targetOrigin?:readonly number[]},held?:boolean):Readonly<{scissor:readonly number[];draws:readonly Readonly<{part:number;vertices:Float32Array;indices:Uint16Array}>[]}>;
export function segmentTrackHighlightMaterialV1(input:{width:number;branch:"light"|"dark"|"held"|"held-bright";part:20|21}):Uint8Array;
export function segmentTrackHighlightBindingV1(bytes:Uint8Array,part:number):Readonly<{halfExtents:readonly number[];matrix:readonly number[];key:readonly number[];fill:readonly number[];shaping:readonly number[];keyColor:readonly number[];fillColor:readonly number[];clampLimit:number}>;
export function renderSegmentTrackHighlightsV1(input:{root:NativeHalfTexture;draws:readonly (SegmentTrackHighlightRasterV1&{binding:Uint8Array})[]}):NativeHalfTexture;

export function segmentTrackPortalRestorePlanV1(input:Parameters<typeof segmentTrackPortalPlanV1>[0]):Readonly<{capture:ReturnType<typeof segmentTrackPortalPlanV1>;rect:readonly number[]|null;scissor:readonly number[];vertices:readonly (readonly number[])[];indices:readonly number[]}>;
export function segmentTrackPortalRestoreV1(input:{root:NativeHalfTexture;atlas:NativeHalfTexture;plan:ReturnType<typeof segmentTrackPortalRestorePlanV1>;coverage:Uint32Array}):NativeHalfTexture;
export type SegmentRestRendererInputV1={root:NativeHalfTexture;track:Omit<Parameters<typeof segmentTrackSourceV1>[0],"root">&Parameters<typeof segmentTrackMeshV1>[0]&SegmentTrackAppearanceInputV1&{highlightScissor?:readonly number[]};rest:Omit<SegmentRestFiniteInputV1,"root">;labels?:readonly {rect:readonly number[];size:readonly [number,number];source:Uint8Array}[];portal?:Omit<Parameters<typeof segmentTrackPortalPlanV1>[0],"rect"|"rootSize">|null};
export function createSegmentRestRendererV1(options?:{device?:GPUDevice}):Promise<Readonly<{render(input:SegmentRestRendererInputV1):Promise<Readonly<{sdf:NativeHalfTexture;track:NativeHalfTexture;portalAtlas:NativeHalfTexture|null;selected:NativeHalfTexture;labeled:NativeHalfTexture;final:NativeHalfTexture}>>;adapter:Readonly<{vendor:string;architecture:string;isFallbackAdapter:boolean}>|null;dispose():void}>>;

/** Independently generated finite held field, prior to device-specific lossy storage. */
export function createSegmentHeldFieldEvaluatorV1(options?:{device?:GPUDevice}):Promise<Readonly<{evaluate(input:{rect:readonly number[];stage:"backdrop"|"innerCold"|"content"|"innerWarm";generic:readonly [boolean,boolean]}):Promise<NativeHalfTexture>;adapter:Readonly<{vendor:string;architecture:string;isFallbackAdapter:boolean}>|null;dispose():void}>>;
export function segmentLensHeldWarpPlanV1(input:{rect:readonly number[];sourceSize:readonly number[];fieldSize:readonly number[];targetSize:readonly number[];sourceOrigin:readonly number[];fieldOrigin:readonly number[];targetOrigin:readonly number[];validSize:readonly number[];scissor:readonly number[];amount:number}):Readonly<{vertices:readonly (readonly number[])[];matrix:readonly number[];tex:readonly number[];uniforms:Readonly<{matrix:readonly number[];clamp:readonly number[];offset:readonly number[]}>;targetSize:readonly number[];sourceSize:readonly number[];fieldSize:readonly number[];scissor:readonly number[];indices:readonly number[]}>;
export function createSegmentHeldWarpEvaluatorV1(options?:{device?:GPUDevice}):Promise<Readonly<{evaluate(input:{plan:ReturnType<typeof segmentLensHeldWarpPlanV1>;source:NativeHalfTexture;field:NativeHalfTexture;destination?:NativeHalfTexture|null}):Promise<Readonly<{isolated:NativeHalfTexture;composited:NativeHalfTexture;coords:Float32Array;coverage:Uint8Array}>>;adapter:Readonly<{vendor:string;architecture:string;isFallbackAdapter:boolean}>|null;dispose():void}>>;
export function captureSegmentHeldSourceV1(input:{rect:readonly [number,number,number,56];stage:"backdrop"|"background"|"foreground";root:NativeHalfTexture;label?:Readonly<{rect:readonly [number,number,number,48];texture:NativeHalfTexture}>|null}):Readonly<{plan:ReturnType<typeof segmentLensHeldCapturePlanV1>;texture:NativeHalfTexture}>;
export function createSegmentHeldBackdropEvaluatorV1(options?:{device?:GPUDevice}):Promise<Readonly<{evaluate(input:{rect:readonly [number,number,number,56];root:NativeHalfTexture;amount?:number;generic?:readonly [boolean,boolean]}):Promise<Readonly<{capture:NativeHalfTexture;field:NativeHalfTexture;warp:NativeHalfTexture;capturePlan:ReturnType<typeof segmentLensHeldCapturePlanV1>;fieldPlan:ReturnType<typeof segmentLensHeldFieldPlanV1>;warpPlan:ReturnType<typeof segmentLensHeldWarpPlanV1>}>>;adapter:Readonly<{vendor:string;architecture:string;isFallbackAdapter:boolean}>|null;dispose():void}>>;

export type SegmentHeldOpticalGeometryV1=Readonly<{rect:readonly number[];kind:"background"|"foreground";sourceSize:readonly number[];sourceOrigin:readonly number[];targetSize:readonly number[];targetOrigin:readonly number[];scissor:readonly number[]}>;
export type SegmentHeldOpticalRasterV1=Readonly<{part:number;interpolants:Float32Array;derivatives:Float32Array;coverage:Uint8Array;fields:Float32Array}>;
export function segmentLensHeldOpticalMeshV1(input:SegmentHeldOpticalGeometryV1):Readonly<{bounds:ReturnType<typeof nativeSdfBounds>;grid:ReturnType<typeof nativeSdfResolvedGridV1>;draws:readonly Readonly<{part:number;vertices:Float32Array;indices:Uint16Array|null}>[];scissor:readonly number[];projection:readonly number[]}>;
export function segmentHeldOpticalDrawsV1(input:{root:NativeHalfTexture;source:NativeHalfTexture;draws:readonly SegmentHeldOpticalRasterV1[];kind:"background"|"foreground";width:number;bleedDarken?:boolean;negativeShadowZero?:boolean;sourceValidity?:Uint8Array|null}):NativeHalfTexture;

export function createSegmentHeldMaterialEvaluatorV1(options?:{device?:GPUDevice}):Promise<Readonly<{evaluate(input:{rect:readonly [number,number,number,56];kind:"background"|"foreground";root:NativeHalfTexture;label?:Readonly<{rect:readonly [number,number,number,48];texture:NativeHalfTexture}>|null;targetOrigin:readonly number[];scissor:readonly number[];highlightScissor?:readonly number[]|null;highlightBranch?:"held"|"held-bright";bleedDarken?:boolean;negativeShadowZero?:boolean}):Promise<Readonly<{capture:NativeHalfTexture;material:NativeHalfTexture;final:NativeHalfTexture}>>;adapter:Readonly<{vendor:string;architecture:string;isFallbackAdapter:boolean}>|null;dispose():void}>>;
export function segmentHeldBackdropCompositePlanV1(input:{rect:readonly [number,number,number,56];rootSize:readonly number[]}):Readonly<{rect:readonly number[];scissor:readonly number[];vertices:readonly (readonly number[])[];indices:readonly number[];tex:readonly number[];clamp:readonly number[];sourceSize:readonly number[];rootSize:readonly number[]}>;
export function renderSegmentHeldBackdropCompositeV1(input:{root:NativeHalfTexture;source:NativeHalfTexture;plan:ReturnType<typeof segmentHeldBackdropCompositePlanV1>;coverage:Uint32Array}):NativeHalfTexture;
export function createSegmentHeldRootBackdropEvaluatorV1(options?:{device?:GPUDevice}):Promise<Readonly<{evaluate(input:{rect:readonly [number,number,number,56];root:NativeHalfTexture;generic:readonly [boolean,boolean];bleedDarken?:boolean;negativeShadowZero?:boolean;backgroundScissor:readonly number[]}):Promise<Awaited<ReturnType<Awaited<ReturnType<typeof createSegmentHeldBackdropEvaluatorV1>>["evaluate"]>> & Readonly<{composited:NativeHalfTexture;backgroundCapture:NativeHalfTexture;background:NativeHalfTexture}>>;adapter:Readonly<{vendor:string;architecture:string;isFallbackAdapter:boolean}>|null;dispose():void}>>;
export function segmentHeldRootForegroundPlanV1(input:{rect:readonly [number,number,number,56];rootSize:readonly number[]}):ReturnType<typeof segmentLensHeldWarpPlanV1>;
export function createSegmentHeldRootForegroundEvaluatorV1(options?:{device?:GPUDevice}):Promise<Readonly<{evaluate(input:{rect:readonly [number,number,number,56];background:NativeHalfTexture;content:NativeHalfTexture;generic:readonly [boolean,boolean];scissor:readonly number[];highlightScissor:readonly number[];highlightBranch:"held"|"held-bright"}):Promise<Readonly<{plan:ReturnType<typeof segmentLensHeldWarpPlanV1>;field:NativeHalfTexture;warped:NativeHalfTexture;capture:NativeHalfTexture;final:NativeHalfTexture}>>;adapter:Readonly<{vendor:string;architecture:string;isFallbackAdapter:boolean}>|null;dispose():void}>>;
export function segmentHeldShadowPlanV1(input:{rect:readonly [number,number,number,56]}):Readonly<{size:readonly number[];scissor:readonly number[];vertices:readonly (readonly number[])[];maskSize:readonly number[];noiseSize:readonly number[];opacity:number;noiseScale:number}>;
export type SegmentHeldShadowInputV1={rect:readonly [number,number,number,56];before:NativeHalfTexture;mask:Uint8Array;noise:Uint8Array};
export function renderSegmentHeldShadowV1(input:SegmentHeldShadowInputV1):NativeHalfTexture;
export function renderSegmentHeldShadowCornerV1(input:SegmentHeldShadowInputV1&{coverage:Uint16Array}):Readonly<{shadow:NativeHalfTexture;content:NativeHalfTexture}>;
export function segmentHeldContentPlanV1(input:{rect:readonly [number,number,number,56]}):ReturnType<typeof segmentLensHeldWarpPlanV1>;
export function createSegmentHeldContentEvaluatorV1(options?:{device?:GPUDevice}):Promise<Readonly<{evaluate(input:{rect:readonly [number,number,number,56];labels:NativeHalfTexture;generic:readonly [boolean,boolean];mask:Uint8Array;noise:Uint8Array}):Promise<Readonly<{field:NativeHalfTexture;warped:NativeHalfTexture;shadow:NativeHalfTexture;content:NativeHalfTexture}>>;adapter:Readonly<{vendor:string;architecture:string;isFallbackAdapter:boolean}>|null;dispose():void}>>;
export function createSegmentHeldWarmEvaluatorV1(options?:{device?:GPUDevice}):Promise<Readonly<{evaluate(input:{rect:readonly [number,number,number,56];root:NativeHalfTexture;labelProducer?:(background:NativeHalfTexture)=>NativeHalfTexture|Promise<NativeHalfTexture>;labels?:Parameters<typeof renderSegmentHeldLabelCaptureV1>[0]["labels"];scheme?:"light"|"dark";mask:Uint8Array;noise:Uint8Array;backdropGeneric:readonly [boolean,boolean];contentGeneric:readonly [boolean,boolean];foregroundGeneric:readonly [boolean,boolean];bleedDarken?:boolean;negativeShadowZero?:boolean;backgroundScissor:readonly number[];scissor:readonly number[];highlightScissor:readonly number[];highlightBranch:"held"|"held-bright"}):Promise<Readonly<{backdrop:Awaited<ReturnType<Awaited<ReturnType<typeof createSegmentHeldRootBackdropEvaluatorV1>>["evaluate"]>>;content:Awaited<ReturnType<Awaited<ReturnType<typeof createSegmentHeldContentEvaluatorV1>>["evaluate"]>>;foreground:Awaited<ReturnType<Awaited<ReturnType<typeof createSegmentHeldRootForegroundEvaluatorV1>>["evaluate"]>>;final:NativeHalfTexture}>>;adapter:Readonly<{vendor:string;architecture:string;isFallbackAdapter:boolean}>|null;dispose():void}>>;
export function renderSegmentHeldLabelCaptureV1(input:{rect:readonly [number,number,number,56];root:NativeHalfTexture;labels:readonly {rect:readonly number[];size:readonly [number,number];source:Uint8Array}[];scheme:"light"|"dark"}):NativeHalfTexture;

export function renderSegmentHeldColdShadowSourceV1(input:{rect:readonly [number,number,number,56];mask:Uint8Array;noise:Uint8Array;coverage:Uint16Array}):NativeHalfTexture;
export function segmentHeldColdMaterialPlanV1(input:{rect:readonly [number,number,number,56];rootSize:readonly number[];labelRect:readonly [number,number,number,48]}):Readonly<{composite:ReturnType<typeof segmentHeldBackdropCompositePlanV1>;warp:ReturnType<typeof segmentLensHeldWarpPlanV1>;field:ReturnType<typeof segmentLensHeldFieldPlanV1>;backgroundScissor:readonly number[];foregroundScissor:readonly number[];highlightScissor:readonly number[];labelRect:readonly number[];targetSize:readonly number[];targetOrigin:readonly number[]}>;
export function createSegmentHeldColdMaterialEvaluatorV1(options?:{device?:GPUDevice}):Promise<Readonly<{evaluate(input:{rect:readonly [number,number,number,56];root:NativeHalfTexture;labelRect:readonly [number,number,number,48];mask:Uint8Array;noise:Uint8Array;backdropGeneric:readonly [boolean,boolean];innerGeneric:readonly [boolean,boolean];innerStorage:"lossless";bleedDarken?:boolean;negativeShadowZero?:boolean;highlightBranch:"held"|"held-bright"}):Promise<Readonly<{plan:ReturnType<typeof segmentHeldColdMaterialPlanV1>;backdrop:Awaited<ReturnType<Awaited<ReturnType<typeof createSegmentHeldBackdropEvaluatorV1>>["evaluate"]>>;composited:NativeHalfTexture;backgroundCapture:NativeHalfTexture;background:NativeHalfTexture;shadow:NativeHalfTexture;innerField:NativeHalfTexture;warped:NativeHalfTexture;foregroundCapture:NativeHalfTexture;final:NativeHalfTexture}>>;adapter:Readonly<{vendor:string;architecture:string;isFallbackAdapter:boolean}>|null;dispose():void}>>;

export function renderSegmentHeldColdOverlayV1(input:{rect:readonly [number,number,number,56];root:NativeHalfTexture;labelRect:readonly [number,number,number,48];material:NativeHalfTexture;labels:readonly {rect:readonly [number,number,number,number];size:readonly [number,number];source:Uint8Array}[];scheme:"light"|"dark"}):NativeHalfTexture;
export function compositeSegmentHeldColdOverlayV1(input:{root:NativeHalfTexture;overlay:NativeHalfTexture;labelRect:readonly [number,number,number,48]}):NativeHalfTexture;
export function createSegmentHeldColdRootEvaluatorV1(options?:{device?:GPUDevice}):Promise<Readonly<{evaluate(input:Parameters<Awaited<ReturnType<typeof createSegmentHeldColdMaterialEvaluatorV1>>["evaluate"]>[0]&{labels:Parameters<typeof renderSegmentHeldColdOverlayV1>[0]["labels"];scheme:"light"|"dark";portalSourceSize:readonly [number,number];endpoints:readonly ("left"|"right")[]}):Promise<Readonly<{material:Awaited<ReturnType<Awaited<ReturnType<typeof createSegmentHeldColdMaterialEvaluatorV1>>["evaluate"]>>;overlay:NativeHalfTexture;composited:NativeHalfTexture;atlas:NativeHalfTexture;final:NativeHalfTexture}>>;dispose():void;adapter:Readonly<{vendor:string;architecture:string;isFallbackAdapter:boolean}>|null}>>;
export function createSegmentHeldFullRootEvaluatorV1(options?:{device?:GPUDevice}):Promise<Readonly<{evaluate(input:{cold:Parameters<Awaited<ReturnType<typeof createSegmentHeldColdRootEvaluatorV1>>["evaluate"]>[0];warm:Omit<Parameters<Awaited<ReturnType<typeof createSegmentHeldWarmEvaluatorV1>>["evaluate"]>[0],"rect"|"root"|"mask"|"noise"|"scheme">}):Promise<Readonly<{cold:Awaited<ReturnType<Awaited<ReturnType<typeof createSegmentHeldColdRootEvaluatorV1>>["evaluate"]>>;warm:Awaited<ReturnType<Awaited<ReturnType<typeof createSegmentHeldWarmEvaluatorV1>>["evaluate"]>>;final:NativeHalfTexture}>>;adapter:Readonly<{vendor:string;architecture:string;isFallbackAdapter:boolean}>|null;dispose():void}>>;
