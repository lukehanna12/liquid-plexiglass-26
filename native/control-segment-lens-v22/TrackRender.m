#import <QuartzCore/CARenderer.h>
#import <CommonCrypto/CommonDigest.h>
#import "Trace.h"
#import <UIKit/UIKit.h>
#import <QuartzCore/QuartzCore.h>
#import <Metal/Metal.h>
#import <objc/runtime.h>
#import <objc/message.h>
#import <dlfcn.h>
#import <math.h>
static NSString *output;
static void emit(NSDictionary *r) {
 @autoreleasepool {
  NSError *error=nil;NSData *d=[NSJSONSerialization dataWithJSONObject:r options:NSJSONWritingSortedKeys error:&error];
  if(!d){d=[NSJSONSerialization dataWithJSONObject:@{@"kind":@"json-error",@"error":error.localizedDescription?:@"unknown"} options:0 error:nil];}
  NSFileHandle *h=[NSFileHandle fileHandleForWritingAtPath:output];[h seekToEndOfFile];[h writeData:d];[h writeData:[@"\n" dataUsingEncoding:NSUTF8StringEncoding]];[h closeFile];
 }
}
static id num(double v){return isfinite(v)?@(v):[NSString stringWithFormat:@"%g",v];}
static NSArray *rect(CGRect r){return @[num(r.origin.x),num(r.origin.y),num(r.size.width),num(r.size.height)];}
static NSArray *point(CGPoint p){return @[num(p.x),num(p.y)];}
static NSString *ident(id x){return x?[NSString stringWithFormat:@"%p",x]:@"";}
static NSString *cls(id x){return x?NSStringFromClass([x class]):@"";}
static id color(CGColorRef c){
 if(!c)return NSNull.null;
 size_t n=CGColorGetNumberOfComponents(c);const CGFloat *a=CGColorGetComponents(c);
 NSMutableArray *v=[NSMutableArray array];for(size_t i=0;i<n;i++)[v addObject:num(a[i])];
 CGColorSpaceRef space=CGColorGetColorSpace(c);CFStringRef name=space?CGColorSpaceCopyName(space):NULL;
 id result=@{@"components":v,@"space":name?(__bridge NSString*)name:@"unknown"};
 if(name)CFRelease(name);return result;
}
static id encode(id x){
 if(!x)return NSNull.null;
 if(CFGetTypeID((__bridge CFTypeRef)x)==CGColorGetTypeID())return color((__bridge CGColorRef)x);
 if([x isKindOfClass:NSNumber.class])return num([x doubleValue]);
 if([x isKindOfClass:NSString.class])return x;
 if([x isKindOfClass:NSValue.class]){const char *t=[x objCType];if(!strcmp(t,@encode(CGRect)))return rect([x CGRectValue]);if(!strcmp(t,@encode(CGPoint)))return point([x CGPointValue]);if(!strcmp(t,@encode(CGSize))){CGSize s=[x CGSizeValue];return @[num(s.width),num(s.height)];}if(strstr(t,"CAColorMatrix")){NSUInteger size=0;NSGetSizeAndAlignment(t,&size,NULL);if(size==80){float a[20];[x getValue:a size:80];NSMutableArray *m=[NSMutableArray array];for(int i=0;i<20;i++)[m addObject:num(a[i])];return m;}return @{@"type":@(t),@"size":@(size)};}return [NSString stringWithUTF8String:t];}
 if([x isKindOfClass:NSArray.class]){NSMutableArray *a=[NSMutableArray array];for(id v in x)[a addObject:encode(v)];return a;}
 return cls(x);
}
static NSDictionary *state(CALayer *l){
 CATransform3D t=l.transform;
 return @{@"bounds":rect(l.bounds),@"position":point(l.position),@"anchor":point(l.anchorPoint),@"opacity":num(l.opacity),@"radius":num(l.cornerRadius),@"hidden":@(l.hidden),@"backgroundColor":color(l.backgroundColor),@"borderColor":color(l.borderColor),@"borderWidth":num(l.borderWidth),@"shadowColor":color(l.shadowColor),@"shadowOpacity":num(l.shadowOpacity),@"shadowRadius":num(l.shadowRadius),@"shadowOffset":@[num(l.shadowOffset.width),num(l.shadowOffset.height)],@"cornerCurve":l.cornerCurve?:@"",@"masksToBounds":@(l.masksToBounds),@"contentsClass":l.contents?cls(l.contents):@"",@"contentsScale":num(l.contentsScale),@"transform":@[num(t.m11),num(t.m12),num(t.m13),num(t.m14),num(t.m21),num(t.m22),num(t.m23),num(t.m24),num(t.m31),num(t.m32),num(t.m33),num(t.m34),num(t.m41),num(t.m42),num(t.m43),num(t.m44)]};
}
static NSDictionary *anim(CAAnimation *a){
 NSMutableDictionary *r=[@{@"class":cls(a),@"duration":num(a.duration),@"beginTime":num(a.beginTime),@"timeOffset":num(a.timeOffset),@"speed":num(a.speed),@"fillMode":a.fillMode?:@"",@"removed":@(a.removedOnCompletion)} mutableCopy];
 if(a.timingFunction){NSMutableArray *v=[NSMutableArray array];for(int i=0;i<4;i++){float p[2];[a.timingFunction getControlPointAtIndex:i values:p];[v addObject:@[num(p[0]),num(p[1])]];}r[@"timing"]=v;}
 if([a isKindOfClass:CAPropertyAnimation.class])r[@"keyPath"]=((CAPropertyAnimation *)a).keyPath?:@"";
 if([a isKindOfClass:CABasicAnimation.class]){CABasicAnimation *b=(id)a;r[@"from"]=encode(b.fromValue);r[@"to"]=encode(b.toValue);r[@"by"]=encode(b.byValue);}
 if([a isKindOfClass:CASpringAnimation.class]){CASpringAnimation *s=(id)a;r[@"mass"]=num(s.mass);r[@"stiffness"]=num(s.stiffness);r[@"damping"]=num(s.damping);r[@"initialVelocity"]=num(s.initialVelocity);r[@"settlingDuration"]=num(s.settlingDuration);}
 if([a isKindOfClass:CAKeyframeAnimation.class]){CAKeyframeAnimation *k=(id)a;r[@"values"]=encode(k.values);r[@"keyTimes"]=encode(k.keyTimes);}
 if([a isKindOfClass:CAAnimationGroup.class]){NSMutableArray *v=[NSMutableArray array];for(CAAnimation *c in ((CAAnimationGroup*)a).animations)[v addObject:anim(c)];r[@"children"]=v;}
 return r;
}
static NSDictionary *optical(CALayer *l){
 NSMutableDictionary *r=[NSMutableDictionary dictionary];
 @try{
  NSMutableArray *a=[NSMutableArray array];for(id f in l.filters?:@[]){
   NSMutableDictionary *v=[NSMutableDictionary dictionary];
   @try{for(NSString *k in [f valueForKey:@"inputKeys"]?:@[]){id q=[f valueForKey:k];if(q)v[k]=encode(q);}}@catch(NSException *e){}
   [a addObject:@{@"class":cls(f),@"type":encode([f valueForKey:@"type"]),@"inputs":v}];
  }if(a.count)r[@"filters"]=a;
  for(NSString *k in @[@"effect",@"geometry",@"sourceLayer",@"matchesPosition",@"matchesTransform",@"matchesOpacity",@"hidesSourceLayer",@"sourceLayerOpacityScale",@"operation",@"mode",@"contentsOneValueDistance",@"contentsZeroValueDistance"]){
   SEL sel=NSSelectorFromString(k);if(![l respondsToSelector:sel])continue;
   Method m=class_getInstanceMethod(l.class,sel);if(!m||method_getNumberOfArguments(m)!=2)continue;
   const char *t=method_getTypeEncoding(m);
   if(t[0]=='@'){id v=((id(*)(id,SEL))objc_msgSend)(l,sel);if(v){if([v isKindOfClass:CALayer.class])r[k]=@{@"id":ident(v),@"class":cls(v)};else if([k isEqual:@"effect"]){
    NSMutableDictionary *ev=[NSMutableDictionary dictionary];for(NSString *p in @[@"minimum",@"maximum",@"angle",@"curvature",@"height",@"maskOffset",@"amount",@"global",@"spread",@"keyAmount",@"keyAngle",@"keyHeight",@"keyHeightOffset",@"keyHeightScale",@"keySpread",@"keySpreadOffset",@"keySpreadScale",@"fillAmount",@"fillAngle",@"fillHeight",@"fillHeightOffset",@"fillHeightScale",@"fillSpread",@"fillSpreadOffset",@"fillSpreadScale"]){SEL es=NSSelectorFromString(p);Method em=class_getInstanceMethod([v class],es);if(!em||method_getNumberOfArguments(em)!=2)continue;const char *et=method_getTypeEncoding(em);if(et[0]=='d')ev[p]=num(((double(*)(id,SEL))objc_msgSend)(v,es));else if(et[0]=='B')ev[p]=@(((BOOL(*)(id,SEL))objc_msgSend)(v,es));}
    r[k]=@{@"class":cls(v),@"values":ev};}else r[k]=cls(v);}}
   else if(t[0]=='d')r[k]=num(((double(*)(id,SEL))objc_msgSend)(l,sel));
   else if(t[0]=='B')r[k]=@(((BOOL(*)(id,SEL))objc_msgSend)(l,sel));
   else if(t[0]=='q'||t[0]=='Q')r[k]=@(((NSInteger(*)(id,SEL))objc_msgSend)(l,sel));
   else if(t[0]=='i'||t[0]=='I')r[k]=@(((int(*)(id,SEL))objc_msgSend)(l,sel));
  }
 }@catch(NSException *e){r[@"error"]=e.reason?:e.name;}return r;
}
static void collect(CALayer *l,NSString *path,NSMutableArray *rows,NSMutableSet *seen,int depth){
 if(!l||depth>40||[seen containsObject:ident(l)])return;[seen addObject:ident(l)];
 @try {
  NSMutableDictionary *r=[@{@"id":ident(l),@"class":cls(l),@"path":path,@"model":state(l),@"optical":optical(l)} mutableCopy];
  @try{CALayer *p=l.presentationLayer;r[@"presentation"]=p?state(p):NSNull.null;}@catch(NSException *e){r[@"presentationError"]=e.reason?:e.name;}
  @try{NSMutableArray *a=[NSMutableArray array];for(NSString *k in l.animationKeys){CAAnimation *x=[l animationForKey:k];if(x)[a addObject:@{@"key":k,@"animation":anim(x)}];}r[@"animations"]=a;}@catch(NSException *e){r[@"animationError"]=e.reason?:e.name;}
  [rows addObject:r];
  if(l.mask)collect(l.mask,[path stringByAppendingString:@"/mask"],rows,seen,depth+1);
  int i=0;for(CALayer *c in l.sublayers)collect(c,[path stringByAppendingFormat:@"/%d",i++],rows,seen,depth+1);
 }@catch(NSException *e){[rows addObject:@{@"path":path,@"class":cls(l),@"error":e.reason?:e.name}];}
}
static NSArray *graph(CALayer *l){NSMutableArray *a=[NSMutableArray array];collect(l,@"0",a,[NSMutableSet set],0);return a;}
static NSArray *methods(Class c){
 NSMutableArray *a=[NSMutableArray array];unsigned n=0;Method *m=class_copyMethodList(c,&n);
 for(unsigned i=0;i<n;i++){
  NSString *s=NSStringFromSelector(method_getName(m[i]));Dl_info d={0};dladdr((void*)method_getImplementation(m[i]),&d);
  [a addObject:@{@"name":s,@"type":@(method_getTypeEncoding(m[i])),@"offset":@((uintptr_t)method_getImplementation(m[i])-(uintptr_t)d.dli_fbase),@"image":d.dli_fname?@(d.dli_fname):@""}];
 }free(m);return a;
}
static NSArray *ivars(Class c){NSMutableArray *a=[NSMutableArray array];unsigned n=0;Ivar *v=class_copyIvarList(c,&n);for(unsigned i=0;i<n;i++)[a addObject:@{@"name":@(ivar_getName(v[i])),@"type":@(ivar_getTypeEncoding(v[i])),@"offset":@(ivar_getOffset(v[i]))}];free(v);return a;}
static UIView *findLens(UIView *v){if([cls(v) containsString:@"LiquidLensView"])return v;for(UIView *c in v.subviews){UIView *found=findLens(c);if(found)return found;}return nil;}
static void viewGraph(UIView *v,NSString *p,NSMutableArray *a){
 [a addObject:@{@"class":cls(v),@"path":p,@"frame":rect(v.frame),@"layer":ident(v.layer),@"id":ident(v),@"backgroundColor":v.backgroundColor?color(v.backgroundColor.CGColor):NSNull.null,@"tintColor":v.tintColor?color(v.tintColor.CGColor):NSNull.null,@"alpha":num(v.alpha),@"hidden":@(v.hidden)}];int i=0;for(UIView *c in v.subviews)viewGraph(c,[p stringByAppendingFormat:@"/%d",i++],a);
}
static UISegmentedControl *control;static UIWindow *window;static UIWindowScene *scene;static NSUInteger tick;
static NSDictionary *scalarIvars(id obj){
 NSMutableDictionary *r=[NSMutableDictionary dictionary];if(!obj)return r;
 for(Class c=[obj class];c && c!=UIView.class && c!=NSObject.class;c=class_getSuperclass(c)){unsigned n=0;Ivar *v=class_copyIvarList(c,&n);
 for(unsigned i=0;i<n;i++){const char *t=ivar_getTypeEncoding(v[i]);const char *k=ivar_getName(v[i]);if(!t||!k)continue;const unsigned char *p=(const unsigned char *)(__bridge const void*)obj+ivar_getOffset(v[i]);NSString *key=@(k);
  if(!strcmp(t,"d")){double x;memcpy(&x,p,8);r[key]=num(x);}
  else if(!strcmp(t,"f")){float x;memcpy(&x,p,4);r[key]=num(x);}
  else if(!strcmp(t,"B")){r[key]=@(*p!=0);}
  else if(!strcmp(t,"q")){int64_t x;memcpy(&x,p,8);r[key]=@(x);}
  else if(!strcmp(t,"Q")){uint64_t x;memcpy(&x,p,8);r[key]=@(x);}
  else if(!strcmp(k,"_segmentedControlFlags")){uint64_t x;memcpy(&x,p,8);r[key]=[NSString stringWithFormat:@"%016llx",x];}
  else if(!strcmp(t,@encode(CGPoint))){CGPoint x;memcpy(&x,p,sizeof(x));r[key]=point(x);}
  else if(!strcmp(t,@encode(CGRect))){CGRect x;memcpy(&x,p,sizeof(x));r[key]=rect(x);}
 }
 free(v);}return r;
}
static id getter(id obj,NSString *name){
 SEL sel=NSSelectorFromString(name);if(!obj||![obj respondsToSelector:sel])return nil;
 Method m=class_getInstanceMethod([obj class],sel);if(!m||method_getNumberOfArguments(m)!=2)return nil;
 const char *t=method_getTypeEncoding(m);if(!t||t[0]!='@')return nil;
 return ((id(*)(id,SEL))objc_msgSend)(obj,sel);
}
static NSArray *chain(id obj){
 NSMutableArray *a=[NSMutableArray array];
 for(Class c=[obj class];c&&c!=NSObject.class&&c!=UIView.class;c=class_getSuperclass(c)){
  [a addObject:@{@"class":NSStringFromClass(c),@"methods":methods(c),@"ivars":ivars(c)}];
 }
 return a;
}
static NSDictionary *extra(UIView *lens){
 NSMutableDictionary *r=[NSMutableDictionary dictionary];r[@"control"]=scalarIvars(control);NSMutableDictionary *flags=[NSMutableDictionary dictionary];for(NSString *k in @[@"_disableSlidingControl",@"_useLiquidLensView",@"_useC2Animation",@"_useGlass",@"_usesNewAnimations"]){SEL sel=NSSelectorFromString(k);if([control respondsToSelector:sel])flags[k]=@(((BOOL(*)(id,SEL))objc_msgSend)(control,sel));}r[@"flags"]=flags;
 Ivar storage=class_getInstanceVariable(UISegmentedControl.class,"_appearanceStorage");
 id store=storage?object_getIvar(control,storage):nil;
 if(store){r[@"appearanceStorage"]=@{@"class":cls(store),@"ivars":scalarIvars(store)}; for(NSString *k in @[@"styleProvider",@"provider"]){id v=getter(store,k);if(v)r[k]=cls(v);}}
r[@"lens"]=scalarIvars(lens);
 for(NSString *name in @[@"spec",@"liftProgress",@"flexInteraction",@"glass",@"liftPortal",@"liftedContainerView",@"liftedContentView",@"restingBackground",@"restingShadowProperties"]){
  @try{
   id v=getter(lens,name);if(v){NSMutableDictionary *info=[@{@"id":ident(v),@"class":cls(v),@"ivars":scalarIvars(v)} mutableCopy];if([name isEqual:@"spec"]){for(NSString *key in @[@"liftSpring",@"unLiftSpring"]){id v0=getter(v,key);if(v0)info[key]=scalarIvars(v0);}}if([name isEqual:@"liftProgress"]){for(NSString *key in @[@"value",@"presentationValue",@"velocity"]){SEL sel=NSSelectorFromString(key);Method m=class_getInstanceMethod([v class],sel);if(m&&method_getTypeEncoding(m)[0]=='d')info[key]=num(((double(*)(id,SEL))objc_msgSend)(v,sel));}id wrapped=getter(v,@"animatableProperty");if(wrapped)info[@"wrappedClass"]=cls(wrapped);}if([v isKindOfClass:UIView.class]){UIView *view=v;info[@"frame"]=rect(view.frame);info[@"alpha"]=num(view.alpha);info[@"layer"]=ident(view.layer);}r[name]=info;}
  }@catch(NSException *e){r[name]=@{@"error":e.reason?:e.name};}
 }
 return r;
}
static void setObject(id o,NSString *k,id v){SEL s=NSSelectorFromString(k);if([o respondsToSelector:s])((void(*)(id,SEL,id))objc_msgSend)(o,s,v);}
static void setInt(id o,NSString *k,NSInteger v){SEL s=NSSelectorFromString(k);if([o respondsToSelector:s])((void(*)(id,SEL,NSInteger))objc_msgSend)(o,s,v);}
static void setDouble(id o,NSString *k,double v){SEL s=NSSelectorFromString(k);if([o respondsToSelector:s])((void(*)(id,SEL,double))objc_msgSend)(o,s,v);}
@interface OwnedEvent:UIEvent
@property(nonatomic,strong) UITouch *owned;
@end
@implementation OwnedEvent
-(UIEventType)type{return UIEventTypeTouches;}
-(NSTimeInterval)timestamp{return self.owned.timestamp;}
-(UITouch*)_firstTouchForView:(UIView*)view{return self.owned;}
-(NSSet<UITouch*>*)_touchesForView:(UIView*)view withPhase:(UITouchPhase)phase{return self.owned.phase==phase?self.allTouches:[NSSet set];}
-(NSSet<UITouch*>*)allTouches{return [NSSet setWithObject:self.owned];}
-(NSSet<UITouch*>*)touchesForView:(UIView*)view{return self.allTouches;}
-(NSSet<UITouch*>*)touchesForWindow:(UIWindow*)window{return self.allTouches;}
-(NSSet<UITouch*>*)touchesForGestureRecognizer:(UIGestureRecognizer*)g{return self.allTouches;}
-(NSArray<UITouch*>*)coalescedTouchesForTouch:(UITouch*)t{return @[t];}
@end
static UITouch *ownedTouch;
static NSUInteger actions;
static void dispatchTouch(NSString *stage,UITouchPhase phase,double x,double y){
 @try{
  if(phase==UITouchPhaseBegan){
   ownedTouch=[(id)[UITouch alloc] init];setObject(ownedTouch,@"setWindow:",window);setObject(ownedTouch,@"setView:",control);setInt(ownedTouch,@"_setType:",UITouchTypeDirect);setInt(ownedTouch,@"setTapCount:",1);setInt(ownedTouch,@"_setIsFirstTouchForView:",YES);setDouble(ownedTouch,@"setInitialTouchTimestamp:",CACurrentMediaTime());
  }
  if(!ownedTouch){emit(@{@"kind":@"event-error",@"stage":stage,@"error":@"no touch"});return;}
  setInt(ownedTouch,@"setPhase:",phase);setDouble(ownedTouch,@"setTimestamp:",CACurrentMediaTime());
  CGPoint p=[control convertPoint:CGPointMake(x,y) toView:window];
  ((void(*)(id,SEL,CGPoint,BOOL))objc_msgSend)(ownedTouch,NSSelectorFromString(@"_setLocationInWindow:resetPrevious:"),p,phase==UITouchPhaseBegan);
  CGPoint check=[ownedTouch locationInView:control];
  emit(@{@"kind":@"event",@"stage":stage,@"phase":@(phase),@"requested":point(CGPointMake(x,y)),@"actual":point(check),@"time":num(CACurrentMediaTime()),@"selected":@(control.selectedSegmentIndex)});
  NSSet *set=[NSSet setWithObject:ownedTouch];UIEvent *event;
  if([NSProcessInfo.processInfo.arguments containsObject:@"native-event"]){
   Class cls=NSClassFromString(@"UITouchesEvent");event=((id(*)(id,SEL))objc_msgSend)([cls alloc],NSSelectorFromString(@"_init"));
   ((void(*)(id,SEL,id,BOOL))objc_msgSend)(event,NSSelectorFromString(@"_addTouch:forDelayedDelivery:"),ownedTouch,NO);
   id first=((id(*)(id,SEL,id))objc_msgSend)(event,NSSelectorFromString(@"_firstTouchForView:"),control);
   emit(@{@"kind":@"native-event-check",@"stage":stage,@"matching":@(first==ownedTouch),@"allTouches":@(event.allTouches.count)});
  }else{OwnedEvent *e=[OwnedEvent new];e.owned=ownedTouch;event=e;}
  if(phase==UITouchPhaseBegan)[control touchesBegan:set withEvent:event];
  else if(phase==UITouchPhaseMoved)[control touchesMoved:set withEvent:event];
  else if(phase==UITouchPhaseEnded)[control touchesEnded:set withEvent:event];
  else [control touchesCancelled:set withEvent:event];
  emit(@{@"kind":@"event-return",@"stage":stage,@"selected":@(control.selectedSegmentIndex),@"time":num(CACurrentMediaTime()),@"actions":@(actions)});
 }@catch(NSException *e){emit(@{@"kind":@"event-error",@"stage":stage,@"name":e.name,@"error":e.reason?:@""});}
}
static void sampleState(NSString *stage,double x){
 @try{
  UIView *lens=findLens(control);NSMutableArray *views=[NSMutableArray array];viewGraph(control,@"0",views);
  NSMutableDictionary *row=[@{@"kind":@"sample",@"tick":@(++tick),@"stage":stage,@"time":num(CACurrentMediaTime()),@"x":num(x),@"selected":@(control.selectedSegmentIndex),@"active":@(scene.activationState),@"views":views,@"lens":lens?ident(lens):@"",@"lensLayer":lens?ident(lens.layer):@"",@"graph":lens?graph(lens.layer):@[],@"extra":extra(lens),@"actions":@(actions)} mutableCopy];
  if([@[@"baseline",@"drag-down",@"drag-event",@"drag-up",@"tap-up"] containsObject:stage]){row[@"windowGraph"]=graph(window.layer);}
  emit(row);
 }@catch(NSException *e){emit(@{@"kind":@"sample-error",@"stage":stage,@"name":e.name,@"error":e.reason?:@""});}
}
static void after(double t,dispatch_block_t b){dispatch_after(dispatch_time(DISPATCH_TIME_NOW,(int64_t)(t*NSEC_PER_SEC)),dispatch_get_main_queue(),b);}
static void providerProbe(void){
 for(NSString *name in @[@"UISegmentedControlDefaultStyleProvider",@"UISegmentedControlGlassStyleProvider",@"UISegmentedControlMacGlassStyleProvider",@"UISegmentedControlTabStyleProvider"]){
  @try{
   Class c=NSClassFromString(name);if(!c)continue;id v=[[c alloc]init];NSMutableDictionary *row=[NSMutableDictionary dictionary];
   for(NSString *key in @[@"allowFreeSelectionSliding",@"useC2Animation",@"useLensView",@"animateSlidingSelectionByDefault",@"alwaysUseConcentricCornerRadius"]){SEL sel=NSSelectorFromString(key);if([v respondsToSelector:sel])row[key]=@(((BOOL(*)(id,SEL))objc_msgSend)(v,sel));}
   emit(@{@"kind":@"provider-policy",@"class":name,@"values":row});
  }@catch(NSException *e){emit(@{@"kind":@"provider-error",@"class":name,@"error":e.reason?:e.name});}
 }
 // Controlled provider substitution only in this owned process; keep the
 // ordinary UIKit glass provider implementation, not a fabricated policy.
 if([NSProcessInfo.processInfo.arguments containsObject:@"free-provider"]){
  Class mac=NSClassFromString(@"UISegmentedControlMacGlassStyleProvider"),ios=NSClassFromString(@"UISegmentedControlGlassStyleProvider");
  SEL sel=NSSelectorFromString(@"allowFreeSelectionSliding");
  Method m=class_getInstanceMethod(mac,sel),i=class_getInstanceMethod(ios,sel);
  if(m&&i){method_setImplementation(m,method_getImplementation(i));emit(@{@"kind":@"provider-substitution",@"from":NSStringFromClass(mac),@"to":NSStringFromClass(ios),@"selector":NSStringFromSelector(sel)});}
 }
}
typedef struct{double a,b;BOOL c,d;double e,f,g,h,i,j,k;} SpringParameters;
static void installBehaviorHook(NSString *name){
 Class c=NSClassFromString(name);SEL sel=NSSelectorFromString(@"parametersForTransitionFromState:toState:");Method m=class_getInstanceMethod(c,sel);if(!m)return;
 NSMethodSignature *sig=[NSMethodSignature signatureWithObjCTypes:method_getTypeEncoding(m)];
 if(sig.methodReturnLength!=sizeof(SpringParameters)){emit(@{@"kind":@"abi-reject",@"class":name,@"actual":@(sig.methodReturnLength),@"expected":@(sizeof(SpringParameters))});return;}
 IMP old=method_getImplementation(m);
 IMP imp=imp_implementationWithBlock(^SpringParameters(id self,int from,int to){
  SpringParameters p=((SpringParameters(*)(id,SEL,int,int))old)(self,sel,from,to);
  emit(@{@"kind":@"spring-parameters",@"class":name,@"fromState":@(from),@"toState":@(to),@"time":num(CACurrentMediaTime()),@"doubles":@[num(p.a),num(p.b),num(p.e),num(p.f),num(p.g),num(p.h),num(p.i),num(p.j),num(p.k)],@"flags":@[@(p.c),@(p.d)],@"values":scalarIvars(self)});
  return p;
 });method_setImplementation(m,imp);
}
static void installHooks(void){
 installBehaviorHook(@"UIViewSpringAnimationBehavior");
 installBehaviorHook(@"UIViewSpringAnimationBehaviorSettings");
 installBehaviorHook(@"UIResponseFactorViewSpringAnimationBehavior");
 Class meta=object_getClass(UIView.class);
 SEL a=NSSelectorFromString(@"_animateUsingSpringWithDampingRatio:response:tracking:dampingRatioSmoothing:responseSmoothing:targetSmoothing:projectionDeceleration:animations:completion:");
 Method m=class_getInstanceMethod(meta,a);
 if(m){
  IMP old=method_getImplementation(m);
  IMP imp=imp_implementationWithBlock(^(id self,double d,double r,BOOL tr,double ds,double rs,double ts,double pd,id anim,id comp){
   emit(@{@"kind":@"spring-call",@"api":NSStringFromSelector(a),@"time":num(CACurrentMediaTime()),@"damping":num(d),@"response":num(r),@"tracking":@(tr),@"dampingSmoothing":num(ds),@"responseSmoothing":num(rs),@"targetSmoothing":num(ts),@"projectionDeceleration":num(pd)});
   ((void(*)(id,SEL,double,double,BOOL,double,double,double,double,id,id))old)(self,a,d,r,tr,ds,rs,ts,pd,anim,comp);
  });method_setImplementation(m,imp);
 }
 SEL b=NSSelectorFromString(@"_animateUsingSpringWithDampingRatio:response:tracking:dampingRatioSmoothing:responseSmoothing:targetSmoothing:projectionDeceleration:retargetImpulse:animations:completion:");
 m=class_getInstanceMethod(meta,b);
 if(m){IMP old=method_getImplementation(m);IMP imp=imp_implementationWithBlock(^(id self,double d,double r,BOOL tr,double ds,double rs,double ts,double pd,double ri,id anim,id comp){
  emit(@{@"kind":@"spring-call",@"api":NSStringFromSelector(b),@"time":num(CACurrentMediaTime()),@"damping":num(d),@"response":num(r),@"tracking":@(tr),@"dampingSmoothing":num(ds),@"responseSmoothing":num(rs),@"targetSmoothing":num(ts),@"projectionDeceleration":num(pd),@"retargetImpulse":num(ri)});
  ((void(*)(id,SEL,double,double,BOOL,double,double,double,double,double,id,id))old)(self,b,d,r,tr,ds,rs,ts,pd,ri,anim,comp);
 });method_setImplementation(m,imp);}
 SEL c=NSSelectorFromString(@"_animateUsingSpringWithDampingRatio:response:tracking:initialDampingRatio:initialResponse:dampingRatioSmoothing:responseSmoothing:targetSmoothing:projectionDeceleration:animations:completion:");
 m=class_getInstanceMethod(meta,c);
 if(m){IMP old=method_getImplementation(m);IMP imp=imp_implementationWithBlock(^(id self,double d,double r,BOOL tr,id idr,id ir,double ds,double rs,double ts,double pd,id anim,id comp){
  emit(@{@"kind":@"spring-call",@"api":NSStringFromSelector(c),@"time":num(CACurrentMediaTime()),@"damping":num(d),@"response":num(r),@"tracking":@(tr),@"initialDamping":encode(idr),@"initialResponse":encode(ir),@"dampingSmoothing":num(ds),@"responseSmoothing":num(rs),@"targetSmoothing":num(ts),@"projectionDeceleration":num(pd)});
  ((void(*)(id,SEL,double,double,BOOL,id,id,double,double,double,double,id,id))old)(self,c,d,r,tr,idr,ir,ds,rs,ts,pd,anim,comp);
 });method_setImplementation(m,imp);}
 SEL e=NSSelectorFromString(@"__animateUsingSpringWithDampingRatio:response:interactive:initialDampingRatio:initialResponse:dampingRatioSmoothing:responseSmoothing:targetSmoothing:projectionDeceleration:retargetImpulse:animations:completion:");
 m=class_getInstanceMethod(meta,e);
 if(m){IMP old=method_getImplementation(m);IMP imp=imp_implementationWithBlock(^(id self,double d,double r,BOOL tr,id idr,id ir,double ds,double rs,double ts,double pd,double ri,id anim,id comp){
  emit(@{@"kind":@"spring-call",@"api":NSStringFromSelector(e),@"time":num(CACurrentMediaTime()),@"damping":num(d),@"response":num(r),@"tracking":@(tr),@"initialDamping":encode(idr),@"initialResponse":encode(ir),@"dampingSmoothing":num(ds),@"responseSmoothing":num(rs),@"targetSmoothing":num(ts),@"projectionDeceleration":num(pd),@"retargetImpulse":num(ri)});
  ((void(*)(id,SEL,double,double,BOOL,id,id,double,double,double,double,double,id,id))old)(self,e,d,r,tr,idr,ir,ds,rs,ts,pd,ri,anim,comp);
 });method_setImplementation(m,imp);}
 SEL f=NSSelectorFromString(@"_animateUsingSpringBehavior:tracking:animations:completion:");
 m=class_getInstanceMethod(meta,f);
 if(m){IMP old=method_getImplementation(m);IMP imp=imp_implementationWithBlock(^(id self,id behavior,BOOL tracking,id anim,id comp){
  emit(@{@"kind":@"spring-behavior",@"time":num(CACurrentMediaTime()),@"class":cls(behavior),@"values":scalarIvars(behavior),@"tracking":@(tracking)});
  ((void(*)(id,SEL,id,BOOL,id,id))old)(self,f,behavior,tracking,anim,comp);
 });method_setImplementation(m,imp);}
}
static NSUInteger samples;
static NSArray *compactOptics(CALayer *l){
 if(!l)return @[];NSMutableArray *rows=[NSMutableArray array];
 for(NSDictionary *item in graph(l)){
  NSDictionary *opt=item[@"optical"];if(!opt.count)continue;
  [rows addObject:@{@"path":item[@"path"],@"class":item[@"class"],@"id":item[@"id"],@"model":item[@"model"],@"optical":opt}];
 }return rows;
}
static void snapshotPresentation(UIView *lens,NSString *stage){
 @try{
  id p=getter(lens,@"liftProgress");SEL pv=NSSelectorFromString(@"presentationValue");SEL vel=NSSelectorFromString(@"velocity");SEL value=NSSelectorFromString(@"value");
  double x=((double(*)(id,SEL))objc_msgSend)(p,pv),v=((double(*)(id,SEL))objc_msgSend)(p,vel),m=((double(*)(id,SEL))objc_msgSend)(p,value);
  CALayer *presentation=lens.layer.presentationLayer;
  NSArray *model=compactOptics(lens.layer),*presented=compactOptics(presentation);
  double x2=((double(*)(id,SEL))objc_msgSend)(p,pv);
  emit(@{@"kind":@"optical-sample",@"sample":@(++samples),@"stage":stage,@"time":num(CACurrentMediaTime()),@"target":num(m),@"progressBefore":num(x),@"progressAfter":num(x2),@"velocity":num(v),@"selected":@(control.selectedSegmentIndex),@"model":model,@"presentation":presented,@"presentationBounds":presentation?rect(presentation.bounds):@[]});
 }@catch(NSException *e){emit(@{@"kind":@"optical-error",@"error":e.reason?:e.name});}
}
static NSString *sha256(NSData *d){
 unsigned char out[CC_SHA256_DIGEST_LENGTH];CC_SHA256(d.bytes,(CC_LONG)d.length,out);NSMutableString *s=[NSMutableString string];for(int i=0;i<CC_SHA256_DIGEST_LENGTH;i++)[s appendFormat:@"%02x",out[i]];return s;
}
static id<MTLDevice> device;static id<MTLCommandQueue> queue;
static void capture(NSString *stage,int n){
 @try{
  CALayer *root=window.layer;
  while(root.superlayer)root=root.superlayer;
  CGRect bounds=root.bounds;
  NSUInteger w=(NSUInteger)ceil(bounds.size.width),h=(NSUInteger)ceil(bounds.size.height);
  if(w==0||h==0||w>1600||h>1200){emit(@{@"kind":@"render-reject",@"stage":stage,@"bounds":rect(bounds)});return;}
  NSString *dir=[[output stringByDeletingLastPathComponent] stringByAppendingPathComponent:stage];
  [NSFileManager.defaultManager createDirectoryAtPath:dir withIntermediateDirectories:YES attributes:nil error:nil];
  MTLTextureDescriptor *td=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatRGBA16Float width:w height:h mipmapped:NO];
  td.storageMode=MTLStorageModeShared;td.usage=MTLTextureUsageRenderTarget|MTLTextureUsageShaderRead;
  id<MTLTexture> target=[device newTextureWithDescriptor:td];target.label=@"owned-lens-target";
  if(!target){emit(@{@"kind":@"render-reject",@"stage":stage,@"error":@"no target"});return;}
  NSMutableData *sentinel=[NSMutableData dataWithLength:w*h*8];uint16_t *ptr=sentinel.mutableBytes;for(NSUInteger i=0;i<w*h*4;i++)ptr[i]=0x3555;
  [target replaceRegion:MTLRegionMake2D(0,0,w,h) mipmapLevel:0 withBytes:sentinel.bytes bytesPerRow:w*8];
  BOOL trace=[NSProcessInfo.processInfo.arguments containsObject:@"trace"];
  if(trace)LPTraceStart(target,YES);
  CGColorSpaceRef color=CGColorSpaceCreateWithName(kCGColorSpaceExtendedLinearSRGB);
  CARenderer *renderer=[CARenderer rendererWithMTLTexture:target options:@{kCARendererColorSpace:(__bridge id)color,kCARendererMetalCommandQueue:queue}];CGColorSpaceRelease(color);
  renderer.layer=root;renderer.bounds=bounds;
  for(int i=0;i<n;i++){
   [CATransaction flush];if(trace)LPTraceFrame(i);
   [renderer beginFrameAtTime:CACurrentMediaTime() timeStamp:NULL];[renderer addUpdateRect:bounds];[renderer render];[renderer endFrame];
   id<MTLCommandBuffer> cb=[queue commandBuffer];[cb commit];[cb waitUntilCompleted];
   if(cb.status!=MTLCommandBufferStatusCompleted){emit(@{@"kind":@"render-reject",@"stage":stage,@"status":@(cb.status)});break;}
   NSMutableData *raw=[NSMutableData dataWithLength:w*h*8];[target getBytes:raw.mutableBytes bytesPerRow:w*8 fromRegion:MTLRegionMake2D(0,0,w,h) mipmapLevel:0];
   [raw writeToFile:[dir stringByAppendingPathComponent:[NSString stringWithFormat:@"frame-%d.rgba16f",i]] atomically:YES];
   emit(@{@"kind":@"render-frame",@"stage":stage,@"index":@(i),@"active":@(scene.activationState),@"key":@(window.isKeyWindow),@"bounds":rect(bounds),@"root":cls(root),@"hash":sha256(raw),@"unchanged":@([raw isEqualToData:sentinel]),@"graph":graph(root)});
  }
  renderer.layer=nil;if(trace)LPTraceFinish(dir);
 }@catch(NSException *e){emit(@{@"kind":@"render-error",@"stage":stage,@"error":e.reason?:e.name});}
}

static void take(NSString *stage){
 @try{
  UIView *lens=findLens(control);NSMutableArray *views=[NSMutableArray array];viewGraph(control,@"0",views);
  emit(@{@"kind":@"track-sample",@"stage":stage,@"idiom":@(control.traitCollection.userInterfaceIdiom),@"appearance":@(control.traitCollection.userInterfaceStyle),@"sceneActive":@(scene.activationState),@"keyWindow":@(window.isKeyWindow),@"screenScale":num(control.traitCollection.displayScale),@"bounds":rect(control.bounds),@"selected":@(control.selectedSegmentIndex),@"views":views,@"extra":extra(lens),@"graph":graph(window.layer)});
 }@catch(NSException *e){emit(@{@"kind":@"track-error",@"stage":stage,@"error":e.reason?:e.name});}
}
static void runProbe(void){
 Class mac=NSClassFromString(@"UISegmentedControlMacGlassStyleProvider"),ios=NSClassFromString(@"UISegmentedControlGlassStyleProvider");
 NSMutableArray *rows=[NSMutableArray array];
 for(NSDictionary *m in methods(ios)){
  NSString *name=m[@"name"];SEL sel=NSSelectorFromString(name);Method a=class_getInstanceMethod(ios,sel),b=class_getInstanceMethod(mac,sel);
  [rows addObject:@{@"selector":name,@"sameImplementation":@(a&&b&&method_getImplementation(a)==method_getImplementation(b))}];
 }
 emit(@{@"kind":@"provider-comparison",@"macSuperclass":NSStringFromClass(class_getSuperclass(mac)),@"selectors":rows,@"args":NSProcessInfo.processInfo.arguments});
 device=MTLCreateSystemDefaultDevice();queue=[device newCommandQueue];if([NSProcessInfo.processInfo.arguments containsObject:@"trace"])LPTraceInstall(device,queue);
 take(@"rest");capture(@"rest",1);
 after(.10,^{dispatchTouch(@"down",UITouchPhaseBegan,30,24);});
 after(.45,^{take(@"held");capture(@"held",1);});
 after(.80,^{dispatchTouch(@"move",UITouchPhaseMoved,control.bounds.size.width-35,24);});
 after(1.10,^{take(@"dragged");});
 after(1.20,^{dispatchTouch(@"up",UITouchPhaseEnded,control.bounds.size.width-35,24);});
 after(2.00,^{take(@"settled");emit(@{@"kind":@"done"});exit(0);});
}
@interface ProbeScene:NSObject<UIWindowSceneDelegate>
@property(nonatomic,strong) UIWindow *window;
@end
@implementation ProbeScene
- (void)scene:(UIScene *)s willConnectToSession:(UISceneSession *)session options:(UISceneConnectionOptions *)opts {
 providerProbe();scene=(UIWindowScene *)s;window=[[UIWindow alloc] initWithWindowScene:scene];self.window=window;
 UIViewController *vc=[UIViewController new];window.rootViewController=vc;vc.view.backgroundColor=[NSProcessInfo.processInfo.arguments containsObject:@"white"]?UIColor.whiteColor:[NSProcessInfo.processInfo.arguments containsObject:@"black"]?UIColor.blackColor:[NSProcessInfo.processInfo.arguments containsObject:@"red"]?[UIColor colorWithRed:.7 green:.15 blue:.2 alpha:1]:UIColor.systemGrayColor;if([NSProcessInfo.processInfo.arguments containsObject:@"pattern"]){
 for(int i=0;i<32;i++){UIView *v=[[UIView alloc] initWithFrame:CGRectMake(i*17,0,17,200)];v.backgroundColor=[UIColor colorWithRed:((i*7)%19)/18.0 green:((i*11)%23)/22.0 blue:((i*3)%13)/12.0 alpha:1];[vc.view addSubview:v];}
 }
 vc.overrideUserInterfaceStyle=[NSProcessInfo.processInfo.arguments containsObject:@"light"]?UIUserInterfaceStyleLight:UIUserInterfaceStyleDark;
 Class variant=[NSProcessInfo.processInfo.arguments containsObject:@"tab"]?NSClassFromString(@"_UITabStyleSegmentedControl"):UISegmentedControl.class;BOOL two=[NSProcessInfo.processInfo.arguments containsObject:@"two"];control=[[variant alloc] initWithItems:two?@[@"For You",@"Library"]:@[@"For You",@"Library",@"Third"]];control.selectedSegmentIndex=0;control.translatesAutoresizingMaskIntoConstraints=NO;if(two){[control setWidth:106 forSegmentAtIndex:0];[control setWidth:106 forSegmentAtIndex:1];}else{[control setWidth:76 forSegmentAtIndex:0];[control setWidth:132 forSegmentAtIndex:1];[control setWidth:92 forSegmentAtIndex:2];}control.semanticContentAttribute=[NSProcessInfo.processInfo.arguments containsObject:@"rtl"]?UISemanticContentAttributeForceRightToLeft:UISemanticContentAttributeForceLeftToRight;UIView *host=vc.view;
 if([NSProcessInfo.processInfo.arguments containsObject:@"glass-host"]){
  UIGlassEffect *effect=[UIGlassEffect effectWithStyle:UIGlassEffectStyleRegular];effect.interactive=YES;
  UIVisualEffectView *glass=[[UIVisualEffectView alloc] initWithEffect:effect];glass.translatesAutoresizingMaskIntoConstraints=NO;
  [vc.view addSubview:glass];[NSLayoutConstraint activateConstraints:@[[glass.centerXAnchor constraintEqualToAnchor:vc.view.centerXAnchor],[glass.centerYAnchor constraintEqualToAnchor:vc.view.centerYAnchor],[glass.widthAnchor constraintEqualToConstant:330],[glass.heightAnchor constraintEqualToConstant:64]]];host=glass.contentView;
 }
 [host addSubview:control];
 if([NSProcessInfo.processInfo.arguments containsObject:@"force-glass"])setInt(control,@"_setUseGlass:",YES);
 [NSLayoutConstraint activateConstraints:@[[control.centerXAnchor constraintEqualToAnchor:host.centerXAnchor],[control.centerYAnchor constraintEqualToAnchor:host.centerYAnchor],[control.widthAnchor constraintEqualToConstant:two?212:300]]];
 [control addAction:[UIAction actionWithHandler:^(__kindof UIAction *a){actions++;emit(@{@"kind":@"action",@"selection":@(control.selectedSegmentIndex),@"time":num(CACurrentMediaTime())});}] forControlEvents:UIControlEventValueChanged];[window makeKeyAndVisible];
 if([NSProcessInfo.processInfo.arguments containsObject:@"activate"]){
  Class c=NSClassFromString(@"NSApplication");id app=((id(*)(id,SEL))objc_msgSend)(c,NSSelectorFromString(@"sharedApplication"));
  SEL sel=NSSelectorFromString(@"activateIgnoringOtherApps:");if([app respondsToSelector:sel])((void(*)(id,SEL,BOOL))objc_msgSend)(app,sel,YES);
 }
 scene.sizeRestrictions.minimumSize=CGSizeMake(520,200);scene.sizeRestrictions.maximumSize=CGSizeMake(520,200);
 [scene requestGeometryUpdateWithPreferences:[[UIWindowSceneGeometryPreferencesMac alloc] initWithSystemFrame:CGRectMake(100,100,520,200)] errorHandler:^(NSError *e){emit(@{@"kind":@"resize-error",@"error":e.localizedDescription});}];
 after(1.4,^{runProbe();});
}
@end
@interface ProbeApp:UIResponder<UIApplicationDelegate>@end
@implementation ProbeApp
- (UISceneConfiguration*)application:(UIApplication *)a configurationForConnectingSceneSession:(UISceneSession *)session options:(UISceneConnectionOptions *)opts{
 UISceneConfiguration *c=[[UISceneConfiguration alloc] initWithName:@"Probe" sessionRole:session.role];c.delegateClass=ProbeScene.class;return c;
}
@end
int main(int argc,char **argv){@autoreleasepool{output=@(argv[argc-1]);return UIApplicationMain(argc,argv,nil,NSStringFromClass(ProbeApp.class));}}
