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
static id encode(id x){
 if(!x)return NSNull.null;
 if([x isKindOfClass:NSNumber.class])return num([x doubleValue]);
 if([x isKindOfClass:NSString.class])return x;
 if([x isKindOfClass:NSValue.class]){const char *t=[x objCType];if(!strcmp(t,@encode(CGRect)))return rect([x CGRectValue]);if(!strcmp(t,@encode(CGPoint)))return point([x CGPointValue]);if(!strcmp(t,@encode(CGSize))){CGSize s=[x CGSizeValue];return @[num(s.width),num(s.height)];}return [NSString stringWithUTF8String:t];}
 if([x isKindOfClass:NSArray.class]){NSMutableArray *a=[NSMutableArray array];for(id v in x)[a addObject:encode(v)];return a;}
 return cls(x);
}
static NSDictionary *state(CALayer *l){
 CATransform3D t=l.transform;
 return @{@"bounds":rect(l.bounds),@"position":point(l.position),@"anchor":point(l.anchorPoint),@"opacity":num(l.opacity),@"radius":num(l.cornerRadius),@"hidden":@(l.hidden),@"transform":@[num(t.m11),num(t.m12),num(t.m13),num(t.m14),num(t.m21),num(t.m22),num(t.m23),num(t.m24),num(t.m31),num(t.m32),num(t.m33),num(t.m34),num(t.m41),num(t.m42),num(t.m43),num(t.m44)]};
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
 [a addObject:@{@"class":cls(v),@"path":p,@"frame":rect(v.frame),@"layer":ident(v.layer),@"id":ident(v)}];int i=0;for(UIView *c in v.subviews)viewGraph(c,[p stringByAppendingFormat:@"/%d",i++],a);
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
   id v=getter(lens,name);if(v){NSMutableDictionary *info=[@{@"id":ident(v),@"class":cls(v),@"ivars":scalarIvars(v)} mutableCopy];if([name isEqual:@"spec"]){for(NSString *key in @[@"liftSpring",@"unLiftSpring"]){id v0=getter(v,key);if(v0)info[key]=scalarIvars(v0);}}if([name isEqual:@"liftProgress"]&&[v respondsToSelector:NSSelectorFromString(@"value")])info[@"value"]=num(((double(*)(id,SEL))objc_msgSend)(v,NSSelectorFromString(@"value")));if([v isKindOfClass:UIView.class]){UIView *view=v;info[@"frame"]=rect(view.frame);info[@"alpha"]=num(view.alpha);info[@"layer"]=ident(view.layer);}r[name]=info;}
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
  SEL near=NSSelectorFromString(@"_closestSegmentIndexAtPoint:");SEL inside=NSSelectorFromString(@"pointMostlyInside:withEvent:");
  NSInteger nearest=((NSInteger(*)(id,SEL,CGPoint))objc_msgSend)(control,near,check);
  BOOL mostly=((BOOL(*)(id,SEL,CGPoint,id))objc_msgSend)(control,inside,check,event);
  emit(@{@"kind":@"hit-policy",@"stage":stage,@"point":point(check),@"closest":@(nearest),@"mostlyInside":@(mostly)});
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
  NSMutableDictionary *row=[@{@"kind":@"sample",@"tick":@(++tick),@"stage":stage,@"time":num(CACurrentMediaTime()),@"x":num(x),@"selected":@(control.selectedSegmentIndex),@"active":@(scene.activationState),@"views":views,@"lens":lens?ident(lens):@"",@"lensLayer":lens?ident(lens.layer):@"",@"graph":graph(control.layer),@"extra":extra(lens),@"actions":@(actions)} mutableCopy];
  if([@[@"baseline",@"drag-down",@"drag-event",@"drag-up",@"tap-up"] containsObject:stage]){row[@"windowGraph"]=graph(window.layer);}
  emit(row);
 }@catch(NSException *e){emit(@{@"kind":@"sample-error",@"stage":stage,@"name":e.name,@"error":e.reason?:@""});}
}
static void after(double t,dispatch_block_t b){dispatch_after(dispatch_time(DISPATCH_TIME_NOW,(int64_t)(t*NSEC_PER_SEC)),dispatch_get_main_queue(),b);}
static void recordCode(Class c,NSString *selName,size_t count){
 SEL sel=NSSelectorFromString(selName);Method m=class_getInstanceMethod(c,sel);if(!m)return;
 uintptr_t a=(uintptr_t)method_getImplementation(m);Dl_info d={0};if(!dladdr((void*)a,&d))return;
 const uint32_t *w=(const uint32_t*)a;NSMutableArray *branches=[NSMutableArray array];
 for(size_t i=0;i<count/4;i++){uint32_t v=w[i];if((v&0x7c000000)==0x14000000){int64_t imm=(int64_t)((int32_t)(v<<6)>>6)*4;uintptr_t dst=a+4*i+imm;Dl_info t={0};dladdr((void*)dst,&t);
  [branches addObject:@{@"offset":@(i*4),@"instruction":[NSString stringWithFormat:@"%08x",v],@"targetOffset":@(dst-(uintptr_t)d.dli_fbase),@"targetImage":t.dli_fname?@(t.dli_fname):@"",@"targetSymbol":t.dli_sname?@(t.dli_sname):@""}];
 }}
 NSMutableArray *literals=[NSMutableArray array];
 for(size_t i=0;i+1<count/4;i++){
  uint32_t op=w[i],ld=w[i+1];if((op&0x9f000000)!=0x90000000||(ld&0xffc00000)!=0xfd400000||((ld>>5)&31)!=(op&31))continue;
  uint32_t imm=((op>>29)&3)|(((op>>5)&0x7ffff)<<2);int64_t delta=((int64_t)((int32_t)(imm<<11)>>11))<<12;
  uintptr_t page=(a+i*4)&~(uintptr_t)0xfff;uintptr_t dest=page+delta+((ld>>10)&0xfff)*8;
  double value;memcpy(&value,(void*)dest,8);uint64_t bits;memcpy(&bits,&value,8);
  [literals addObject:@{@"offset":@(i*4),@"targetOffset":@(dest-(uintptr_t)d.dli_fbase),@"value":num(value),@"bits":[NSString stringWithFormat:@"%016llx",bits]}];
 }
 emit(@{@"literals":literals,@"kind":@"code",@"class":NSStringFromClass(c),@"selector":selName,@"image":d.dli_fname?@(d.dli_fname):@"",@"imageOffset":@(a-(uintptr_t)d.dli_fbase),@"words":[[NSData dataWithBytes:(void*)a length:count] base64EncodedStringWithOptions:0],@"branches":branches});
}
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
static NSDictionary *lensModel(void){
 UIView *lens=findLens(control);if(!lens)return @{};
 id p=getter(lens,@"liftProgress");double value=p?((double(*)(id,SEL))objc_msgSend)(p,NSSelectorFromString(@"value")):0;
 return @{@"center":point(lens.center),@"bounds":rect(lens.bounds),@"liftProgress":num(value),@"lifted":scalarIvars(lens)[@"_lifted"]?:@0,@"selected":@(control.selectedSegmentIndex)};
}
static NSUInteger blockSeq;
static void installRouteHook(void){
 Class c=object_getClass(UIView.class);SEL sel=NSSelectorFromString(@"_animateUsingSpringBehavior:tracking:animations:completion:");Method m=class_getInstanceMethod(c,sel);if(!m)return;
 IMP old=method_getImplementation(m);
 IMP imp=imp_implementationWithBlock(^(id self,id behavior,BOOL tracking,void (^animation)(void),id completion){
  NSUInteger seq=++blockSeq;NSDictionary *before=lensModel(),*params=scalarIvars(behavior);NSString *name=cls(behavior);
  if(!animation){((void(*)(id,SEL,id,BOOL,id,id))old)(self,sel,behavior,tracking,animation,completion);return;}
  void (^wrapped)(void)=^{
   NSDictionary *pre=lensModel();animation();NSDictionary *post=lensModel();
   emit(@{@"kind":@"animation-block",@"seq":@(seq),@"class":name,@"parameters":params,@"tracking":@(tracking),@"time":num(CACurrentMediaTime()),@"before":pre,@"after":post});
  };
  ((void(*)(id,SEL,id,BOOL,id,id))old)(self,sel,behavior,tracking,wrapped,completion);
  emit(@{@"kind":@"animation-return",@"seq":@(seq),@"before":before,@"after":lensModel()});
 });method_setImplementation(m,imp);
}
static void installHooks(void){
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
static void modelState(NSString *stage,double x,double y){
 UIView *lens=findLens(control);id timer=getter(lens,@"unliftDelayTimer");
 emit(@{@"kind":@"lifecycle",@"stage":stage,@"time":num(CACurrentMediaTime()),@"x":num(x),@"y":num(y),@"selected":@(control.selectedSegmentIndex),@"actions":@(actions),@"center":point(lens.center),@"bounds":rect(lens.bounds),@"lift":scalarIvars(lens),@"control":scalarIvars(control),@"timer":timer?num([((NSTimer*)timer).fireDate timeIntervalSinceNow]):NSNull.null});
}
static void doTouch(NSString *label,UITouchPhase phase,double x,double y){
 dispatchTouch(label,phase,x,y);modelState(label,x,y);
}
static void runProbe(void){
 @try{
  UIView *lens=findLens(control);NSMutableArray *views=[NSMutableArray array];viewGraph(control,@"0",views);
  emit(@{@"kind":@"header",@"active":@(scene.activationState),@"idiom":@(control.traitCollection.userInterfaceIdiom),@"bounds":rect(control.bounds),@"views":views,@"device":MTLCreateSystemDefaultDevice().name,@"controlClass":cls(control),@"direction":@(control.effectiveUserInterfaceLayoutDirection),@"enabledSegments":@[@([control isEnabledForSegmentAtIndex:0]),@([control isEnabledForSegmentAtIndex:1]),@([control isEnabledForSegmentAtIndex:2])],@"controlMethods":methods(UISegmentedControl.class),@"controlIvars":ivars(UISegmentedControl.class),@"controlChain":chain(control),@"lensMethods":lens?methods(lens.class):@[],@"lensIvars":lens?ivars(lens.class):@[],@"touchMethods":methods(UITouch.class),@"touchIvars":ivars(UITouch.class)});
  for(NSString *name in @[@"spec",@"liftProgress",@"flexInteraction",@"glass",@"liftPortal",@"restingShadowProperties"]){
   @try{id obj=getter(lens,name);if(obj)emit(@{@"kind":@"object",@"name":name,@"class":cls(obj),@"methods":methods([obj class]),@"ivars":ivars([obj class]),@"values":scalarIvars(obj),@"chain":chain(obj)});}@catch(NSException *e){emit(@{@"kind":@"object-error",@"name":name,@"error":e.reason?:e.name});}
  }
  for(NSString *name in @[@"UIEvent",@"UITouchesEvent",@"_UITouchesEvent"]){Class c=NSClassFromString(name);if(c)emit(@{@"kind":@"event-class",@"class":name,@"methods":methods(c),@"ivars":ivars(c)});}
  emit(@{@"kind":@"runtime",@"UIViewMeta":methods(object_getClass(UIView.class)),@"CALayerMethods":methods(CALayer.class),@"UIViewPropertyAnimator":methods(UIViewPropertyAnimator.class),@"UISpringTimingParameters":methods(UISpringTimingParameters.class)});
  int nc=objc_getClassList(NULL,0);Class *classes=(Class*)calloc(nc,sizeof(Class));nc=objc_getClassList(classes,nc);NSMutableArray *matching=[NSMutableArray array];for(int i=0;i<nc;i++){NSString *n=NSStringFromClass(classes[i]);if([n containsString:@"C2Animation"]||[n containsString:@"AnimatableFloat"]||[n containsString:@"SpringAnimation"]||[n containsString:@"SpringParameters"]||[n containsString:@"LiquidLens"]||[n containsString:@"SegmentedControl"]){[matching addObject:n];}}free(classes);emit(@{@"kind":@"class-list",@"classes":matching});
  for(NSString *name in @[@"UISegmentedControlDefaultStyleProvider",@"UISegmentedControlGlassStyleProvider",@"UISegmentedControlMacGlassStyleProvider",@"UISegmentedControlTabStyleProvider",@"_UISegmentedControlAppearanceStorage",@"UIResponseFactorViewSpringAnimationBehavior",@"UIViewSpringAnimationBehavior",@"UIViewSpringAnimationBehaviorSettings",@"UIViewSpringAnimationState"]){
   Class c=NSClassFromString(name);if(c)emit(@{@"kind":@"inspect-class",@"class":name,@"methods":methods(c),@"classMethods":methods(object_getClass(c)),@"ivars":ivars(c)});
  }
  installRouteHook();
  after(.6,^{
   modelState(@"baseline",0,0);
   after(.1,^{doTouch(@"same-down",UITouchPhaseBegan,38,24);});
   after(.18,^{doTouch(@"same-cancel",UITouchPhaseCancelled,38,24);});
   after(.25,^{modelState(@"same-cancel-70ms",38,24);});after(.45,^{modelState(@"same-cancel-settled",38,24);});
   after(.8,^{doTouch(@"other-down",UITouchPhaseBegan,142,24);});
   after(.95,^{doTouch(@"other-outside-move",UITouchPhaseMoved,254,140);});
   after(1.05,^{doTouch(@"other-outside-up",UITouchPhaseEnded,254,140);});
   after(1.4,^{modelState(@"other-outside-settled",254,140);});
   after(1.7,^{doTouch(@"drag-down",UITouchPhaseBegan,38,24);});
   after(1.98,^{doTouch(@"drag-move",UITouchPhaseMoved,155,24);});
   after(2.06,^{doTouch(@"drag-reverse",UITouchPhaseMoved,80,24);});
   after(2.16,^{doTouch(@"drag-up",UITouchPhaseEnded,80,24);});
   after(2.7,^{control.selectedSegmentIndex=2;modelState(@"programmatic-set",0,0);});
   after(3.15,^{modelState(@"programmatic-settled",0,0);});
   after(3.3,^{emit(@{@"kind":@"done",@"actions":@(actions)});exit(0);});
  });
 }@catch(NSException *e){emit(@{@"kind":@"error",@"name":e.name,@"error":e.reason?:@""});exit(1);}
}
@interface ProbeScene:NSObject<UIWindowSceneDelegate>
@property(nonatomic,strong) UIWindow *window;
@end
@implementation ProbeScene
- (void)scene:(UIScene *)s willConnectToSession:(UISceneSession *)session options:(UISceneConnectionOptions *)opts {
 providerProbe();scene=(UIWindowScene *)s;window=[[UIWindow alloc] initWithWindowScene:scene];self.window=window;
 UIViewController *vc=[UIViewController new];window.rootViewController=vc;vc.view.backgroundColor=UIColor.systemGrayColor;
 Class variant=[NSProcessInfo.processInfo.arguments containsObject:@"tab"]?NSClassFromString(@"_UITabStyleSegmentedControl"):UISegmentedControl.class;control=[[variant alloc] initWithItems:@[@"For You",@"Library",@"Third"]];control.selectedSegmentIndex=0;control.translatesAutoresizingMaskIntoConstraints=NO;
 if([NSProcessInfo.processInfo.arguments containsObject:@"unequal"]){[control setWidth:76 forSegmentAtIndex:0];[control setWidth:132 forSegmentAtIndex:1];[control setWidth:92 forSegmentAtIndex:2];}
 if([NSProcessInfo.processInfo.arguments containsObject:@"rtl"])control.semanticContentAttribute=UISemanticContentAttributeForceRightToLeft;
 if([NSProcessInfo.processInfo.arguments containsObject:@"disabled-middle"])[control setEnabled:NO forSegmentAtIndex:1];UIView *host=vc.view;
 if([NSProcessInfo.processInfo.arguments containsObject:@"glass-host"]){
  UIGlassEffect *effect=[UIGlassEffect effectWithStyle:UIGlassEffectStyleRegular];effect.interactive=YES;
  UIVisualEffectView *glass=[[UIVisualEffectView alloc] initWithEffect:effect];glass.translatesAutoresizingMaskIntoConstraints=NO;
  [vc.view addSubview:glass];[NSLayoutConstraint activateConstraints:@[[glass.centerXAnchor constraintEqualToAnchor:vc.view.centerXAnchor],[glass.centerYAnchor constraintEqualToAnchor:vc.view.centerYAnchor],[glass.widthAnchor constraintEqualToConstant:330],[glass.heightAnchor constraintEqualToConstant:64]]];host=glass.contentView;
 }
 [host addSubview:control];
 if([NSProcessInfo.processInfo.arguments containsObject:@"force-glass"])setInt(control,@"_setUseGlass:",YES);
 [NSLayoutConstraint activateConstraints:@[[control.centerXAnchor constraintEqualToAnchor:host.centerXAnchor],[control.centerYAnchor constraintEqualToAnchor:host.centerYAnchor],[control.widthAnchor constraintEqualToConstant:300]]];
 [control addAction:[UIAction actionWithHandler:^(__kindof UIAction *a){actions++;emit(@{@"kind":@"action",@"selection":@(control.selectedSegmentIndex),@"time":num(CACurrentMediaTime())});}] forControlEvents:UIControlEventValueChanged];[window makeKeyAndVisible];after(.9,^{runProbe();});
}
@end
@interface ProbeApp:UIResponder<UIApplicationDelegate>@end
@implementation ProbeApp
- (UISceneConfiguration*)application:(UIApplication *)a configurationForConnectingSceneSession:(UISceneSession *)session options:(UISceneConnectionOptions *)opts{
 UISceneConfiguration *c=[[UISceneConfiguration alloc] initWithName:@"Probe" sessionRole:session.role];c.delegateClass=ProbeScene.class;return c;
}
@end
int main(int argc,char **argv){@autoreleasepool{output=@(argv[argc-1]);return UIApplicationMain(argc,argv,nil,NSStringFromClass(ProbeApp.class));}}
