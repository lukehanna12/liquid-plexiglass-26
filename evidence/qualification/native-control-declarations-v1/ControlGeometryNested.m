#import <AppKit/AppKit.h>
#import <Foundation/Foundation.h>
static void out(NSDictionary *d){NSData *b=[NSJSONSerialization dataWithJSONObject:d options:NSJSONWritingSortedKeys error:nil]; if(!b) abort(); printf("%s\n",[[NSString alloc] initWithData:b encoding:NSUTF8StringEncoding].UTF8String);}
static NSArray *rect(NSRect r){return @[@(r.origin.x),@(r.origin.y),@(r.size.width),@(r.size.height)];}
static NSArray *size(NSSize r){return @[@(r.width),@(r.height)];}
@interface Target:NSObject
@property NSInteger actions;
-(void)action:(id)sender;
@end
@implementation Target
-(void)action:(id)sender{self.actions++;}
@end
static NSArray *elementsAt(NSView *v,NSWindow *w,id root,int depth){
 NSMutableArray *rows=[NSMutableArray array];
 NSArray *children=depth<4&&[root respondsToSelector:@selector(accessibilityChildren)]?[root accessibilityChildren]:nil;
 for(id e in children){
  if(![e respondsToSelector:@selector(accessibilityFrame)]||![e respondsToSelector:@selector(accessibilityRole)]) continue;
  NSRect r=[e accessibilityFrame];
  NSRect b=[v convertRect:[w convertRectFromScreen:r] fromView:nil];
  NSMutableDictionary *d=[@{@"role":[e accessibilityRole]?:@"",@"rect":rect(b)} mutableCopy];
  if([e respondsToSelector:@selector(accessibilityLabel)])d[@"label"]=[e accessibilityLabel]?:@"";
  if([e respondsToSelector:@selector(accessibilityValue)]){id z=[e accessibilityValue]; if([z isKindOfClass:NSNumber.class]||[z isKindOfClass:NSString.class])d[@"value"]=z;}
  if([e respondsToSelector:@selector(isAccessibilityEnabled)])d[@"enabled"]=@([e isAccessibilityEnabled]);
  if([e respondsToSelector:@selector(isAccessibilitySelected)])d[@"selected"]=@([e isAccessibilitySelected]);
  [rows addObject:d];
  [rows addObjectsFromArray:elementsAt(v,w,e,depth+1)];
 }
 return rows;
}
int main(int argc,const char**argv){@autoreleasepool{
 BOOL held=argc>1&&strstr(argv[1],"held");BOOL dark=argc>1&&strstr(argv[1],"dark");
 NSApplication *app=NSApplication.sharedApplication;[app setActivationPolicy:NSApplicationActivationPolicyAccessory];
 NSWindow *w=[[NSWindow alloc] initWithContentRect:NSMakeRect(30,40,600,400) styleMask:NSWindowStyleMaskTitled backing:NSBackingStoreBuffered defer:NO];
 w.releasedWhenClosed=NO;w.appearance=[NSAppearance appearanceNamed:dark?NSAppearanceNameDarkAqua:NSAppearanceNameAqua];
 NSView *host=[[NSView alloc]initWithFrame:NSMakeRect(0,0,600,400)];w.contentView=host;
 Target *t=[Target new];
 out(@{@"kind":@"header",@"os":NSProcessInfo.processInfo.operatingSystemVersionString,@"scale":@(w.backingScaleFactor),@"dark":@(dark),@"held":@(held)});
 NSArray *labels=held?@[@"Wider title",@"B",@"C",@"Short"]: @[@"A",@"Long title",@"C"];
 NSArray *widths=held?@[@41,@83,@67,@109]:@[@42,@91,@64];
 NSArray *sizes=held?@[@(NSControlSizeMini),@(NSControlSizeLarge)]:@[@(NSControlSizeSmall),@(NSControlSizeRegular)];
 for(NSNumber *cs in sizes)for(NSNumber *dir in @[@NO,@YES]){
  BOOL rtl=dir.boolValue;
  NSSegmentedControl *s=[NSSegmentedControl segmentedControlWithLabels:labels trackingMode:NSSegmentSwitchTrackingSelectOne target:t action:@selector(action:)];
  s.controlSize=cs.integerValue;s.userInterfaceLayoutDirection=rtl?NSUserInterfaceLayoutDirectionRightToLeft:NSUserInterfaceLayoutDirectionLeftToRight;
  for(NSInteger i=0;i<labels.count;i++){[s setWidth:[widths[i] doubleValue] forSegment:i];}
  s.selectedSegment=0;[s setEnabled:NO forSegment:1];NSSize f=s.fittingSize;
  s.frame=NSMakeRect(40,90,f.width,f.height);[host addSubview:s];[s layoutSubtreeIfNeeded];[w displayIfNeeded];
  for(NSNumber *index in @[@0,@1,@(labels.count-1)]){
   s.selectedSegment=index.integerValue;[s layoutSubtreeIfNeeded];
   out(@{@"kind":@"segment",@"size":cs,@"rtl":dir,@"selected":index,@"rect":rect(s.bounds),@"fit":size(s.fittingSize),@"widths":widths,@"labels":labels,@"elements":elementsAt(s,w,s,0),@"mounted":@(s.window==w)});
  }
  [s removeFromSuperview];
  for(NSString *title in @[labels.firstObject,labels[1]]){
   NSButton *b=[NSButton buttonWithTitle:title target:t action:@selector(action:)];b.bezelStyle=NSBezelStyleGlass;b.controlSize=cs.integerValue;b.userInterfaceLayoutDirection=rtl?NSUserInterfaceLayoutDirectionRightToLeft:NSUserInterfaceLayoutDirectionLeftToRight;
   b.frame=NSMakeRect(30,90,b.fittingSize.width,b.fittingSize.height);[host addSubview:b];
   b.keyEquivalent=@"\r";b.keyEquivalentModifierMask=0;
   for(NSNumber *en in @[@YES,@NO]){
    b.enabled=en.boolValue;
    NSInteger a=t.actions;
    NSEvent *e=[NSEvent keyEventWithType:NSEventTypeKeyDown location:NSZeroPoint modifierFlags:0 timestamp:NSProcessInfo.processInfo.systemUptime windowNumber:w.windowNumber context:nil characters:@"\r" charactersIgnoringModifiers:@"\r" isARepeat:NO keyCode:36];
    BOOL consumed=[b performKeyEquivalent:e];
    out(@{@"kind":@"button",@"size":cs,@"rtl":dir,@"enabled":en,@"title":title,@"fit":size(b.fittingSize),@"bezel":@(b.bezelStyle),@"consumed":@(consumed),@"actions":@(t.actions-a),@"mounted":@(b.window==w)});
   }[b removeFromSuperview];
  }
  NSSlider *sl=[NSSlider sliderWithValue:0.2 minValue:0 maxValue:1 target:t action:@selector(action:)];sl.controlSize=cs.integerValue;sl.userInterfaceLayoutDirection=rtl?NSUserInterfaceLayoutDirectionRightToLeft:NSUserInterfaceLayoutDirectionLeftToRight;
  NSSize sf=sl.fittingSize;sl.frame=NSMakeRect(40,90,held?212:240,sf.height);[host addSubview:sl];[sl layoutSubtreeIfNeeded];[w displayIfNeeded];
  for(NSNumber *value in @[@0,@0.2,@0.6,@1]){
   NSInteger a=t.actions;sl.doubleValue=value.doubleValue;[sl layoutSubtreeIfNeeded];NSSliderCell *c=(NSSliderCell*)sl.cell;
   out(@{@"kind":@"slider",@"size":cs,@"rtl":dir,@"input":value,@"value":@(sl.doubleValue),@"actions":@(t.actions-a),@"rect":rect(sl.bounds),@"knob":rect([c knobRectFlipped:sl.isFlipped]),@"bar":rect([c barRectFlipped:sl.isFlipped]),@"track":rect(c.trackRect),@"mounted":@(sl.window==w)});
  }[sl removeFromSuperview];
  NSSwitch *sw=[NSSwitch new];sw.target=t;sw.action=@selector(action:);sw.controlSize=cs.integerValue;sw.userInterfaceLayoutDirection=rtl?NSUserInterfaceLayoutDirectionRightToLeft:NSUserInterfaceLayoutDirectionLeftToRight;
  sw.frame=NSMakeRect(40,90,sw.fittingSize.width,sw.fittingSize.height);[host addSubview:sw];
  for(NSNumber *en in @[@YES,@NO])for(NSNumber *value in @[@0,@1,@0]){
   sw.enabled=en.boolValue;NSInteger a=t.actions;sw.state=value.integerValue;
   [sw layoutSubtreeIfNeeded];
   out(@{@"kind":@"switch",@"size":cs,@"rtl":dir,@"enabled":en,@"input":value,@"state":@(sw.state),@"actions":@(t.actions-a),@"fit":size(sw.fittingSize),@"mounted":@(sw.window==w)});
  }[sw removeFromSuperview];
 }
 [w close];out(@{@"kind":@"done"});
}}
