import type {ContinuousScene,Glass,Surface,SurfaceOptions,Interaction,GlassEffectContainer,UnionOptions,Transition,Rect,Vec2,Scheme,Backend,Viewport,PresentationFrame,PresentationPlan,NativeControlKind,NativeControlOptions,NativeControlState,NativeCommandMenuState,NativeControlLayout,IntrinsicControlSize,NativeControlEvent,ShellLayout,ClockRun,ClockGlassVariant,NotificationState,NotificationEvent,NotificationCause,NotificationStyle,AppsOptions,DockOrientation,ShellNativeSource,WindowActivation,OpticalStyle,Key,Vec4,GlassView,ToolbarItem,ToolbarSpacer,ToolbarBackgroundGroup,PreparedPath,AirMipSource,AirUniforms,AirBleed,ClockGlassVibrancyOperands,NativeNotificationLineMetrics,SegmentLensModelV1,SegmentLensHostPoseV1} from "./index.mjs";
import type {nativeControlLayout,renderNativeControlFrame,renderShellFrame,desktopWidget,dockLayout,notificationLayout,clockFontRequest,clockGlassPlan,nativeWindowCapturedBinding,renderWindowGlassFrame} from "./index.mjs";
export const LP26_CONTROL_KINDS: readonly ["button","segmented","glass-segmented","toolbar-segmented","slider","dropdown","toggle","glass-toggle","command-menu"];
export type LP26ControlKind=NativeControlKind|"command-menu";
export interface LP26PresentationOptions {tileSize?:number;maxPixels?:number;retainLastFrame?:boolean;trackGeometry?:boolean}
export interface LP26HostOptions {scene:ContinuousScene;coordinateRoot?:HTMLElement;scheme?:Scheme;backend?:Backend;samples?:number;presentation?:LP26PresentationOptions}
export interface LP26ViewOptions {size?:Vec2;origin?:Vec2;outset?:number;scene?:ContinuousScene;backend?:Backend;samples?:number;presentation?:LP26PresentationOptions;onError?:(error:unknown)=>void}
export interface LP26Mounted<C> {readonly element:HTMLElement;readonly disposed:boolean;readonly stats:Readonly<{rendered:number;skipped:number}>;invalidate():void;whenIdle():Promise<PresentationPlan|null>;update(patch:Partial<C>):void|Promise<void>;dispose():void}
export interface LP26ControlOptions extends LP26ViewOptions,Omit<NativeControlOptions,"count"|"value"|"time"> {kind?:LP26ControlKind;value?:number|boolean;label?:string;ariaLabel?:string;items?:readonly string[];controlSize?:IntrinsicControlSize;labelWidths?:readonly number[];font?:string;foreground?:"native-matrix"|"dom";foregroundPath?:string;foregroundVector?:PreparedPath;foregroundCoverage?:(x:number,y:number,index:number,sampleX:number,sampleY:number)=>number;menuPlacement?:"auto"|"portable";keyboardPolicy?:"portable"|"native-focused";nativeRestingGeometry?:boolean;/** Opt-in enabled 48pt UIKit motion and native-derived material projection; not full native framebuffer qualification. */segmentLensProfile?:"uikit-motion-preview";segmentWidths?:readonly number[];sliderWidth?:number;layout?:Omit<Parameters<typeof nativeControlLayout>[1],"rect"|"time">;renderOptions?:Omit<NonNullable<Parameters<typeof renderNativeControlFrame>[3]>,"backend"|"foregroundCoverage">;onChange?:(value:number|boolean,state:NativeControlState)=>void;onAction?:(value:number|boolean|undefined,state:NativeControlState|NativeCommandMenuState)=>void}
export interface LP26MountedControl extends LP26Mounted<LP26ControlOptions> {readonly state:NativeControlState|NativeCommandMenuState;readonly layout:NativeControlLayout;readonly lensState?:SegmentLensModelV1;readonly lensPose?:SegmentLensHostPoseV1;setValue(value:number|boolean,options?:{animate?:boolean}):void;setSelected(index:number):void;setEnabled(enabled:boolean):void;focus():void}
export interface LP26FrameContext {origin:Vec2;rect:Rect;scene:ContinuousScene;backend:Backend}
export interface LP26FrameOptions extends LP26ViewOptions {size:Vec2;content?:Node;frame:(context:LP26FrameContext)=>(viewport:Viewport)=>PresentationFrame|Promise<PresentationFrame>}
export interface LP26GlassOptions extends LP26ViewOptions {size:Vec2;content?:Node;glass?:Glass;surface?:Surface|((rect:Rect)=>Surface);glassOptions?:Partial<SurfaceOptions>;interaction?:Interaction;container?:GlassEffectContainer;union?:readonly Surface[];unionOptions?:UnionOptions;transition?:{from:Surface;to:Surface;progress:number;style?:Transition};presence?:{progress:number;appearing?:boolean;style?:Transition}}
export interface LP26AppKitGlassOptions extends LP26ViewOptions {size:Vec2;content?:Node;style?:OpticalStyle;cornerRadius?:number;tintColor?:Vec4|null;id?:Key|null;namespace?:Key;effectIsInteractive?:boolean;interaction?:Interaction}
export interface LP26PublicContainerOptions extends LP26ViewOptions {size:Vec2;content?:Node;spacing?:number|null;members?:readonly Surface[];interaction?:Interaction}
export interface LP26AppKitContainerOptions extends Omit<LP26PublicContainerOptions,"members"|"spacing"> {members?:readonly (Surface|GlassView<unknown>)[];spacing?:number}
export interface LP26PublicButtonOptions extends LP26ViewOptions {size:Vec2;appearance?:"native-control"|"descriptor";font?:string;foreground?:"native-matrix"|"dom";foregroundPath?:string;foregroundVector?:PreparedPath;foregroundCoverage?:(x:number,y:number,index:number,sampleX:number,sampleY:number)=>number;label?:string;ariaLabel?:string;enabled?:boolean;glass?:Glass;glassOptions?:Partial<SurfaceOptions>;scheme?:Scheme;tintColor?:Vec4|null;interaction?:Interaction;onAction?:()=>void}
export interface LP26AppKitButtonOptions extends LP26PublicButtonOptions {radii:Vec4}
export interface LP26ToolbarOptions extends LP26ViewOptions {size:Vec2;entries:readonly ((ToolbarItem&{rect?:Rect;content?:Node})|ToolbarSpacer)[];groups:Readonly<Record<string,{rect:Rect;radii:Vec4}>>;scheme?:Scheme;accentColor?:Vec4|null}
type ShellRenderOptions=Omit<NonNullable<Parameters<typeof renderShellFrame>[3]>,"backend">;
export interface LP26ShellOptions extends LP26ViewOptions {content?:Node;layout:ShellLayout<object>|((origin:Vec2)=>ShellLayout<object>);renderOptions?:ShellRenderOptions}
export interface LP26WidgetOptions extends LP26ViewOptions {nativeHost?:{onscreen:boolean;subdued:boolean;radius:number};content?:Node;scheme?:Scheme;widget?:Parameters<typeof desktopWidget>[0];renderOptions?:ShellRenderOptions}
export interface LP26AppsOptions extends LP26ViewOptions {scheme?:Scheme;items?:readonly {name:string;category:string}[];categories?:readonly string[];layout?:AppsOptions;renderOptions?:ShellRenderOptions;onSelect?:(item:{name:string;category:string})=>void;onBack?:()=>void;onMore?:()=>void}
export interface LP26DockItem {label:string;content?:Node}
export interface LP26DockOptions extends LP26ViewOptions {scheme?:Scheme;items?:readonly LP26DockItem[];tileSize?:number;orientation?:DockOrientation;length?:number;layout?:Parameters<typeof dockLayout>[0];renderOptions?:ShellRenderOptions;onSelect?:(item:LP26DockItem,index:number)=>void}
export interface LP26NotificationOptions extends LP26ViewOptions {nativeMetrics?:NativeNotificationLineMetrics;width?:number;height?:number;gap?:number;scheme?:Scheme;style?:NotificationStyle;groupCount?:number;title?:string;body?:string;timeoutMs?:number;swipeThreshold?:number;layout?:Parameters<typeof notificationLayout>[1];renderOptions?:ShellRenderOptions;onAction?:(state:NotificationState)=>void;onDismiss?:(cause:NotificationCause|null,state:NotificationState)=>void}
export interface LP26WindowOptions extends LP26ViewOptions {size:Vec2;content?:Node;active?:boolean;surface?:Surface|((rect:Rect)=>Surface);glass?:Glass;shape?:SurfaceOptions["shape"];radii?:SurfaceOptions["radii"];source?:ShellNativeSource;activeBinding?:ReturnType<typeof nativeWindowCapturedBinding>;inactiveBinding?:ReturnType<typeof nativeWindowCapturedBinding>;renderOptions?:Partial<Parameters<typeof renderWindowGlassFrame>[3]>}
export interface LP26ClockNativeAppearance {background:{source:AirMipSource;sourceRect:Rect;uniforms:AirUniforms;bleed?:AirBleed|null}|((context:{surface:Surface;plan:ReturnType<typeof clockGlassPlan>;scene:ContinuousScene})=>{source:AirMipSource;sourceRect:Rect;uniforms:AirUniforms;bleed?:AirBleed|null});vibrancy:(context:{layer:"gradient"|"highlight";x:number;y:number;plan:ReturnType<typeof clockGlassPlan>;destination:Vec4;scene:ContinuousScene})=>(Omit<ClockGlassVibrancyOperands,"destination">&{destination?:Vec4})|null}
export interface LP26ClockOptions extends LP26ViewOptions {nativeAppearance?:LP26ClockNativeAppearance;size:Vec2;text:string;pointSize:number;baseline?:Vec2;alignment?:{baselineOrigin:Vec2;width:number;flush:number};variant?:ClockGlassVariant;run?:ClockRun;resolveRun?:(request:ReturnType<typeof clockFontRequest>)=>ClockRun|Promise<ClockRun>;glass?:Glass;fill?:string}
export interface LP26UI {
 readonly scene:ContinuousScene;setScene(scene:ContinuousScene):void;dispose():void;
 control(host:HTMLElement,config:LP26ControlOptions):LP26MountedControl;
 button(host:HTMLElement,config?:LP26ControlOptions):LP26MountedControl;
 segmented(host:HTMLElement,config:LP26ControlOptions):LP26MountedControl;
 glassSegmented(host:HTMLElement,config:LP26ControlOptions):LP26MountedControl;
 toolbarSegmented(host:HTMLElement,config:LP26ControlOptions):LP26MountedControl;
 slider(host:HTMLElement,config?:LP26ControlOptions):LP26MountedControl;
 dropdown(host:HTMLElement,config:LP26ControlOptions):LP26MountedControl;
 toggle(host:HTMLElement,config?:LP26ControlOptions):LP26MountedControl;
 glassToggle(host:HTMLElement,config?:LP26ControlOptions):LP26MountedControl;
 commandMenu(host:HTMLElement,config:LP26ControlOptions):LP26MountedControl;
 frame(host:HTMLElement,config:LP26FrameOptions):LP26Mounted<LP26FrameOptions>;
 glass(host:HTMLElement,config:LP26GlassOptions):LP26Mounted<LP26GlassOptions>;
 glassEffect(host:HTMLElement,config:LP26GlassOptions):LP26Mounted<LP26GlassOptions>;
 glassEffectView(host:HTMLElement,config:LP26AppKitGlassOptions):LP26Mounted<LP26AppKitGlassOptions>;
 glassEffectContainer(host:HTMLElement,config:LP26PublicContainerOptions):LP26Mounted<LP26PublicContainerOptions>;
 glassEffectContainerView(host:HTMLElement,config:LP26AppKitContainerOptions):LP26Mounted<LP26AppKitContainerOptions>;
 glassButton(host:HTMLElement,config:LP26PublicButtonOptions):LP26Mounted<LP26PublicButtonOptions>;
 glassProminentButton(host:HTMLElement,config:LP26PublicButtonOptions):LP26Mounted<LP26PublicButtonOptions>;
 appKitGlassButton(host:HTMLElement,config:LP26AppKitButtonOptions):LP26Mounted<LP26AppKitButtonOptions>;
 toolbar(host:HTMLElement,config:LP26ToolbarOptions):LP26Mounted<LP26ToolbarOptions>&{readonly backgroundPlan:readonly ToolbarBackgroundGroup[]};
 shell(host:HTMLElement,config:LP26ShellOptions):LP26Mounted<LP26ShellOptions>&{readonly layout:ShellLayout<object>};
 widget(host:HTMLElement,config?:LP26WidgetOptions):LP26Mounted<LP26WidgetOptions>;
 apps(host:HTMLElement,config?:LP26AppsOptions):LP26Mounted<LP26AppsOptions>;
 dock(host:HTMLElement,config?:LP26DockOptions):LP26Mounted<LP26DockOptions>&{resize(delta:Vec2,min?:number,max?:number):void;magnification(peak:number,distance:number,reach:number):number};
 notification(host:HTMLElement,config?:LP26NotificationOptions):Omit<LP26Mounted<LP26NotificationOptions>,"update">&{readonly state:NotificationState;dispatch(event:NotificationEvent):void};
 window(host:HTMLElement,config:LP26WindowOptions):LP26Mounted<LP26WindowOptions>&{readonly state:WindowActivation;setActive(active:boolean):void};
 clock(host:HTMLElement,config:LP26ClockOptions):LP26Mounted<LP26ClockOptions>&{readonly ready:Promise<void>;readonly plan:ReturnType<typeof clockGlassPlan>|null};
}
export function createLP26UI(options:LP26HostOptions):LP26UI;
