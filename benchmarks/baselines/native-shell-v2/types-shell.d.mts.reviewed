import type { AirMipSource, Backend, ContinuousScene, Rect, RGBA, Scheme, Surface, SurfaceOptions, Vec2, Vec4, Viewport, ResolvedFilterInputs, AirUniforms, AirBleed, VibrantQuery, PreparedPath } from "./index.mjs";
export type ShellLayer = Readonly<{id:string;rect:Rect;radius:number;scheme:Scheme;kind:"glass"|"solid";color:Vec4|null;opacity:number;segment?:readonly [Vec2,Vec2];ring?:readonly [number,number,number];nativeProfile?:ShellMaterialKind}>;
export interface ShellLayout<T=Record<string,unknown>> {readonly kind:string;readonly rect:Rect;readonly layers:readonly ShellLayer[];readonly regions:Readonly<T>}
export const SHELL_EVIDENCE: Readonly<{target:string;widget:Readonly<{contentSize:number;hostSize:number;inset:number}>;apps:Readonly<Record<string,readonly number[]>>;appsControls:Readonly<{leading:"Back";search:"Search";trailing:"More";placeholder:"Applications"}>;dock:Readonly<{tileSize:number;thickness:number;separatorHitWidth:number}>;notification:Readonly<{width:number;height:number;top:number;right:number}>;scope:string}>;
export function shellLayer(id:string,rect:Rect,radius:number,scheme:Scheme,kind?:"glass"|"solid",color?:Vec4|null,opacity?:number):ShellLayer;
export function shellLayout<T extends object>(kind:string,rect:Rect,layers:readonly ShellLayer[],regions:T,extra?:Record<string,unknown>):ShellLayout<T>;
export type WidgetStyle="automatic"|"full-color"|"monochrome";
export function desktopWidget(options?:{origin?:Vec2;size?:number;scheme?:Scheme;active?:boolean;style?:WidgetStyle;radius?:number}):ShellLayout<{host:Rect;content:Rect}>&Readonly<{active:boolean;style:Exclude<WidgetStyle,"automatic">}>;
export interface AppsOptions {rect?:Rect;scheme?:Scheme;selectedCategory?:number;categoryWidths?:readonly number[];scroll?:number;scrollFraction?:number;slots?:readonly {rect:Rect;selected:boolean}[];radius?:number}
export function appsGallery(options?:AppsOptions):ShellLayout<{search:Rect;searchButton:Rect;placeholder:Rect;leading:Rect;trailing:Rect;divider:Rect;categories:Rect;gallery:Rect;tabs:readonly Rect[];scrollTrack:Rect;scrollThumb:Rect}>&Readonly<{controls:typeof SHELL_EVIDENCE.appsControls}>;
export function searchApps<T extends {name:string;category:string}>(items:readonly T[],query?:string,category?:string|null):T[];
export type DockOrientation="bottom"|"left"|"right";
export function dockLayout(options?:{origin?:Vec2;orientation?:DockOrientation;tileSize?:number;length?:number;scheme?:Scheme;separatorFractions?:readonly number[];radius?:number}):ShellLayout<{separators:readonly Readonly<{hit:Rect;line:Rect}>[]}>&Readonly<{orientation:DockOrientation;tileSize:number}>;
export function dockResize(tileSize:number,delta:Vec2,orientation:DockOrientation,min:number,max:number):number;
export function dockMagnification(tileSize:number,peak:number,distance:number,reach:number):number;
export function shellGlassSurface(layer:ShellLayer,options?:Partial<SurfaceOptions>):Surface;
export function shellSolidSample(layer:ShellLayer,x:number,y:number):RGBA;
export interface ShellResolvedLayer {source:AirMipSource;template:Uint8Array;inputs:ResolvedFilterInputs;options:{sourceRect:Rect}}
export function renderShellFrame(shell:ShellLayout<object>,scene:ContinuousScene,viewport:Viewport,options?:{backend?:Backend;resolved?:Record<string,ShellResolvedLayer>;surfaces?:Record<string,Partial<SurfaceOptions>>;nativeSource?:ShellNativeSource|null;foreground?:Record<string,ShellForegroundBinding>}):Promise<Float32Array>;
export type NotificationStyle="banner"|"alert";
export type NotificationPhase="hidden"|"entering"|"visible"|"exiting"|"dismissed";
export type NotificationCause="close"|"timeout"|"swipe"|"action"|"clear";
export type NotificationEvent=NotificationCause|"show"|"arrive"|"hover"|"leave"|"expand"|"collapse"|"press"|"release"|"finish"|"cancel";
export interface NotificationState {readonly style:NotificationStyle;readonly groupCount:number;readonly phase:NotificationPhase;readonly hover:boolean;readonly expanded:boolean;readonly pressed:boolean;readonly reason:NotificationCause|null;readonly activate:boolean}
export interface NotificationPose {readonly translation:Vec2;readonly scale:Vec2;readonly opacity:number}
export type NotificationLayout=ShellLayout<{cards:readonly Rect[];close:Rect;action:Rect}>&Readonly<{state:NotificationState}>;
export function notificationState(style?:NotificationStyle,groupCount?:number):NotificationState;
export function advanceNotification(state:NotificationState,event:NotificationEvent,options?:{inside?:boolean}):NotificationState;
export function notificationLayout(state:NotificationState,options?:{screen?:Rect;width?:number;height?:number;margin?:number;top?:number;gap?:number;scheme?:Scheme;radius?:number;subdued?:boolean}):NotificationLayout;
export function notificationDuration(reason:NotificationCause|null):number;
export function notificationPose(state:NotificationState,progress:number,width:number,height:number):NotificationPose;
export function applyNotificationPose(shell:NotificationLayout,pose:NotificationPose):NotificationLayout;
export interface ClockGlyph {readonly glyphId?:number;readonly font:string;readonly position:Vec2;readonly contours:readonly (readonly (readonly Vec2[])[])[]}
export interface ClockRun {readonly schema:1;readonly font:".SFNS-Regular";readonly size:number;readonly opticalSize?:number;readonly pathMode?:"raw-nonzero"|"normalized-winding";readonly metrics:readonly [number,number,number];readonly glyphs:readonly ClockGlyph[];readonly unionContours?:ClockGlyph["contours"];readonly alignment?:Readonly<{mode:"tab-free";trailingWhitespace:number}>}
export function clockFontRequest(text:string,size:number):Readonly<{text:string;size:number;family:".SFNS";weight:0;host:string}>;
export function clockFontPaths(run:ClockRun,origin?:Vec2):readonly Readonly<{font:string;contours:ClockGlyph["contours"]}>[];
export function clockFontSVGPaths(run:ClockRun,origin?:Vec2):readonly string[];

export function shellStroke(id:string,from:Vec2,to:Vec2,width:number,scheme:Scheme,color:Vec4,opacity?:number):ShellLayer;
export function notificationDragPose(offset:number,width:number,threshold:number):NotificationPose&Readonly<{dismiss:boolean}>;
export function notificationHitTest(shell:NotificationLayout,x:number,y:number):"close"|"card"|null;

export function shellRing(id:string,center:Vec2,radius:number,width:number,scheme:Scheme,color:Vec4,opacity?:number):ShellLayer;

export type ShellMaterialKind="notification"|"notification-subdued"|"dock"|"apps"|"widget"|"widget-subdued";
export interface ShellNativeSource {source:AirMipSource;sourceRect:Rect;edr?:number;mapping?:"host"|"captured"}
export interface ShellMaterialCapture {readonly kind:ShellMaterialKind;readonly scheme:Scheme;readonly layout:"sdf264";readonly bytes:Uint8Array}
export function nativeShellMaterial(kind:ShellMaterialKind,scheme:Scheme):ShellMaterialCapture;
export interface ShellCapturedBinding {readonly capture:ShellMaterialCapture;readonly uniforms:AirUniforms;readonly bleed:AirBleed;readonly geometry:Readonly<{size:Vec2;backdropScale:number}>}
export function nativeShellCapturedBinding(kind:ShellMaterialKind,scheme:Scheme,edr?:number):ShellCapturedBinding;
export function nativeShellBinding(kind:ShellMaterialKind,scheme:Scheme,sourceRect:Rect,edr?:number):ShellCapturedBinding;
export function shellSourceFromScene(scene:ContinuousScene):Readonly<ShellNativeSource>;
export function shellNativeLayer(id:string,rect:Rect,radius:number,scheme:Scheme,profile:ShellMaterialKind,opacity?:number):ShellLayer;

export interface ShellVibrancyCapture {readonly kind:ShellMaterialKind;readonly scheme:Scheme;readonly clampLimit:1;readonly backdropAware:null;readonly preserveHue:null;readonly matrix:readonly number[];readonly bytes:Uint8Array}
export interface ShellVibrancyOperands {sourceAlpha:number;sampled:Vec4;destination:Vec4;preserveHue:boolean}
export function nativeShellVibrancy(kind:ShellMaterialKind,scheme:Scheme):ShellVibrancyCapture;
export function nativeShellVibrancyQuery(kind:ShellMaterialKind,scheme:Scheme,operands:ShellVibrancyOperands):Readonly<VibrantQuery>;
export function nativeShellVibrantLayer(kind:ShellMaterialKind,scheme:Scheme,operands:ShellVibrancyOperands):RGBA;

export interface ShellForegroundBinding {profile:ShellMaterialKind;source:AirMipSource;sourceRect:Rect;lod:number;opacity:number;preserveHue:boolean;path?:PreparedPath|null}

export type ClockGlassVariant="settled"|"alternate";
export interface ClockGlassProfile {readonly variant:ClockGlassVariant;readonly scalars:Readonly<Record<string,number>>;readonly matrices:readonly (readonly number[])[];readonly gradientInterpolations:readonly string[];readonly gradientControlPoints:ReturnType<typeof nativeClockGradientControlPoints>;readonly contentFormat:ClockContentFormat;readonly elementMode:"contents";readonly elementOperation:"union";readonly sourceSublayerName:"@0";readonly gradientBackdropAware:true;readonly highlightBackdropAware:null;readonly gradientClamp:null;readonly highlightClamp:number;readonly preserveHue:null}
export function clockOpticalMasterWeight(opticalSize:number):number;
export function nativeClockGlassProfile(variant:ClockGlassVariant):ClockGlassProfile;
export function clockGlassPlan(run:ClockRun,requestedSize:number,variant:ClockGlassVariant,origin?:Vec2):Readonly<{size:number;opticalSize:number;geometry:"direct-native-host";glyphs:ReturnType<typeof clockFontPaths>;profile:ClockGlassProfile}>;
export interface ClockOpticalMasters {readonly schema:1;readonly geometry:"bounded-native-masters";readonly fillRule:"nonzero";readonly glyphs:readonly Readonly<{font:string;glyphId:number;contours:readonly (readonly (readonly Readonly<{base:Vec2;delta:Vec2}>[])[])[]}>[]}
export function prepareClockOpticalMasters(low:ClockRun,high:ClockRun):ClockOpticalMasters;
export function clockOpticalPaths(model:ClockOpticalMasters,size:number,opticalSize:number,positions:readonly Vec2[],origin?:Vec2):readonly Readonly<{font:string;glyphId:number;contours:ClockGlyph["contours"]}>[];
export interface ClockGlassVibrancyOperands {sourceAlpha:number;sampled:Vec4;destination:Vec4;preserveHue:boolean;clampLimit?:number}
export function nativeClockGlassVibrancyQuery(variant:ClockGlassVariant,layer:"gradient"|"highlight",operands:ClockGlassVibrancyOperands):Readonly<VibrantQuery>;
export function nativeClockGlassVibrantLayer(variant:ClockGlassVariant,layer:"gradient"|"highlight",operands:ClockGlassVibrancyOperands):RGBA;

export function interpretNativeClockContentWord(word:number):Readonly<{distance:number;normal:Vec2}>|null;
export function clockGlassUnionPath(run:ClockRun,requestedSize:number,origin?:Vec2,tolerance?:number):PreparedPath|null;
export interface ClockContentFormat {readonly bitmapInfo:number;readonly pixelFormat:"RGB101010";readonly bitsPerComponent:10;readonly bitsPerPixel:32;readonly alphaInfo:6;readonly producerScale:2;readonly colorMode:16;readonly opaque:true;readonly backgroundGPUMode:0;readonly targetHeadroom:"unbounded";readonly zeroValueDistance:1;readonly oneValueDistance:-24;readonly wordBits:Readonly<Record<"distance"|"normalX"|"normalY"|"padding",readonly [number,number]>>;readonly coordinateSystem:string;readonly nonzeroPaddingBits:3}
export function nativeClockContentFormat():ClockContentFormat;
export function clockContentLanes(distance:number,normal:Vec2):readonly [number,number,number];
export function nativeClockGradientControlPoints():readonly (readonly Vec2[])[];
export function clockGradientProgress(index:0|1,x:number):number;

export interface ClockTextAlignment {width:number;flush:number;baselineOrigin:Vec2}
export function resolvedClockFlushOffset(advance:number,trailingWhitespace:number,width:number,flush:number):number;
export function clockGlassAlignedPlan(run:ClockRun,requestedSize:number,variant:ClockGlassVariant,box:ClockTextAlignment):ReturnType<typeof clockGlassPlan>&Readonly<{baselineOrigin:Vec2;flushOffset:number}>;
export type ResolvedShellKind="notification"|"apps"|"widget"|"dock";
export interface ResolvedShellPanel {id:string;rect:Rect;radius:number;subdued:boolean;opacity?:number}
export interface ResolvedShellRegion {id:string;rect:Rect;enabled:boolean}
export type ResolvedShellLayout=ShellLayout<{hits:readonly Readonly<ResolvedShellRegion>[]}>&Readonly<{surface:ResolvedShellKind;geometry:"host-resolved"}>;
export function resolvedShellLayout(options:{kind:ResolvedShellKind;scheme:Scheme;rect:Rect;panels:readonly ResolvedShellPanel[];regions?:readonly ResolvedShellRegion[]}):ResolvedShellLayout;
export function resolvedShellHitTest(shell:ResolvedShellLayout|CrowdedDockLayout,x:number,y:number):string|null;
export interface ResolvedAppsGridOptions {origin?:Vec2;width?:number;columns?:number;rowHeight?:number;rowGap?:number;sectionGap?:number;sectionCounts:readonly number[];selected?:readonly number[];direction?:"ltr"|"rtl"}
export interface ResolvedAppsGrid {readonly sections:readonly Rect[];readonly slots:readonly Readonly<{rect:Rect;selected:boolean}>[];readonly geometry:"resolved-grid-projection"}
export function resolvedAppsGrid(options:ResolvedAppsGridOptions):ResolvedAppsGrid;
export interface CrowdedDockItem {id:string;separator:boolean}
export interface CrowdedDockOptions {screen?:Rect;configuredTile?:number;orientation?:DockOrientation;magnification?:boolean;items:readonly CrowdedDockItem[];scheme?:Scheme;radius:number}
export type CrowdedDockLayout=Omit<ResolvedShellLayout,"geometry">&Readonly<{geometry:"bounded-native-crowded";tileSize:number;configuredTile:number;orientation:"bottom";separators:readonly Rect[]}>;
export function nativeDockCrowdedLayout(options:CrowdedDockOptions):CrowdedDockLayout;
export type NativeAppsViewMode="catalog"|"category";
export function nativeAppsView(options:{mode:NativeAppsViewMode;rect?:Rect;scheme?:Scheme;sectionCounts:readonly number[];categoryWidths?:readonly number[];selected?:readonly number[];selectedCategory?:number;scroll?:number;contentHeight:number;radius?:number}):ReturnType<typeof appsGallery>&Readonly<{mode:NativeAppsViewMode;grid:ResolvedAppsGrid;contentHeight:number;categoryStripVisible:boolean;scrollbarVisible:boolean;geometry:"bounded-native-view-transition"}>;
export interface NativeNotificationLineMetrics {titleLines:number;bodyLines:number;bodyPrefixHardBreaks?:number}
export interface NativeNotificationIntrinsic {readonly width:344;readonly height:number;readonly titleHeight:number;readonly bodyHeight:number;readonly bodyOffset:number;readonly textLeading:58;readonly lineWidth:274;readonly scope:"bounded-native-banner-lines"}
export function nativeNotificationIntrinsic(metrics:NativeNotificationLineMetrics):NativeNotificationIntrinsic;
export function nativeNotificationLayout(state:NotificationState,metrics:NativeNotificationLineMetrics,options?:{screen?:Rect;scheme?:Scheme;radius?:number;subdued?:boolean}):NotificationLayout&Readonly<{intrinsic:NativeNotificationIntrinsic}>;
export function nativeSquareWidgetHost(options:{host:Rect;onscreen:boolean;scheme?:Scheme;subdued:boolean;radius:number}):ReturnType<typeof desktopWidget>&Readonly<{onscreen:boolean;geometry:"bounded-native-square-host"}>;
export type NotificationObservationPhase="unseen"|"before-settlement"|"settled"|"after-settlement"|"absent";
export function nativeNotificationObservation(previous:NotificationObservationPhase,metrics:NativeNotificationLineMetrics,sample:Rect|null,options?:{screen?:Rect;scheme?:Scheme;radius?:number;subdued?:boolean;opacity?:number}):Readonly<{phase:NotificationObservationPhase;layout:NotificationLayout}>;
