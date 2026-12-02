// Compare logical controls against two endpoint masters using native avar metadata.
// Only aggregate numeric errors are emitted, not outlines or font data.
#import <AppKit/AppKit.h>
#import <CoreText/CoreText.h>
#import <CoreGraphics/CoreGraphics.h>
static double mapped(double opsz) {
    double x=opsz<28?(opsz-28)/11:(opsz-28)/68;
    x=fmax(-1,fmin(1,x));
    const double a[]={-16384,-13405,-5958,0,16384}, b[]={-16384,-14895,-2979,0,16384};
    double q=x*16384;
    for(int i=1;i<5;i++) if(q<=a[i]) return (b[i-1]+(q-a[i-1])/(a[i]-a[i-1])*(b[i]-b[i-1]))/16384;
    return 1;
}
static NSArray *points(CTFontRef f,CGGlyph g,double sz) {
    CGPathRef p=CTFontCreatePathForGlyph(f,g,NULL);
    if(!p)return nil;
    NSMutableArray *a=[NSMutableArray array];
    CGPathApplyWithBlock(p,^(const CGPathElement *e){
        unsigned n=e->type==kCGPathElementAddCurveToPoint?3:e->type==kCGPathElementAddQuadCurveToPoint?2:e->type==kCGPathElementCloseSubpath?0:1;
        NSMutableArray *r=[NSMutableArray arrayWithObject:@(e->type)];
        for(unsigned i=0;i<n;i++) [r addObjectsFromArray:@[@(e->points[i].x/sz),@(e->points[i].y/sz)]];
        [a addObject:r];
    });CGPathRelease(p);return a;
}
int main(){@autoreleasepool{
    NSMutableArray *results=[NSMutableArray array];
    for(NSNumber *w in @[@0,@0.115,@0.23]) {
        NSFont *f17=[NSFont systemFontOfSize:17 weight:w.doubleValue],*f28=[NSFont systemFontOfSize:28 weight:w.doubleValue];
        CTFontRef a=(__bridge CTFontRef)f17,b=(__bridge CTFontRef)f28;
        CFIndex count=CTFontGetGlyphCount(a);
        NSMutableArray *lo=[NSMutableArray arrayWithCapacity:count],*hi=[NSMutableArray arrayWithCapacity:count];
        for(CFIndex i=0;i<count;i++){[lo addObject:points(a,(CGGlyph)i,17)?:NSNull.null];[hi addObject:points(b,(CGGlyph)i,28)?:NSNull.null];}
        for(NSNumber *s in @[@8,@12,@16,@17,@18,@19,@19.8178,@20,@21,@22,@23,@24,@25,@26,@27,@28,@32,@63,@78.75,@96,@157.5]) @autoreleasepool{
            double sz=s.doubleValue;NSFont *n=[NSFont systemFontOfSize:sz weight:w.doubleValue];CTFontRef f=(__bridge CTFontRef)n;
            NSDictionary *v=CFBridgingRelease(CTFontCopyVariation(f));double opsz=[v[@(0x6f70737a)]?:@28 doubleValue];
            double t=fmax(0,-mapped(opsz)),maxError=0,maxSite=0;
            NSUInteger comparable=0,nonOutline=0,topology=0,pointsCompared=0,overThreshold=0;
            NSString *site=@"DoFinancesSee Projects0123456789:";
            NSMutableIndexSet *ids=[NSMutableIndexSet indexSet];
            for(NSUInteger i=0;i<site.length;i++){UniChar ch=[site characterAtIndex:i];CGGlyph g=0;if(CTFontGetGlyphsForCharacters(f,&ch,&g,1))[ids addIndex:g];}
            for(CFIndex i=0;i<count;i++) @autoreleasepool{
                id x=lo[i],y=hi[i],z=points(f,(CGGlyph)i,sz)?:NSNull.null;
                if(x==NSNull.null||y==NSNull.null||z==NSNull.null){nonOutline++;continue;}
                if([x count]!=[y count]||[x count]!=[z count]){topology++;continue;}
                double err=0;BOOL ok=YES;
                for(NSUInteger j=0;j<[x count];j++){
                    NSArray *u=x[j],*v=y[j],*q=z[j];
                    if(u.count!=v.count||u.count!=q.count||![u[0] isEqual:v[0]]||![u[0] isEqual:q[0]]){ok=NO;break;}
                    for(NSUInteger k=1;k+1<u.count;k+=2){
                        double dx=[u[k] doubleValue]*t+[v[k] doubleValue]*(1-t)-[q[k] doubleValue],
                               dy=[u[k+1] doubleValue]*t+[v[k+1] doubleValue]*(1-t)-[q[k+1] doubleValue];
                        err=fmax(err,hypot(dx,dy));pointsCompared++;
                    }
                }
                if(!ok){topology++;continue;}comparable++;maxError=fmax(maxError,err);
                if(err>0.00001)overThreshold++;if([ids containsIndex:i])maxSite=fmax(maxSite,err);
            }
            [results addObject:@{@"size":s,@"weight":w,@"opsz":@(opsz),@"masterWeight":@(t),@"glyphCount":@(count),@"comparable":@(comparable),@"nonOutline":@(nonOutline),@"topology":@(topology),@"pointsCompared":@(pointsCompared),@"maxErrorEm":@(maxError),@"siteErrorEm":@(maxSite),@"over1e-5":@(overThreshold)}];
        }
    }
    NSData *out=[NSJSONSerialization dataWithJSONObject:@{@"schema":@1,@"results":results} options:NSJSONWritingPrettyPrinted|NSJSONWritingSortedKeys error:nil];
    fwrite(out.bytes,1,out.length,stdout);puts("");
}return 0;}
