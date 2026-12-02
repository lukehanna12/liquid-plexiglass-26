// Owned LoginUIKit view and CoreText scale witness. No font bytes or outlines retained.
#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#import <CoreText/CoreText.h>
#import <CoreGraphics/CoreGraphics.h>
#import <objc/runtime.h>
#import <dlfcn.h>

@interface CAMediaTimingFunction (NativeSolve)
-(float)_solveForInput:(float)x;
@end
@interface NSView (ClockProbe)
-(void)setDisplayFont:(NSString *)font size:(double)size weight:(double)weight;
-(void)setDate:(NSDate *)date;
-(void)setShows24HourTime:(BOOL)value;
@end

static id readKey(id o, NSString *key) {
    @try { return [o valueForKey:key]; }
    @catch (NSException *e) { return nil; }
}
static id jsonValue(id x) {
    if (!x) return NSNull.null;
    if ([x isKindOfClass:NSString.class] || [x isKindOfClass:NSNumber.class]) return x;
    if ([x isKindOfClass:NSData.class]) return @{@"bytes_b64":[x base64EncodedStringWithOptions:0]};
    if ([x isKindOfClass:CAMediaTimingFunction.class]) {
        NSMutableArray *a=[NSMutableArray array]; for(int i=0;i<4;i++){float f[2]={0};[(CAMediaTimingFunction*)x getControlPointAtIndex:i values:f];[a addObject:@[@(f[0]),@(f[1])]];}
        NSMutableArray *samples=[NSMutableArray array];
        for(int i=0;i<=1024;i++){float f=(float)i/1024;[samples addObject:@([(CAMediaTimingFunction*)x _solveForInput:f])];}
        return @{@"class":NSStringFromClass([x class]),@"controls":a,@"samples1024":samples};
    }
    if ([x isKindOfClass:NSArray.class]) {
        NSMutableArray *out=[NSMutableArray array];
        for (id a in x) [out addObject:jsonValue(a)];
        return out;
    }
    if ([x isKindOfClass:NSValue.class]) {
        NSUInteger size=0; const char *type=[x objCType];
        NSGetSizeAndAlignment(type,&size,NULL);
        if (size>0 && size<=1024) {
            NSMutableData *d=[NSMutableData dataWithLength:size];
            [x getValue:d.mutableBytes size:size];
            return @{@"bytes_b64":[d base64EncodedStringWithOptions:0],@"type":@(type)};
        }
    }
    if (CFGetTypeID((__bridge CFTypeRef)x)==CGColorGetTypeID()) {
        CGColorRef c=(__bridge CGColorRef)x; const CGFloat *v=CGColorGetComponents(c);
        NSMutableArray *a=[NSMutableArray array];
        for(size_t i=0;i<CGColorGetNumberOfComponents(c);i++) [a addObject:@(v[i])];
        return a;
    }
    return [x description];
}
static NSDictionary *selected(id obj, NSArray *keys) {
    NSMutableDictionary *p=[NSMutableDictionary dictionary];
    for (NSString *k in keys) p[k]=jsonValue(readKey(obj,k));
    return p;
}
static void walk(CALayer *l, NSMutableArray *graph, NSMutableArray *geometry, int depth) {
    if (!l || depth>16) return;
    NSString *name=NSStringFromClass(l.class);
    if ([name isEqual:@"CABackdropLayer"] || [name isEqual:@"CASDFLayer"] || [name isEqual:@"CASDFElementLayer"]) {
        NSMutableDictionary *g=[@{@"class":name} mutableCopy];
        NSMutableArray *filters=[NSMutableArray array];
        for(id f in l.filters) {
            NSArray *keys=readKey(f,@"inputKeys");
            [filters addObject:@{@"name":jsonValue(readKey(f,@"name")),@"inputs":selected(f,keys?:@[])}];
        }
        g[@"filters"]=filters;
        if ([name isEqual:@"CABackdropLayer"]) g[@"capture"]=selected(l,@[@"scale",@"marginWidth"]);
        if ([name isEqual:@"CASDFLayer"]) {
            id e=readKey(l,@"effect");
            NSString *type=e?NSStringFromClass([e class]):@"none";
            NSArray *keys=@[];
            if ([type isEqual:@"CASDFOutputEffect"]) keys=@[@"minimum",@"maximum"];
            if ([type isEqual:@"CASDFGradientEffect"]) keys=@[@"colors",@"distances",@"interpolations",@"premultiplied"];
            if ([type isEqual:@"CASDFKeyFillHighlightEffect"]) keys=@[@"curvature",@"fillAmount",@"fillAngle",@"fillColor",@"fillHeight",@"fillHeightOffset",@"fillHeightScale",@"fillSpread",@"fillSpreadOffset",@"fillSpreadScale",@"global",@"keyAmount",@"keyAngle",@"keyColor",@"keyHeight",@"keyHeightOffset",@"keyHeightScale",@"keySpread",@"keySpreadOffset",@"keySpreadScale"];
            g[@"effect"]=@{@"type":type,@"inputs":selected(e,keys)};
        }
        if ([name isEqual:@"CASDFElementLayer"]) {
            g[@"element"]=selected(l,@[@"operation",@"mode",@"contentsOneValueDistance",@"contentsZeroValueDistance",@"contentsScale"]);
            CGRect b=l.bounds; id image=l.contents;
            NSMutableDictionary *d=[@{@"bounds":@[@(b.origin.x),@(b.origin.y),@(b.size.width),@(b.size.height)]} mutableCopy];
            if(image && CFGetTypeID((__bridge CFTypeRef)image)==CGImageGetTypeID()) {
                CGImageRef im=(__bridge CGImageRef)image;
                d[@"image"]=@[@(CGImageGetWidth(im)),@(CGImageGetHeight(im)),@(CGImageGetBitsPerComponent(im)),@(CGImageGetBitsPerPixel(im)),@(CGImageGetBytesPerRow(im)),@(CGImageGetAlphaInfo(im))];
            }
            [geometry addObject:d];
        }
        [graph addObject:g];
    }
    for(CALayer *s in l.sublayers) walk(s,graph,geometry,depth+1);
}
static NSArray *controls(CGPathRef path) {
    NSMutableArray *p=[NSMutableArray array];
    CGPathApplyWithBlock(path, ^(const CGPathElement *e) {
        unsigned n=e->type==kCGPathElementAddCurveToPoint?3:e->type==kCGPathElementAddQuadCurveToPoint?2:e->type==kCGPathElementCloseSubpath?0:1;
        NSMutableArray *row=[NSMutableArray arrayWithObject:@(e->type)];
        for(unsigned i=0;i<n;i++) [row addObjectsFromArray:@[@(e->points[i].x),@(e->points[i].y)]];
        [p addObject:row];
    });
    return p;
}
static NSDictionary *fontMetrics(double size, double weight) {
    CTFontRef f=(__bridge CTFontRef)[NSFont systemFontOfSize:size weight:weight];
    CTFontRef base=(__bridge CTFontRef)[NSFont systemFontOfSize:63 weight:weight];
    NSDictionary *vars=CFBridgingRelease(CTFontCopyVariation(f));
    NSArray *axes=CFBridgingRelease(CTFontCopyVariationAxes(f));
    NSMutableDictionary *axisValues=[NSMutableDictionary dictionary];
    for(NSDictionary *a in axes) {
        NSNumber *i=a[(__bridge NSString *)kCTFontVariationAxisIdentifierKey];
        axisValues[[NSString stringWithFormat:@"%08x",i.unsignedIntValue]]=vars[i]?:a[(__bridge NSString *)kCTFontVariationAxisDefaultValueKey];
    }
    NSMutableDictionary *words=[NSMutableDictionary dictionary];
    for(NSString *word in @[@"See Projects",@"DoFinances",@"0123456789:"]) {
        double maxRaw=0,maxAffine=0; unsigned glyphCount=0,changed=0,topology=0;
        for(NSUInteger i=0;i<word.length;i++) {
            UniChar ch=[word characterAtIndex:i]; if(ch==' ')continue;
            CGGlyph a=0,b=0;
            if(!CTFontGetGlyphsForCharacters(base,&ch,&a,1)||!CTFontGetGlyphsForCharacters(f,&ch,&b,1)) continue;
            CGPathRef pa=CTFontCreatePathForGlyph(base,a,NULL),pb=CTFontCreatePathForGlyph(f,b,NULL);
            if(!pa||!pb){if(pa)CGPathRelease(pa);if(pb)CGPathRelease(pb);continue;}
            NSArray *ca=controls(pa),*cb=controls(pb);
            CGRect ba=CGPathGetPathBoundingBox(pa),bb=CGPathGetPathBoundingBox(pb);
            if(ca.count!=cb.count){topology++;CGPathRelease(pa);CGPathRelease(pb);continue;}
            double raw=0,aff=0;
            for(NSUInteger j=0;j<ca.count;j++){
                NSArray *u=ca[j],*v=cb[j];
                if(u.count!=v.count||![u[0] isEqual:v[0]]){topology++;continue;}
                for(NSUInteger k=1;k+1<u.count;k+=2){
                    double ax=[u[k] doubleValue],ay=[u[k+1] doubleValue],bx=[v[k] doubleValue],by=[v[k+1] doubleValue];
                    raw=fmax(raw,hypot(ax/63-bx/size,ay/63-by/size));
                    if(ba.size.width>0&&ba.size.height>0)
                        aff=fmax(aff,hypot(bb.origin.x+(ax-ba.origin.x)*bb.size.width/ba.size.width-bx,bb.origin.y+(ay-ba.origin.y)*bb.size.height/ba.size.height-by));
                }
            }
            glyphCount++; if(raw>1e-5)changed++;
            maxRaw=fmax(maxRaw,raw);maxAffine=fmax(maxAffine,aff);
            CGPathRelease(pa);CGPathRelease(pb);
        }
        NSAttributedString *s=[[NSAttributedString alloc]initWithString:word attributes:@{NSFontAttributeName:(__bridge id)f}];
        CTLineRef line=CTLineCreateWithAttributedString((__bridge CFAttributedStringRef)s);
        double adv=CTLineGetTypographicBounds(line,NULL,NULL,NULL)/size;CFRelease(line);
        words[word]=@{@"glyphs":@(glyphCount),@"changed":@(changed),@"topologyChanges":@(topology),@"rawControlDeltaEm":@(maxRaw),@"affineControlDeltaPoints":@(maxAffine),@"advanceEm":@(adv)};
    }
    return @{@"size":@(size),@"weight":@(weight),@"font":CFBridgingRelease(CTFontCopyPostScriptName(f)),@"axes":axisValues,@"words":words};
}
int main(int argc, const char **argv){@autoreleasepool {
    [NSApplication sharedApplication];
    NSString *forced=argc>1 && strcmp(argv[1],"light")==0?NSAppearanceNameAqua:NSAppearanceNameDarkAqua;
    NSApp.appearance=[NSAppearance appearanceNamed:forced];
    if(!dlopen("/System/Library/PrivateFrameworks/LoginUIKit.framework/Versions/A/LoginUIKit",RTLD_LAZY)) return 1;
    Class cls=NSClassFromString(@"LoginUIKit.LUI2GlassTextView"); if(!cls)return 2;
    NSArray *sizes=@[@19.8178,@63,@157.5];
    NSMutableArray *graphs=[NSMutableArray array],*cases=[NSMutableArray array],*fonts=[NSMutableArray array];
    for(NSNumber *sz in sizes) for(NSNumber *weight in @[@0,@0.115]) [fonts addObject:fontMetrics(sz.doubleValue,weight.doubleValue)];
    for(NSString *appearance in @[forced]) for(NSNumber *sz in sizes) @autoreleasepool {
        NSWindow *w=[[NSWindow alloc]initWithContentRect:NSMakeRect(0,0,1300,500) styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];
        w.releasedWhenClosed=NO;w.appearance=[NSAppearance appearanceNamed:appearance];
        NSView *v=[[cls alloc]initWithFrame:NSMakeRect(0,0,1300,500)];
        v.wantsLayer=YES;v.appearance=w.appearance;w.contentView=v;
        [v setDisplayFont:@".SFNS" size:sz.doubleValue weight:0];
        [v setShows24HourTime:YES];[v setDate:[NSDate dateWithTimeIntervalSince1970:1735735800]];
        [v layoutSubtreeIfNeeded];[v displayIfNeeded];[CATransaction flush];
        [[NSRunLoop currentRunLoop]runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.35]];
        [v layoutSubtreeIfNeeded];[CATransaction flush];
        NSMutableArray *g=[NSMutableArray array],*geometry=[NSMutableArray array];
        walk(v.layer,g,geometry,0);
        if(g.count!=5 || geometry.count!=1){fprintf(stderr,"Unexpected graph size %lu, geometry %lu at %g\n",(unsigned long)g.count,(unsigned long)geometry.count,sz.doubleValue);return 3;}
        NSUInteger index=[graphs indexOfObject:g];if(index==NSNotFound){index=graphs.count;[graphs addObject:g];}
        [cases addObject:@{@"appearance":appearance,@"effectiveAppearance":v.effectiveAppearance.name,@"size":sz,@"graph":@(index),@"geometry":geometry}];[w close];
    }
    NSDictionary *result=@{@"schema":@1,@"target":@{@"os":NSProcessInfo.processInfo.operatingSystemVersionString,@"architecture":@"arm64"},@"view":@"LoginUIKit.LUI2GlassTextView",@"graphs":graphs,@"cases":cases,@"fonts":fonts,@"forcedAppearance":forced};
    NSData *d=[NSJSONSerialization dataWithJSONObject:result options:NSJSONWritingPrettyPrinted|NSJSONWritingSortedKeys error:nil];
    if(!d)return 4;fwrite(d.bytes,1,d.length,stdout);puts("");
}return 0;}
