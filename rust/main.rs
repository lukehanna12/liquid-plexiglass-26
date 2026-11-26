use liquid_plexiglass_26::{Shape,envelope};
use std::io::{self,BufRead};
fn main(){
 // A simple deterministic line protocol for cross-language numerical fixtures.
 // mode x y w h radius tl tr br bl amount height
 for line in io::stdin().lock().lines(){
  let line=line.expect("stdin");if line.trim().is_empty(){continue}
  let v:Vec<f64>=line.split_whitespace().map(|s|s.parse().expect("numeric fixture")).collect();
  assert_eq!(v.len(),12);
  let shape=match v[0] as u8{4=>Shape::Mode4{radius:v[5]},5=>Shape::Mode5{radii:[v[6],v[7],v[8],v[9]]},6=>Shape::Rounded{radius:v[5]},_=>panic!("unsupported mode")};
  let f=shape.field([v[1],v[2]],[v[3],v[4]]).expect("field");let d=envelope(f.distance,v[10],v[11]).expect("envelope");
  println!("{:.17} {:.17} {:.17} {:.17}",f.distance,f.normal[0],f.normal[1],d);
 }
}
