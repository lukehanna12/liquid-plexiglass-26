// Owned-process observation of public Metal protocol methods only.
// No private memory, external process, access-control change, or debugger.
// Copies occur only after stored encoder results, in their own blit encoder.
#import "Trace.h"
#import <objc/runtime.h>
#import <pthread.h>
static NSMutableDictionary *originals;
static NSMutableArray *events, *objects, *copies;
static NSMapTable *ids, *cbSet, *encs;
static id<MTLCommandQueue> ownedQueue;
static BOOL active, copying, snapshots;
static unsigned seq;
static NSMapTable *programs,*samplers;
static uint64_t traceThread;
static NSString *key(Class c, SEL s){return [NSString stringWithFormat:@"%p/%s",c,sel_getName(s)];}
static IMP orig(id o, SEL s){
 for(Class c=object_getClass(o);c;c=class_getSuperclass(c)){
  NSValue *v=originals[key(c,s)];if(v)return [v pointerValue];
 }
 abort();
}
static void hook(id o, SEL s, IMP f){
 if(!o)return;
 Class c=object_getClass(o);
 if(originals[key(c,s)])return;
 Method m=class_getInstanceMethod(c,s);if(!m)return;
 IMP old=method_getImplementation(m);
 if(old==f)return;
 originals[key(c,s)]=[NSValue valueWithPointer:old];
 if(!class_addMethod(c,s,f,method_getTypeEncoding(m)))class_replaceMethod(c,s,f,method_getTypeEncoding(m));
}
static NSNumber *oid(id o){
 if(!o)return @0;
 NSNumber *n=[ids objectForKey:o];
 if(!n){n=@(objects.count+1);[objects addObject:o];[ids setObject:n forKey:o];}
 return n;
}
static void ev(NSString *kind, NSDictionary *values){
 if(!active||copying)return;
 NSMutableDictionary *d=[values mutableCopy];d[@"event"]=kind;d[@"seq"]=@(seq++);uint64_t tid=0;pthread_threadid_np(NULL,&tid);d[@"thread"]=@(tid);NSCAssert(tid==traceThread,@"Multi-threaded trace cannot establish serial order");[events addObject:d];
}
static NSDictionary *tex(id<MTLTexture> t){
 if(!t)return @{@"id":@0};
 return @{@"id":oid(t),@"width":@(t.width),@"height":@(t.height),@"format":@(t.pixelFormat),
 @"levels":@(t.mipmapLevelCount),@"storage":@(t.storageMode),@"samples":@(t.sampleCount),
 @"type":@(t.textureType),@"usage":@(t.usage),@"label":t.label?:@"",
 @"compression":@(t.compressionType),@"gpuOptimized":@(t.allowGPUOptimizedContents),@"parent":oid(t.parentTexture),@"relativeLevel":@(t.parentRelativeLevel),@"relativeSlice":@(t.parentRelativeSlice)};
}
static NSMutableDictionary *state(id e){return [encs objectForKey:e];}
static void installEncoder(id e, id cb, NSString *kind, NSArray *atts);
static void installCB(id cb);
static void describePipeline(id p, MTLRenderPipelineDescriptor *d){
 if(!p||!d)return;
 NSMutableArray *a=[NSMutableArray array];for(NSUInteger i=0;i<8;i++){
  MTLRenderPipelineColorAttachmentDescriptor *c=d.colorAttachments[i];
  if(c.pixelFormat==MTLPixelFormatInvalid)continue;
  [a addObject:@{@"slot":@(i),@"format":@(c.pixelFormat),@"blend":@(c.blendingEnabled),@"writeMask":@(c.writeMask),@"rgbOperation":@(c.rgbBlendOperation),@"alphaOperation":@(c.alphaBlendOperation),@"srcRGB":@(c.sourceRGBBlendFactor),@"dstRGB":@(c.destinationRGBBlendFactor),@"srcAlpha":@(c.sourceAlphaBlendFactor),@"dstAlpha":@(c.destinationAlphaBlendFactor)}];
 }
 NSMutableArray *attrs=[NSMutableArray array],*layouts=[NSMutableArray array];for(NSUInteger i=0;i<31;i++){MTLVertexAttributeDescriptor *v=d.vertexDescriptor.attributes[i];if(v.format!=MTLVertexFormatInvalid)[attrs addObject:@{@"index":@(i),@"format":@(v.format),@"offset":@(v.offset),@"bufferIndex":@(v.bufferIndex)}];MTLVertexBufferLayoutDescriptor *l=d.vertexDescriptor.layouts[i];if(l.stride)[layouts addObject:@{@"index":@(i),@"stride":@(l.stride),@"step":@(l.stepFunction),@"rate":@(l.stepRate)}];}
 NSDictionary *info=@{@"attributes":attrs,@"layouts":layouts,@"vertex":d.vertexFunction.name?:@"",@"fragment":d.fragmentFunction.name?:@"",@"label":d.label?:@"",@"color":a,@"samples":@(d.rasterSampleCount)};
 [programs setObject:info forKey:p];
}
static id renderPSO(id self, SEL s, MTLRenderPipelineDescriptor *d, NSError **error){
 id p=((id(*)(id,SEL,id,NSError**))orig(self,s))(self,s,d,error);describePipeline(p,d);return p;
}
static id renderPSOOptions(id self, SEL s, MTLRenderPipelineDescriptor *d, MTLPipelineOption opt, MTLRenderPipelineReflection **r, NSError **error){
 id p=((id(*)(id,SEL,id,MTLPipelineOption,MTLRenderPipelineReflection**,NSError**))orig(self,s))(self,s,d,opt,r,error);describePipeline(p,d);return p;
}
static id computePSO(id self,SEL s,id<MTLFunction> fn,NSError **error){
 id p=((id(*)(id,SEL,id,NSError**))orig(self,s))(self,s,fn,error);if(p&&fn)[programs setObject:@{@"kernel":fn.name?:@""} forKey:p];return p;
}
static id makeCB(id self,SEL s){
 id cb=((id(*)(id,SEL))orig(self,s))(self,s);
 if(active&&self==ownedQueue&&![cbSet objectForKey:cb]){[cbSet setObject:@YES forKey:cb];ev(@"command",@{@"cb":oid(cb)});installCB(cb);}return cb;
}
static id makeCBDesc(id self,SEL s,id desc){
 id cb=((id(*)(id,SEL,id))orig(self,s))(self,s,desc);
 if(active&&self==ownedQueue&&![cbSet objectForKey:cb]){[cbSet setObject:@YES forKey:cb];ev(@"command",@{@"cb":oid(cb)});installCB(cb);}return cb;
}
static id renderEnc(id self,SEL s,MTLRenderPassDescriptor *d){
 id e=((id(*)(id,SEL,id))orig(self,s))(self,s,d);
 if(active&&!copying&&[cbSet objectForKey:self]){
  NSMutableArray *atts=[NSMutableArray array],*live=[NSMutableArray array];
  for(NSUInteger i=0;i<8;i++){
   MTLRenderPassColorAttachmentDescriptor *a=d.colorAttachments[i];if(!a.texture)continue;
   MTLClearColor c=a.clearColor;
   [atts addObject:@{@"slot":@(i),@"texture":tex(a.texture),@"resolve":tex(a.resolveTexture),@"load":@(a.loadAction),@"store":@(a.storeAction),@"level":@(a.level),@"slice":@(a.slice),@"clear":@[@(c.red),@(c.green),@(c.blue),@(c.alpha)]}];
   [live addObject:@{@"slot":@(i),@"texture":a.texture,@"store":@(a.storeAction),@"level":@(a.level),@"slice":@(a.slice)}];
  }
  installEncoder(e,self,@"render",live);
  ev(@"render",@{@"cb":oid(self),@"enc":oid(e),@"attachments":atts});
 }return e;
}
static id plainEnc(id self,SEL s){
 id e=((id(*)(id,SEL))orig(self,s))(self,s);
 if(active&&!copying&&[cbSet objectForKey:self]){
  NSString *kind=s==@selector(blitCommandEncoder)?@"blit":@"compute";
  installEncoder(e,self,kind,@[]);ev(kind,@{@"cb":oid(self),@"enc":oid(e)});
 }return e;
}
static id computeDispatchEnc(id self,SEL s,MTLDispatchType d){
 id e=((id(*)(id,SEL,MTLDispatchType))orig(self,s))(self,s,d);
 if(active&&!copying&&[cbSet objectForKey:self]){installEncoder(e,self,@"compute",@[]);ev(@"compute",@{@"cb":oid(self),@"enc":oid(e),@"dispatchType":@(d)});}return e;
}
static void commitCB(id self,SEL s){
 if([cbSet objectForKey:self])ev(@"commit",@{@"cb":oid(self)});
 ((void(*)(id,SEL))orig(self,s))(self,s);
}
static void setPipe(id self,SEL s,id p){
 ((void(*)(id,SEL,id))orig(self,s))(self,s,p);
 if(active&&!copying&&state(self)){
  state(self)[@"pipeline"]=p?:[NSNull null];
  ev(@"pipeline",@{@"enc":oid(self),@"pipeline":oid(p),@"label":[p label]?:@"",@"program":[programs objectForKey:p]?:[NSNull null]});
 }
}
static void texture(id self,SEL s,id<MTLTexture> t,NSUInteger i){
 ((void(*)(id,SEL,id,NSUInteger))orig(self,s))(self,s,t,i);
 if(active&&!copying&&state(self)){
  NSString *stage=s==@selector(setFragmentTexture:atIndex:)?@"fragment":s==@selector(setVertexTexture:atIndex:)?@"vertex":@"compute";
  if([stage isEqual:@"compute"]&&t)state(self)[@"computeTextures"][@(i)]=t;
  NSDictionary *info=[programs objectForKey:state(self)[@"pipeline"]];
  if([stage isEqual:@"fragment"]&&i==3&&[info[@"fragment"] isEqual:@"inplace_copy_lph"]&&t)state(self)[@"portalSource"]=t;

  if([stage isEqual:@"fragment"]&&t&&t.pixelFormat==1&&[t.label containsString:@"ImageClientStorage"]){
   NSMutableDictionary *labels=state(self)[@"labels"];if(!labels){labels=[NSMutableDictionary dictionary];state(self)[@"labels"]=labels;}labels[oid(t)]=t;
  }
  ev(@"texture",@{@"enc":oid(self),@"stage":stage,@"index":@(i),@"texture":tex(t)});
 }
}
static void texArray(id self,SEL s,const id<MTLTexture> *t,NSRange r){
 ((void(*)(id,SEL,const id<MTLTexture> *,NSRange))orig(self,s))(self,s,t,r);
 if(active&&!copying&&state(self)){
  NSString *stage=s==@selector(setFragmentTextures:withRange:)?@"fragment":s==@selector(setVertexTextures:withRange:)?@"vertex":@"compute";
  for(NSUInteger i=0;i<r.length;i++){if([stage isEqual:@"compute"]&&t[i])state(self)[@"computeTextures"][@(r.location+i)]=t[i];ev(@"texture",@{@"enc":oid(self),@"stage":stage,@"index":@(r.location+i),@"texture":tex(t[i])});}
 }
}
static void buffer(id self,SEL s,id<MTLBuffer> b,NSUInteger off,NSUInteger i){
 ((void(*)(id,SEL,id,NSUInteger,NSUInteger))orig(self,s))(self,s,b,off,i);
 if(active&&!copying&&state(self)){
  NSString *stage=s==@selector(setFragmentBuffer:offset:atIndex:)?@"fragment":s==@selector(setVertexBuffer:offset:atIndex:)?@"vertex":@"compute";
  NSMutableDictionary *bindings=state(self)[@"bindings"];NSString *k=[NSString stringWithFormat:@"%@/%lu",stage,(unsigned long)i];
  if(b)bindings[k]=@{@"buffer":b,@"offset":@(off)};else [bindings removeObjectForKey:k];
  ev(@"buffer",@{@"enc":oid(self),@"stage":stage,@"index":@(i),@"buffer":oid(b),@"offset":@(off),@"length":@(b.length)});
 }
}
static void bufferOffset(id self,SEL s,NSUInteger off,NSUInteger i){
 ((void(*)(id,SEL,NSUInteger,NSUInteger))orig(self,s))(self,s,off,i);
 if(active&&!copying&&state(self)){
  NSString *stage=s==@selector(setFragmentBufferOffset:atIndex:)?@"fragment":s==@selector(setVertexBufferOffset:atIndex:)?@"vertex":@"compute";
  NSMutableDictionary *bindings=state(self)[@"bindings"];NSString *k=[NSString stringWithFormat:@"%@/%lu",stage,(unsigned long)i];NSDictionary *b=bindings[k];
  if(b[@"buffer"])bindings[k]=@{@"buffer":b[@"buffer"],@"offset":@(off)};
  ev(@"offset",@{@"enc":oid(self),@"stage":stage,@"index":@(i),@"offset":@(off)});
 }
}
static void inlineBytes(id self,SEL s,const void *p,NSUInteger n,NSUInteger i){
 ((void(*)(id,SEL,const void*,NSUInteger,NSUInteger))orig(self,s))(self,s,p,n,i);
 if(active&&!copying&&state(self)){
  NSString *stage=s==@selector(setFragmentBytes:length:atIndex:)?@"fragment":s==@selector(setVertexBytes:length:atIndex:)?@"vertex":@"compute";
  NSMutableDictionary *bindings=state(self)[@"bindings"];NSString *k=[NSString stringWithFormat:@"%@/%lu",stage,(unsigned long)i];
  bindings[k]=@{@"length":@(n)};
  ev(@"bytes",@{@"enc":oid(self),@"stage":stage,@"index":@(i),@"length":@(n)});
 }
}
static id makeSampler(id self,SEL s,MTLSamplerDescriptor *d){
 id p=((id(*)(id,SEL,id))orig(self,s))(self,s,d);
 if(p)[samplers setObject:@{@"min":@(d.minFilter),@"mag":@(d.magFilter),@"mip":@(d.mipFilter),@"s":@(d.sAddressMode),@"t":@(d.tAddressMode),@"normalized":@(d.normalizedCoordinates),@"lodMin":@(d.lodMinClamp),@"lodMax":@(d.lodMaxClamp),@"anisotropy":@(d.maxAnisotropy)} forKey:p];
 return p;
}
static void viewport(id self,SEL s,MTLViewport v){
 ((void(*)(id,SEL,MTLViewport))orig(self,s))(self,s,v);
 if(state(self))ev(@"viewport",@{@"enc":oid(self),@"rect":@[@(v.originX),@(v.originY),@(v.width),@(v.height),@(v.znear),@(v.zfar)]});
}
static void scissor(id self,SEL s,MTLScissorRect v){
 ((void(*)(id,SEL,MTLScissorRect))orig(self,s))(self,s,v);
 if(state(self))ev(@"scissor",@{@"enc":oid(self),@"rect":@[@(v.x),@(v.y),@(v.width),@(v.height)]});
}
static void sampler(id self,SEL s,id<MTLSamplerState> p,NSUInteger i){
 ((void(*)(id,SEL,id,NSUInteger))orig(self,s))(self,s,p,i);
 if(active&&!copying&&state(self))ev(@"sampler",@{@"enc":oid(self),@"index":@(i),@"stage":s==@selector(setFragmentSamplerState:atIndex:)?@"fragment":s==@selector(setVertexSamplerState:atIndex:)?@"vertex":@"compute",@"sampler":oid(p),@"label":p.label?:@"",@"descriptor":[samplers objectForKey:p]?:[NSNull null]});
}
// Capture only the admitted public shared fragment argument range at actual draw.
static void captureGlassBinding(id e){
 if(!active||copying||!state(e))return;
 NSDictionary *st=state(e),*info=[programs objectForKey:st[@"pipeline"]];
 NSString *frag=info[@"fragment"];
 if(![frag hasPrefix:@"glass_background"]&&![frag hasPrefix:@"glass_foreground"])return;
 NSDictionary *b=st[@"bindings"][@"fragment/1"],*ed=st[@"bindings"][@"fragment/6"];
 id<MTLBuffer> buf=b[@"buffer"],eb=ed[@"buffer"];
 NSUInteger off=[b[@"offset"] unsignedIntegerValue],eo=[ed[@"offset"] unsignedIntegerValue];
 NSUInteger n=[frag hasPrefix:@"glass_foreground"]?([frag containsString:@"_sdf_"]?128:80):([frag containsString:@"_sdf_"]?264:224);
 if(!buf||!eb||buf.storageMode!=MTLStorageModeShared||eb.storageMode!=MTLStorageModeShared||off>buf.length||n>buf.length-off||eo>eb.length||2>eb.length-eo){
  ev(@"binding-unavailable",@{@"enc":oid(e),@"fragment":frag?:@""});return;
 }
 NSData *data=[NSData dataWithBytes:(const char*)buf.contents+off length:n];
 NSData *edr=[NSData dataWithBytes:(const char*)eb.contents+eo length:2];
 ev(@"glass-binding",@{@"enc":oid(e),@"fragment":frag,@"buffer":oid(buf),@"offset":@(off),@"length":@(n),@"base64":[data base64EncodedStringWithOptions:0],@"edrBuffer":oid(eb),@"edrOffset":@(eo),@"edrBase64":[edr base64EncodedStringWithOptions:0]});
}
static NSDictionary *rangeBytes(id<MTLBuffer> b,NSUInteger off,NSUInteger n){
 if(!b||b.storageMode!=MTLStorageModeShared||off>b.length||n>b.length-off||n>65536)return @{};
 return @{@"buffer":oid(b),@"offset":@(off),@"length":@(n),@"base64":[[NSData dataWithBytes:(const char*)b.contents+off length:n] base64EncodedStringWithOptions:0]};
}
static void captureGeometry(id e,NSUInteger start,NSUInteger count,id<MTLBuffer> ix,NSUInteger io,MTLIndexType it){
 if(!active||copying||!state(e))return;
 NSDictionary *st=state(e),*info=[programs objectForKey:st[@"pipeline"]];
 NSString *frag=info[@"fragment"];if(![frag hasPrefix:@"glass_"]&&![frag hasPrefix:@"Timg"]&&![frag hasPrefix:@"Tmua"]&&![frag isEqual:@"A2Xghfc"]&&![frag containsString:@"Bvcm"]&&![frag isEqual:@"displacement_map_lph"]&&![frag hasPrefix:@"glass_background"]&&![frag hasPrefix:@"glass_foreground"]&&![frag containsString:@"Tkfh"]&&![frag containsString:@"Tdgd"]&&![frag isEqual:@"single_pass_blur_3_lph"]&&![frag isEqual:@"downsample_4_frag_lph"]&&![frag hasPrefix:@"Tc3s"]&&![frag hasPrefix:@"Tbds"]&&![frag isEqual:@"inplace_copy_lph"])return;
 NSDictionary *bindings=st[@"bindings"];NSMutableDictionary *out=[NSMutableDictionary dictionary];
 NSUInteger n=count+start;
 if(ix){NSUInteger size=it==MTLIndexTypeUInt16?2:4;NSDictionary *v=rangeBytes(ix,io,count*size);if(!v.count)return;
  out[@"indices"]=v;const unsigned char *p=(const unsigned char*)ix.contents+io;n=0;
  for(NSUInteger i=0;i<count;i++){uint32_t x=0;memcpy(&x,p+i*size,size);n=MAX(n,(NSUInteger)x+1);}
 }
 for(NSDictionary *l in info[@"layouts"]){NSUInteger slot=[l[@"index"] unsignedIntegerValue],stride=[l[@"stride"] unsignedIntegerValue];if(!stride||n>2048)continue;
  NSString *k=[NSString stringWithFormat:@"vertex/%lu",(unsigned long)slot];NSDictionary *v=bindings[k];out[k]=rangeBytes(v[@"buffer"],[v[@"offset"] unsignedIntegerValue],n*stride);
 }
 for(NSNumber *slot in @[@2,@3]){NSString *k=[NSString stringWithFormat:@"vertex/%@",slot];if(out[k])continue;NSDictionary *v=bindings[k];out[k]=rangeBytes(v[@"buffer"],[v[@"offset"] unsignedIntegerValue],[slot intValue]==2?64:16);}
 NSMutableDictionary *windows=[NSMutableDictionary dictionary];
 for(NSString *key in bindings){
  NSDictionary *v=bindings[key];id<MTLBuffer> b=v[@"buffer"];
  if(!b||b.storageMode!=MTLStorageModeShared)continue;
  NSUInteger off=[v[@"offset"] unsignedIntegerValue];
  if(off>=b.length)continue;
  NSUInteger end=MIN(b.length,off+2048);
  for(NSString *other in bindings){NSDictionary *w=bindings[other];if(w[@"buffer"]==b){NSUInteger o=[w[@"offset"] unsignedIntegerValue];if(o>off)end=MIN(end,o);}}
  if(ix==b&&io>off)end=MIN(end,io);
  if(end>off)windows[key]=rangeBytes(b,off,end-off);
 }
 out[@"bounded-shared-ranges"]=windows;
 ev(@"geometry-binding",@{@"enc":oid(e),@"fragment":frag,@"vertexCount":@(n),@"ranges":out});
}
static BOOL skipRestMatrix(id e){
 if(!active||copying||!state(e))return NO;
 NSArray *args=NSProcessInfo.processInfo.arguments;
 NSDictionary *info0=[programs objectForKey:state(e)[@"pipeline"]];
 NSString *fragment=info0[@"fragment"];
 if(([args containsObject:@"gate-track-overlay"]&&([fragment hasPrefix:@"Tkfh"]||[fragment isEqual:@"inplace_copy_lph"]))||([args containsObject:@"gate-track-portal"]&&[fragment isEqual:@"inplace_copy_lph"])){
  ev(@"track-overlay-gate",@{@"enc":oid(e),@"fragment":fragment});return YES;
 }

 if([args containsObject:@"gate-rest-root-tail"]&&[fragment isEqual:@"A2Xghfc"]){
  NSDictionary *bind=state(e)[@"bindings"][@"fragment/0"];
  id<MTLBuffer> buf=bind[@"buffer"];NSUInteger off=[bind[@"offset"] unsignedIntegerValue];
  if(buf&&buf.storageMode==MTLStorageModeShared&&off<=buf.length&&52<=buf.length-off){
   const uint8_t *p=(const uint8_t*)buf.contents+off;
   if(p[1]==5&&p[16]==10&&p[33]==5&&p[34]==3) {state(e)[@"restCompositeSeen"]=@YES;ev(@"rest-generic-composite",@{@"enc":oid(e)});return NO;}
  }
 }
 if([args containsObject:@"gate-rest-root-tail"]&&[fragment isEqual:@"TmuaA2Xhfcu_IsrcCcl_Icir"])state(e)[@"restCompositeSeen"]=@YES;
 if([args containsObject:@"gate-rest-root-tail"]&&([fragment isEqual:@"TimgBvcmA2Xhfcu_Ialp"]||[fragment isEqual:@"TbdsA2Xhfcu_Icir_Isrc"]||([state(e)[@"restCompositeSeen"] boolValue]&&[fragment isEqual:@"A2Xghfc"]))){
   ev(@"rest-root-tail-gate",@{@"enc":oid(e),@"fragment":fragment});return YES;
 }
 if([args containsObject:@"gate-rest-final-tail"]&&[fragment isEqual:@"A2Xghfc"]){
  NSDictionary *bind=state(e)[@"bindings"][@"fragment/0"];id<MTLBuffer> buf=bind[@"buffer"];NSUInteger off=[bind[@"offset"] unsignedIntegerValue];
  if(buf&&buf.storageMode==MTLStorageModeShared&&off<=buf.length&&52<=buf.length-off){
   const uint8_t *p=(const uint8_t*)buf.contents+off;
   if(p[0]==10&&p[33]==15&&p[34]==62){ev(@"rest-final-tail-gate",@{@"enc":oid(e)});return YES;}
  }
 }
 if(![args containsObject:@"gate-rest-matrix"])return NO;
 NSDictionary *st=state(e),*info=[programs objectForKey:st[@"pipeline"]];
 if(![info[@"fragment"] isEqual:@"Tc3sA2Xhfcu_Idst"])return NO;
 ev(@"rest-matrix-gate",@{@"enc":oid(e)});return YES;
}
static void draw(id self,SEL s,MTLPrimitiveType t,NSUInteger start,NSUInteger count){
 captureGlassBinding(self);captureGeometry(self,start,count,nil,0,0);if(state(self))ev(@"draw",@{@"enc":oid(self),@"primitive":@(t),@"start":@(start),@"count":@(count),@"instances":@1});
 if(skipRestMatrix(self))return;
 ((void(*)(id,SEL,MTLPrimitiveType,NSUInteger,NSUInteger))orig(self,s))(self,s,t,start,count);
}
static void drawI(id self,SEL s,MTLPrimitiveType t,NSUInteger start,NSUInteger count,NSUInteger inst){
 captureGlassBinding(self);captureGeometry(self,start,count,nil,0,0);if(state(self))ev(@"draw",@{@"enc":oid(self),@"primitive":@(t),@"start":@(start),@"count":@(count),@"instances":@(inst)});
 if(skipRestMatrix(self))return;
 ((void(*)(id,SEL,MTLPrimitiveType,NSUInteger,NSUInteger,NSUInteger))orig(self,s))(self,s,t,start,count,inst);
}
static void indexed(id self,SEL s,MTLPrimitiveType t,NSUInteger count,MTLIndexType it,id b,NSUInteger off){
 captureGlassBinding(self);captureGeometry(self,0,count,b,off,it);if(state(self))ev(@"indexed",@{@"enc":oid(self),@"primitive":@(t),@"count":@(count),@"indexType":@(it),@"buffer":oid(b),@"offset":@(off),@"instances":@1});
 if(skipRestMatrix(self))return;
 ((void(*)(id,SEL,MTLPrimitiveType,NSUInteger,MTLIndexType,id,NSUInteger))orig(self,s))(self,s,t,count,it,b,off);
}
static void indexedI(id self,SEL s,MTLPrimitiveType t,NSUInteger count,MTLIndexType it,id b,NSUInteger off,NSUInteger inst){
 captureGlassBinding(self);captureGeometry(self,0,count,b,off,it);if(state(self))ev(@"indexed",@{@"enc":oid(self),@"primitive":@(t),@"count":@(count),@"indexType":@(it),@"buffer":oid(b),@"offset":@(off),@"instances":@(inst)});
 if(skipRestMatrix(self))return;
 ((void(*)(id,SEL,MTLPrimitiveType,NSUInteger,MTLIndexType,id,NSUInteger,NSUInteger))orig(self,s))(self,s,t,count,it,b,off,inst);
}
static void dispatch(id self,SEL s,MTLSize a,MTLSize b){
 if(state(self)&&[[state(self)[@"pipeline"] label] containsString:@"variable_blur_copy_base_mip_compute"]){
  NSDictionary *v=state(self)[@"bindings"][@"compute/0"];id<MTLBuffer> buf=v[@"buffer"];NSUInteger off=[v[@"offset"] unsignedIntegerValue];
  if(buf&&buf.storageMode==MTLStorageModeShared&&off<=buf.length&&64<=buf.length-off){
   NSData *bytes=[NSData dataWithBytes:(const uint8_t*)buf.contents+off length:64];
   ev(@"track-copy-binding",@{@"enc":oid(self),@"base64":[bytes base64EncodedStringWithOptions:0]});
  }
 }
 if(state(self))ev(@"dispatch",@{@"enc":oid(self),@"method":NSStringFromSelector(s),@"grid":@[@(a.width),@(a.height),@(a.depth)],@"group":@[@(b.width),@(b.height),@(b.depth)]});
 ((void(*)(id,SEL,MTLSize,MTLSize))orig(self,s))(self,s,a,b);
}
static void copyTex(id self,SEL s,id<MTLTexture> a,NSUInteger as,NSUInteger al,MTLOrigin ao,MTLSize sz,id<MTLTexture> b,NSUInteger bs,NSUInteger bl,MTLOrigin bo){
 if(state(self))ev(@"copy",@{@"enc":oid(self),@"source":tex(a),@"destination":tex(b),@"sourceLevel":@(al),@"destLevel":@(bl),@"size":@[@(sz.width),@(sz.height),@(sz.depth)],@"sourceSlice":@(as),@"destSlice":@(bs),@"sourceOrigin":@[@(ao.x),@(ao.y),@(ao.z)],@"destOrigin":@[@(bo.x),@(bo.y),@(bo.z)]});
 ((void(*)(id,SEL,id,NSUInteger,NSUInteger,MTLOrigin,MTLSize,id,NSUInteger,NSUInteger,MTLOrigin))orig(self,s))(self,s,a,as,al,ao,sz,b,bs,bl,bo);
}
static void mip(id self,SEL s,id<MTLTexture> t){
 if(state(self))ev(@"mips",@{@"enc":oid(self),@"texture":tex(t)});
 ((void(*)(id,SEL,id))orig(self,s))(self,s,t);
}
static void store(id self,SEL s,MTLStoreAction a,NSUInteger i){
 ((void(*)(id,SEL,MTLStoreAction,NSUInteger))orig(self,s))(self,s,a,i);
 if(state(self)){
  for(NSMutableDictionary *d in state(self)[@"live"])if([d[@"slot"] unsignedIntegerValue]==i)d[@"store"]=@(a);
  ev(@"store",@{@"enc":oid(self),@"slot":@(i),@"action":@(a)});
 }
}
static void snapshotTexture(id e,id<MTLCommandBuffer> cb,id<MTLTexture> t,NSUInteger level,NSUInteger slot,NSString *kind){
 NSUInteger f=t.pixelFormat,bpp=(f==1?1:f==115?8:(f==80||f==81||f==70||f==71||f==90||f==94||f==552||f==553?4:0));
 if(!bpp||t.sampleCount!=1||t.textureType!=MTLTextureType2D||t.storageMode==MTLStorageModeMemoryless||t.width>1024||t.height>1024)return;
 NSUInteger w=MAX(1,t.width>>level),h=MAX(1,t.height>>level),row=((w*bpp+255)/256)*256;
 id<MTLBuffer> buf=[cb.device newBufferWithLength:row*h options:MTLResourceStorageModeShared];
 if(!buf)return;
 copying=YES;id<MTLBlitCommandEncoder> blit=[cb blitCommandEncoder];
 [blit copyFromTexture:t sourceSlice:0 sourceLevel:level sourceOrigin:MTLOriginMake(0,0,0) sourceSize:MTLSizeMake(w,h,1) toBuffer:buf destinationOffset:0 destinationBytesPerRow:row destinationBytesPerImage:row*h];
 [blit endEncoding];copying=NO;
 NSUInteger i=copies.count;
 [copies addObject:@{@"buffer":buf,@"row":@(row),@"width":@(w*bpp),@"height":@(h),@"cb":cb}];
 ev(@"snapshot",@{@"enc":oid(e),@"kind":kind,@"slot":@(slot),@"level":@(level),@"width":@(w),@"height":@(h),@"texture":tex(t),@"file":[NSString stringWithFormat:@"pass-%lu.bin",(unsigned long)i]});
}
static void end(id self,SEL s){
 NSMutableDictionary *st=state(self);
 ((void(*)(id,SEL))orig(self,s))(self,s);
 if(!active||copying||!st)return;
 ev(@"end",@{@"enc":oid(self)});
 if(!snapshots)return;
 id<MTLCommandBuffer> cb=st[@"cb"];
 for(NSDictionary *a in st[@"live"]){
  id<MTLTexture> t=a[@"texture"];
  if([a[@"store"] unsignedIntegerValue]!=MTLStoreActionStore||[a[@"slice"] unsignedIntegerValue])continue;
  snapshotTexture(self,cb,t,[a[@"level"] unsignedIntegerValue],[a[@"slot"] unsignedIntegerValue],@"attachment");
 }
 for(id<MTLTexture> t in [st[@"labels"] allValues])snapshotTexture(self,cb,t,0,3,@"label-source");
 if(st[@"portalSource"])snapshotTexture(self,cb,st[@"portalSource"],0,3,@"portal-source");
 // These labels are observed copy/downsample programs. Snapshot their bound
 // destination at the end of the compute encoder, not after a later writer.
 if([st[@"kind"] isEqual:@"compute"]){
  id p=st[@"pipeline"];NSString *label=[p label];
  if([label containsString:@"variable_blur"]){
   id<MTLTexture> t=st[@"computeTextures"][@1];
   if(t)for(NSUInteger level=0;level<t.mipmapLevelCount;level++)snapshotTexture(self,cb,t,level,1,@"compute-destination");
  }
 }
}
static void installEncoder(id e,id cb,NSString *kind,NSArray *atts){
 if(!e)return;
 NSMutableArray *live=[NSMutableArray array];for(NSDictionary *d in atts)[live addObject:[d mutableCopy]];
 [encs setObject:[@{@"cb":cb,@"live":live,@"kind":kind,@"bindings":[NSMutableDictionary dictionary],@"computeTextures":[NSMutableDictionary dictionary]} mutableCopy] forKey:e];
 hook(e,@selector(endEncoding),(IMP)end);
 if([kind isEqual:@"render"]){
  hook(e,@selector(setRenderPipelineState:),(IMP)setPipe);
  hook(e,@selector(setViewport:),(IMP)viewport);hook(e,@selector(setScissorRect:),(IMP)scissor);
  hook(e,@selector(setFragmentTexture:atIndex:),(IMP)texture);hook(e,@selector(setVertexTexture:atIndex:),(IMP)texture);
  hook(e,@selector(setFragmentTextures:withRange:),(IMP)texArray);hook(e,@selector(setVertexTextures:withRange:),(IMP)texArray);
  hook(e,@selector(setFragmentBuffer:offset:atIndex:),(IMP)buffer);hook(e,@selector(setVertexBuffer:offset:atIndex:),(IMP)buffer);
  hook(e,@selector(setFragmentBufferOffset:atIndex:),(IMP)bufferOffset);hook(e,@selector(setVertexBufferOffset:atIndex:),(IMP)bufferOffset);
  hook(e,@selector(setFragmentBytes:length:atIndex:),(IMP)inlineBytes);hook(e,@selector(setVertexBytes:length:atIndex:),(IMP)inlineBytes);
  hook(e,@selector(setFragmentSamplerState:atIndex:),(IMP)sampler);hook(e,@selector(setVertexSamplerState:atIndex:),(IMP)sampler);
  hook(e,@selector(drawPrimitives:vertexStart:vertexCount:),(IMP)draw);hook(e,@selector(drawPrimitives:vertexStart:vertexCount:instanceCount:),(IMP)drawI);
  hook(e,@selector(drawIndexedPrimitives:indexCount:indexType:indexBuffer:indexBufferOffset:),(IMP)indexed);hook(e,@selector(drawIndexedPrimitives:indexCount:indexType:indexBuffer:indexBufferOffset:instanceCount:),(IMP)indexedI);
  hook(e,@selector(setColorStoreAction:atIndex:),(IMP)store);
 }else if([kind isEqual:@"compute"]){
  hook(e,@selector(setComputePipelineState:),(IMP)setPipe);hook(e,@selector(setTexture:atIndex:),(IMP)texture);hook(e,@selector(setTextures:withRange:),(IMP)texArray);hook(e,@selector(setBuffer:offset:atIndex:),(IMP)buffer);hook(e,@selector(setBufferOffset:atIndex:),(IMP)bufferOffset);hook(e,@selector(setBytes:length:atIndex:),(IMP)inlineBytes);hook(e,@selector(setSamplerState:atIndex:),(IMP)sampler);
  hook(e,@selector(dispatchThreadgroups:threadsPerThreadgroup:),(IMP)dispatch);hook(e,@selector(dispatchThreads:threadsPerThreadgroup:),(IMP)dispatch);
 }else{
  hook(e,@selector(copyFromTexture:sourceSlice:sourceLevel:sourceOrigin:sourceSize:toTexture:destinationSlice:destinationLevel:destinationOrigin:),(IMP)copyTex);hook(e,@selector(generateMipmapsForTexture:),(IMP)mip);
 }
}
static void installCB(id cb){
 hook(cb,@selector(renderCommandEncoderWithDescriptor:),(IMP)renderEnc);hook(cb,@selector(computeCommandEncoder),(IMP)plainEnc);hook(cb,@selector(computeCommandEncoderWithDispatchType:),(IMP)computeDispatchEnc);hook(cb,@selector(blitCommandEncoder),(IMP)plainEnc);hook(cb,@selector(commit),(IMP)commitCB);
}
void LPTraceInstall(id<MTLDevice> d,id<MTLCommandQueue> q){
 originals=[NSMutableDictionary dictionary];ownedQueue=q;
 programs=[NSMapTable mapTableWithKeyOptions:NSPointerFunctionsObjectPointerPersonality|NSPointerFunctionsWeakMemory valueOptions:NSPointerFunctionsStrongMemory];
 samplers=[NSMapTable mapTableWithKeyOptions:NSPointerFunctionsObjectPointerPersonality|NSPointerFunctionsWeakMemory valueOptions:NSPointerFunctionsStrongMemory];
 hook(d,@selector(newSamplerStateWithDescriptor:),(IMP)makeSampler);
 hook(d,@selector(newRenderPipelineStateWithDescriptor:error:),(IMP)renderPSO);
 hook(d,@selector(newRenderPipelineStateWithDescriptor:options:reflection:error:),(IMP)renderPSOOptions);
 hook(d,@selector(newComputePipelineStateWithFunction:error:),(IMP)computePSO);
 hook(q,@selector(commandBuffer),(IMP)makeCB);hook(q,@selector(commandBufferWithUnretainedReferences),(IMP)makeCB);hook(q,@selector(commandBufferWithDescriptor:),(IMP)makeCBDesc);
}
void LPTraceStart(id<MTLTexture> target,BOOL snapshot){
 events=[NSMutableArray array];objects=[NSMutableArray array];copies=[NSMutableArray array];ids=[NSMapTable mapTableWithKeyOptions:NSPointerFunctionsObjectPointerPersonality|NSPointerFunctionsStrongMemory valueOptions:NSPointerFunctionsStrongMemory];cbSet=[NSMapTable mapTableWithKeyOptions:NSPointerFunctionsObjectPointerPersonality|NSPointerFunctionsStrongMemory valueOptions:NSPointerFunctionsStrongMemory];encs=[NSMapTable mapTableWithKeyOptions:NSPointerFunctionsObjectPointerPersonality|NSPointerFunctionsStrongMemory valueOptions:NSPointerFunctionsStrongMemory];seq=0;snapshots=snapshot;pthread_threadid_np(NULL,&traceThread);active=YES;ev(@"target",@{@"texture":tex(target)});
}
void LPTraceFrame(NSInteger index){ev(@"frame",@{@"index":@(index)});}
void LPTraceFinish(NSString *dir){
 for(id<MTLCommandBuffer> cb in cbSet){ev(@"status",@{@"cb":oid(cb),@"status":@(cb.status)});NSCAssert(cb.status==MTLCommandBufferStatusCompleted,@"Incomplete owned command");}
 active=NO;
 for(NSUInteger i=0;i<copies.count;i++){
  NSDictionary *a=copies[i];id<MTLCommandBuffer> cb=a[@"cb"];NSCAssert(cb.status==MTLCommandBufferStatusCompleted,@"Incomplete snapshot command");
  id<MTLBuffer> b=a[@"buffer"];NSUInteger row=[a[@"row"] unsignedIntegerValue],w=[a[@"width"] unsignedIntegerValue],h=[a[@"height"] unsignedIntegerValue];
  NSMutableData *out=[NSMutableData dataWithCapacity:w*h];for(NSUInteger y=0;y<h;y++)[out appendBytes:(const char*)b.contents+y*row length:w];
  NSString *path=[dir stringByAppendingPathComponent:[NSString stringWithFormat:@"pass-%lu.bin",(unsigned long)i]];
  NSCAssert([out writeToFile:path atomically:YES],@"Snapshot write");
 }
 NSData *out=[NSJSONSerialization dataWithJSONObject:events options:NSJSONWritingSortedKeys error:nil];NSCAssert([out writeToFile:[dir stringByAppendingPathComponent:@"events.json"] atomically:YES],@"Event write");
 events=nil;objects=nil;copies=nil;ids=nil;cbSet=nil;encs=nil;
}
