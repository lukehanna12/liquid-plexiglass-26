//! Public surface descriptors and finite material projection shared with the WebGPU frontend.
use super::*;
#[derive(Clone,Copy,Debug,PartialEq,Eq)] pub enum Style{Regular,Clear,Identity}
#[derive(Clone,Copy,Debug,PartialEq,Eq)] pub enum Scheme{Dark,Light}
#[derive(Clone,Copy,Debug,PartialEq)] pub enum PublicShape{Rectangle,Rounded([f64;4]),Capsule,Circle}
#[derive(Clone,Copy,Debug,PartialEq)] pub struct Glass{pub style:Style,pub scheme:Scheme,pub rgba:Color,pub interactive:bool}
impl Glass{
 pub const REGULAR:Self=Self{style:Style::Regular,scheme:Scheme::Dark,rgba:[0.;4],interactive:false};
 pub const CLEAR:Self=Self{style:Style::Clear,..Self::REGULAR};
 pub const IDENTITY:Self=Self{style:Style::Identity,..Self::REGULAR};
 pub fn tint(mut self,rgba:Color)->Result<Self>{if !rgba.iter().all(|x|(0. ..=1.).contains(x)){return Err(Error("invalid tint"))}self.rgba=rgba;Ok(self)}
 pub fn interactive(mut self,active:bool)->Self{self.interactive=active;self}
 pub fn appearance(mut self,scheme:Scheme)->Self{self.scheme=scheme;self}
 pub fn material(self,size:Vec2)->Result<Material>{
  if !finite(&size)||size.iter().any(|x|*x<=0.)||!self.rgba.iter().all(|x|(0. ..=1.).contains(x)){return Err(Error("invalid public material"))}
  let d=size[0].min(size[1]);let regular=self.style==Style::Regular;
  let radius=native_public_blur_radius(regular,size)?;
  let word=observed_blur_word(radius as f32,1.,if regular{0.25}else{0.5})?;
  let pitch=(2f64.powf(blur_lod(word,1.)?)/4.).max(0.125);
  let face=match self.style{Style::Identity=>Face::Identity,Style::Clear=>Face::Clear{black:0.,white:1.},Style::Regular=>{
   let (large,small)=match self.scheme{Scheme::Dark=>([[0.56689453125,-0.279052734375,-0.028106689453125,0.1300048828125],[-0.0828857421875,0.37109375,-0.028167724609375,0.1300048828125],[-0.08294677734375,-0.27880859375,0.6220703125,0.1300048828125]],[[0.654296875,-0.32177734375,-0.032440185546875,0.07501220703125],[-0.09564208984375,0.42822265625,-0.032501220703125,0.07501220703125],[-0.095703125,-0.32177734375,0.71728515625,0.07501220703125]]),Scheme::Light=>([[0.57421875,-0.255615234375,-0.0257568359375,0.6748046875],[-0.07598876953125,0.394287109375,-0.0258331298828125,0.6748046875],[-0.0760498046875,-0.255615234375,0.6240234375,0.6748046875]],[[0.61767578125,-0.4453125,-0.044891357421875,0.85009765625],[-0.13232421875,0.3046875,-0.044952392578125,0.85009765625],[-0.13232421875,-0.445068359375,0.705078125,0.85009765625]])};
   let t=((d-60.)/5.).clamp(0.,1.);let rows=std::array::from_fn(|i|std::array::from_fn(|j|mix(small[i][j],large[i][j],t)));Face::Regular{rows}
  }};
  Ok(Material{amount:if regular{(-0.8*d).max(-60.)}else{(-d).max(-60.)},depth:if regular{(0.25*d).min(20.)}else{(0.36*d).min(20.)},face,kernel:Kernel::Diamond{pitch:[pitch;2]},tint:self.rgba,film:1.})
 }
 pub fn surface(self,rect:[f64;4],shape:PublicShape,interaction:Interaction)->Result<Surface>{
  if !finite(&rect)||rect[2]<=0.||rect[3]<=0.{return Err(Error("invalid rect"))}let size=[rect[2],rect[3]];
  let shape=shape.resolve(size)?;
  Ok(Surface{center:[rect[0]+rect[2]/2.,rect[1]+rect[3]/2.],size,shape,material:self.material(size)?,interaction:if self.interactive{interaction}else{Interaction::default()}})
 }
}
impl PublicShape{
 pub fn resolve(self,size:Vec2)->Result<Shape>{
  if !finite(&size)||size.iter().any(|x|*x<=0.){return Err(Error("invalid shape size"))}let [w,h]=size;let d=w.min(h);
  let r=match self{Self::Rectangle=>return Ok(Shape::Rounded{radius:0.}),Self::Capsule=>return Ok(Shape::Rounded{radius:d/2.}),Self::Circle=>{if (w-h).abs()>1e-5f64.max(d*1e-5){return Err(Error("circle requires equal dimensions"))}return Ok(Shape::Rounded{radius:d/2.})},Self::Rounded(r)=>r};
  if !finite(&r)||r.iter().any(|x|*x<0.){return Err(Error("invalid radius"))}
  let sums=[r[0]+r[1],r[2]+r[3],r[0]+r[3],r[1]+r[2]];let mut scale=1f64;for (limit,sum) in [w,w,h,h].into_iter().zip(sums){if sum>0.{scale=scale.min(limit/sum)}}let r=r.map(|x|x*scale);
  if r.iter().all(|x|*x==r[0]){return Ok(if r[0]==0.{Shape::Rounded{radius:0.}}else{Shape::Mode4{radius:r[0]}})}
  Ok(Shape::Mode5{radii:r.map(|x|-x.max(0.009999999776482582))})
 }
}
pub fn glass_button_style(prominent:bool)->Glass{let g=Glass::REGULAR.interactive(true);if prominent{g.tint([0.15,0.4,0.9,0.75]).expect("constant tint")}else{g}}
#[cfg(test)]mod tests{use super::*;#[test]fn public_profiles(){let g=Glass::CLEAR.surface([0.,0.,120.,60.],PublicShape::Capsule,Interaction::default()).unwrap();assert_eq!(g.material.amount,-60.);assert_eq!(g.material.depth,20.);assert_eq!(g.shape,Shape::Rounded{radius:30.});assert!(Glass::REGULAR.surface([0.,0.,120.,60.],PublicShape::Circle,Interaction::default()).is_err());assert!(matches!(Glass::REGULAR.material([220.,95.]).unwrap().face,Face::Regular{..}));}}
