// Owned LoginUIKit field producer: aggregate statistics and hashes only, no image or font bytes retained.
#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#import <CoreText/CoreText.h>
#import <CoreGraphics/CoreGraphics.h>
#import <objc/runtime.h>
#import <dlfcn.h>
#import <CommonCrypto/CommonDigest.h>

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
                CFDataRef raw=CGDataProviderCopyData(CGImageGetDataProvider(im));
                if(raw){
                    const uint8_t *bytes=CFDataGetBytePtr(raw);size_t n=CFDataGetLength(raw);
                    const size_t width=CGImageGetWidth(im),height=CGImageGetHeight(im),stride=CGImageGetBytesPerRow(im);
                    unsigned char digest[CC_SHA256_DIGEST_LENGTH];CC_SHA256(bytes,(CC_LONG)n,digest);
                    NSMutableString *hash=[NSMutableString string];for(int j=0;j<CC_SHA256_DIGEST_LENGTH;j++)[hash appendFormat:@"%02x",digest[j]];
                    d[@"contentSHA256"]=hash;
                    d[@"dataLength"]=@(n);d[@"bitmapInfo"]=@(CGImageGetBitmapInfo(im));
                    d[@"colorspace"]=CFBridgingRelease(CGColorSpaceCopyName(CGImageGetColorSpace(im)))?:@"none";
                    if(stride>=width*4&&n>=stride*height){

                        uint64_t zero=0,nonzero=0,invalidTop=0;
                        uint64_t histogram[1024]={0},normalCount=0;
                        double normalLenError=0,normalLenMax=0,normalLenMean=0;
                        double cross[2][2]={{0}},sq[2]={0},res[2][2][2]={{{0}}};
                        uint64_t nCompare=0;double maxRes[2][2][2]={{{0}}};
                        double axSum[2]={0};uint64_t axN[2]={0};
                        for(size_t y=0;y<height;y++)for(size_t x=0;x<width;x++){
                           uint32_t u;memcpy(&u,bytes+y*stride+4*x,4);
                           if(!u){zero++;continue;}nonzero++;invalidTop+=(u>>30)!=3;
                           unsigned dist=(u>>20)&1023;histogram[dist]++;
                           double nx=2*(u&1023)/1023.-1,ny=2*((u>>10)&1023)/1023.-1;
                           double len=hypot(nx,ny);normalLenMean+=len;normalLenError+=fabs(len-1);normalLenMax=fmax(normalLenMax,fabs(len-1));normalCount++;
                           if(x<1||x>=width-1||y<1||y>=height-1||dist<42||dist>980)continue;
                           uint32_t L,R,T,B;
                           memcpy(&L,bytes+y*stride+4*(x-1),4);memcpy(&R,bytes+y*stride+4*(x+1),4);
                           memcpy(&T,bytes+(y-1)*stride+4*x,4);memcpy(&B,bytes+(y+1)*stride+4*x,4);
                           if(!L||!R||!T||!B)continue;
                           // Require stable normals across the stencil; avoid Voronoi ridges.
                           uint32_t ns[4]={L,R,T,B};BOOL stable=YES;
                           for(int k=0;k<4;k++){
                              double a=2*(ns[k]&1023)/1023.-1,b=2*((ns[k]>>10)&1023)/1023.-1;
                              if(hypot(a-nx,b-ny)>.035){stable=NO;break;}
                           }
                           if(!stable)continue;
                           double delta[2]={(double)((R>>20)&1023)-(double)((L>>20)&1023),(double)((B>>20)&1023)-(double)((T>>20)&1023)};
                           double norm[2]={nx,ny};nCompare++;
                           for(int k=0;k<2;k++){
                             sq[k]+=norm[k]*norm[k];
                             for(int j=0;j<2;j++){
                               cross[k][j]+=norm[k]*delta[j];
                               for(int s=0;s<2;s++){double e=delta[j]-(s?1:-1)*norm[k]*(1023./25.);res[k][j][s]+=e*e;maxRes[k][j][s]=fmax(maxRes[k][j][s],fabs(e));}
                             }
                           }
                           if(fabs(nx)>.999&&fabs(ny)<.003&&fabs(delta[1])<=1){axSum[0]+=fabs(delta[0]);axN[0]++;}
                           if(fabs(ny)>.999&&fabs(nx)<.003&&fabs(delta[0])<=1){axSum[1]+=fabs(delta[1]);axN[1]++;}
                        }
                        d[@"zeroWords"]=@(zero);d[@"nonzeroWords"]=@(nonzero);d[@"nonzeroInvalidTopBits"]=@(invalidTop);
                        d[@"normalLengthMean"]=@(normalLenMean/MAX(1,normalCount));d[@"normalLengthMeanError"]=@(normalLenError/MAX(1,normalCount));d[@"normalLengthMaxError"]=@(normalLenMax);
                        d[@"stableDerivativeSamples"]=@(nCompare);
                        NSMutableArray *r=[NSMutableArray array];
                        for(int k=0;k<2;k++)for(int j=0;j<2;j++)[r addObject:@{@"normalLane":@(k),@"coordinate":@(j),@"regressionCodesPerPoint":@(cross[k][j]/fmax(sq[k],1e-10)),@"negativeRMSE":@(sqrt(res[k][j][0]/MAX(1,nCompare))),@"positiveRMSE":@(sqrt(res[k][j][1]/MAX(1,nCompare))),@"negativeMax":@(maxRes[k][j][0]),@"positiveMax":@(maxRes[k][j][1])}];
                        d[@"derivativeRegression"]=r;d[@"axialCounts"]=@[@(axN[0]),@(axN[1])];d[@"axialMeanCodesPerPoint"]=@[@(axSum[0]/MAX(1,axN[0])),@(axSum[1]/MAX(1,axN[1]))];
                        unsigned hi=1023;while(hi&&!histogram[hi])hi--;d[@"distanceCodeMax"]=@(hi);d[@"zeroDistanceCodeNonzeroWords"]=@(histogram[0]);

                    }
                    CFRelease(raw);
                }

            }
            [geometry addObject:d];
        }
        [graph addObject:g];
    }
    for(CALayer *s in l.sublayers) walk(s,graph,geometry,depth+1);
}
int main(int argc, const char **argv){@autoreleasepool {
    [NSApplication sharedApplication];
    NSString *forced=argc>1 && strcmp(argv[1],"light")==0?NSAppearanceNameAqua:NSAppearanceNameDarkAqua;
    NSApp.appearance=[NSAppearance appearanceNamed:forced];
    if(!dlopen("/System/Library/PrivateFrameworks/LoginUIKit.framework/Versions/A/LoginUIKit",RTLD_LAZY)) return 1;
    Class cls=NSClassFromString(@"LoginUIKit.LUI2GlassTextView"); if(!cls)return 2;
    NSArray *sizes=@[@8,@19.8178,@28,@63,@157.5,@240];
    NSMutableArray *graphs=[NSMutableArray array],*cases=[NSMutableArray array];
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
    NSDictionary *result=@{@"schema":@1,@"target":@{@"os":NSProcessInfo.processInfo.operatingSystemVersionString,@"architecture":@"arm64"},@"view":@"LoginUIKit.LUI2GlassTextView",@"graphs":graphs,@"cases":cases,@"forcedAppearance":forced};
    NSData *d=[NSJSONSerialization dataWithJSONObject:result options:NSJSONWritingPrettyPrinted|NSJSONWritingSortedKeys error:nil];
    if(!d)return 4;fwrite(d.bytes,1,d.length,stdout);puts("");
}return 0;}
