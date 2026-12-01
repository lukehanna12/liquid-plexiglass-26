struct Layer { rect: vec4<f32>, color: vec4<f32>, params: vec4<f32> }
struct Header { width: u32, height: u32, count: u32, pixel: f32 }
@group(0) @binding(0) var<storage,read> src: array<vec4<f32>>;
@group(0) @binding(1) var<storage,read> layers: array<Layer>;
@group(0) @binding(2) var<uniform> h: Header;
@group(0) @binding(3) var<storage,read_write> dst: array<vec4<f32>>;
@compute @workgroup_size(8,8)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
 if(id.x>=h.width || id.y>=h.height){return;}
 let i=id.y*h.width+id.x;
 let p=(vec2<f32>(id.xy)+vec2<f32>(0.5))*h.pixel;
 var c=src[i];
 for(var j=0u;j<h.count;j++){
  let l=layers[j];let r=l.params.x;
  let q=abs(p-l.rect.xy-l.rect.zw*0.5)-l.rect.zw*0.5+vec2<f32>(r);
  let d=length(max(q,vec2<f32>(0)))+min(max(q.x,q.y),0.0)-r;
  if(d<=0.0){let a=l.color.a*l.params.y;c=vec4<f32>(l.color.rgb*a,a)+c*(1.0-a);}
 }
 dst[i]=c;
}
