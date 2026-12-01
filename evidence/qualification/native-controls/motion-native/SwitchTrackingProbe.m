#import <AppKit/AppKit.h>
#import <objc/runtime.h>
#import <objc/message.h>
#import <ptrauth.h>
#import <dlfcn.h>
int main(){
 @autoreleasepool{
 [NSApplication sharedApplication];
 SEL initSel=sel_registerName("_initializeTrackingStateForInitialPoint:"), stateSel=sel_registerName("_stateForDragAtPoint:"),trackSel=sel_registerName("_trackRect"),rtlSel=sel_registerName("_isRTL");
 IMP imp=class_getMethodImplementation(NSSwitch.class,stateSel);
 uintptr_t addr=(uintptr_t)ptrauth_strip(imp,ptrauth_key_function_pointer);
 // Exact displacement from verified 25F80 ARM64 disassembly: 0x185ba1418 - 0x1851428cc.
 double constant=*(double*)(addr+(0x185ba1418ULL-0x1851428ccULL));
 printf("constant %.17g\n",constant);
 printf("defaultDuration %.17g\n",*(double*)(addr+(0x185ba1c30ULL-0x1851428ccULL)));
 for(int rtl=0;rtl<2;rtl++)for(int initial=0;initial<2;initial++)for(int start=3;start<=51;start+=6){
 NSSwitch *s=[[NSSwitch alloc]initWithFrame:NSMakeRect(0,0,54,24)];
 s.userInterfaceLayoutDirection=rtl?NSUserInterfaceLayoutDirectionRightToLeft:NSUserInterfaceLayoutDirectionLeftToRight;
 s.state=initial?NSControlStateValueOn:NSControlStateValueOff;
 NSRect r=((NSRect(*)(id,SEL))objc_msgSend)(s,trackSel);
 BOOL actualRTL=((BOOL(*)(id,SEL))objc_msgSend)(s,rtlSel);
 ((void(*)(id,SEL,NSPoint))objc_msgSend)(s,initSel,NSMakePoint(start,12));
 printf("row %d %d %d %.17g %.17g",actualRTL,initial,start,r.origin.x,r.size.width);
 for(int x=-6;x<=60;x+=3)printf(" %ld",(long)((NSInteger(*)(id,SEL,NSPoint))objc_msgSend)(s,stateSel,NSMakePoint(x,12)));
 printf("\n");
 }
 }
}
