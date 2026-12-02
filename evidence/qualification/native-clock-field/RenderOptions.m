#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#import <CoreText/CoreText.h>
#import <objc/runtime.h>
#import <objc/message.h>
#import <dlfcn.h>
#import <execinfo.h>
#import <mach-o/dyld.h>
@interface NSView(Clock)
-(void)setDisplayFont:(NSString*)font size:(double)size weight:(double)weight;
-(void)setDate:(NSDate*)date;
-(void)setShows24HourTime:(BOOL)value;
@end
static IMP saved;
static IMP renderSaved;
static CGImageRef renderHook(id self, SEL sel, CGRect rect, NSDictionary *opts,id block){
 printf("RENDER %s rect=%s options=%s\n",class_getName([self class]),NSStringFromRect(rect).UTF8String,opts.description.UTF8String);fflush(stdout);
 CGImageRef out=((CGImageRef(*)(id,SEL,CGRect,id,id))renderSaved)(self,sel,rect,opts,block);
 if(out)printf("RENDER RESULT %zu %zu %zu %zu %x\n",CGImageGetWidth(out),CGImageGetHeight(out),CGImageGetBitsPerComponent(out),CGImageGetBitsPerPixel(out),CGImageGetBitmapInfo(out));
 return out;
}
static unsigned captures=0;
static void hooked(id self,SEL sel,id value){
 ((void(*)(id,SEL,id))saved)(self,sel,value);
 if(value&&CFGetTypeID((__bridge CFTypeRef)value)==CGImageGetTypeID()&&captures++<3){
 void* frames[64];int n=backtrace(frames,64);
 fprintf(stderr,"CONTENTS %s\n",class_getName([self class]));
 for(int i=0;i<n;i++){Dl_info d={0};if(dladdr(frames[i],&d)){uintptr_t a=(uintptr_t)frames[i];intptr_t slide=0;for(uint32_t j=0;j<_dyld_image_count();j++)if((uintptr_t)_dyld_get_image_header(j)==(uintptr_t)d.dli_fbase){slide=_dyld_get_image_vmaddr_slide(j);break;}
 fprintf(stderr,"%d %s unslid=%llx %s\n",i,d.dli_fname,(unsigned long long)(a-slide),d.dli_sname?:"?");}}
 }
}
static id get(id o,NSString*k){@try{return[o valueForKey:k];}@catch(NSException*e){return nil;}}
static void views(NSView*v,int depth){printf("%*s%s frame=%s",depth,"",class_getName([v class]),NSStringFromRect(v.frame).UTF8String);
 for(NSString*k in @[@"stringValue",@"font",@"attributedStringValue",@"accessibilityValue"]){id x=get(v,k);if(x)printf(" %s=%s",k.UTF8String,[[x description] UTF8String]);}puts("");for(NSView*s in v.subviews)views(s,depth+1);}
int main(){@autoreleasepool{
 NSApplication.sharedApplication.appearance=[NSAppearance appearanceNamed:NSAppearanceNameDarkAqua];dlopen("/System/Library/PrivateFrameworks/LoginUIKit.framework/Versions/A/LoginUIKit",RTLD_LAZY);
 Class dev=NSClassFromString(@"RBDevice"); SEL rs=sel_registerName("renderImageInRect:options:renderer:");Method rm=class_getInstanceMethod(dev,rs);if(!rm)return 2;renderSaved=method_setImplementation(rm,(IMP)renderHook);
 Class e=NSClassFromString(@"CASDFElementLayer");SEL sel=@selector(setContents:);Method m=class_getInstanceMethod(e,sel);saved=method_getImplementation(m);
 if(!class_addMethod(e,sel,(IMP)hooked,method_getTypeEncoding(m)))saved=method_setImplementation(m,(IMP)hooked);
 Class c=NSClassFromString(@"LoginUIKit.LUI2GlassTextView");
 NSWindow*w=[[NSWindow alloc]initWithContentRect:NSMakeRect(0,0,900,400) styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];w.releasedWhenClosed=NO;
 NSView*v=[[c alloc]initWithFrame:NSMakeRect(0,0,900,400)];w.contentView=v;v.wantsLayer=YES;
 [v setDisplayFont:@".SFNS" size:63 weight:0];[v setShows24HourTime:YES];[v setDate:[NSDate dateWithTimeIntervalSince1970:1735735800]];[v layoutSubtreeIfNeeded];[v displayIfNeeded];[CATransaction flush];[[NSRunLoop currentRunLoop]runUntilDate:[NSDate dateWithTimeIntervalSinceNow:.5]];views(v,0);
 return 0;
}}
