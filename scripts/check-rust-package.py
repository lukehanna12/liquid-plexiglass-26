#!/usr/bin/env python3
"""Verify an independently installed private crate, with no registry access."""
import hashlib
import json
from pathlib import Path
import subprocess
import tarfile
import tempfile
import tomllib

ROOT = Path(__file__).resolve().parents[1]

def run(args, cwd=ROOT):
    subprocess.run(args, cwd=cwd, check=True, timeout=120)

with tempfile.TemporaryDirectory(prefix="lp26-crate-") as temp:
    d = Path(temp)
    manifest = tomllib.loads((ROOT / "Cargo.toml").read_text())
    package = manifest["package"]
    assert manifest["features"]["default"] == []
    assert manifest["features"]["extensions"] == []
    assert package["publish"] is False
    name, version = package["name"], package["version"]
    run(["cargo", "package", "--offline", "--allow-dirty", "--target-dir", str(d / "target")])
    archive = d / "target/package" / f"{name}-{version}.crate"
    extracted = d / "extracted"
    with tarfile.open(archive, "r:gz") as t:
        files = t.getmembers()
        prefix = f"{name}-{version}/"
        assert all(f.isfile() and f.name.startswith(prefix) and ".." not in Path(f.name).parts for f in files)
        names = {f.name.removeprefix(prefix) for f in files}
        assert {"Cargo.toml", "Cargo.lock", "rust/lib.rs", "rust/public.rs", "rust/shell.rs", "rust/window_appearance.rs", "rust/native_controls.rs", "rust/control_evidence.rs", "rust/clock_font.rs", "docs/native/clock-font.swift", "README.md"} <= names
        assert not any(n.startswith(("evidence/", "native/", "tests/", "benchmark-output/", ".github/")) for n in names)
        t.extractall(extracted, filter="data")
    crate = extracted / f"{name}-{version}"
    consumer = d / "consumer"
    (consumer / "src").mkdir(parents=True)
    (consumer / "Cargo.toml").write_text(
        '[package]\nname = "lp26-consumer"\nversion = "0.0.0"\nedition = "2021"\npublish = false\n'
        f'[dependencies]\n{name} = {{ path = {json.dumps(str(crate))} }}\n'
    )
    (consumer / "src/lib.rs").write_text("""
#[test]
fn standalone_consumer() {
    use liquid_plexiglass_26::geometry::field::{native_public_outline,PublicPathShape,Path};
    let outline=native_public_outline(PublicPathShape::Continuous,[-20.,-10.,40.,20.],[4.,6.,0.,0.],[1.,0.,0.,1.,0.,0.]).unwrap();
    assert!(Path::new(outline,1e-4).unwrap().field([0.,0.]).unwrap().distance<0.);
    use liquid_plexiglass_26::{Scene, Interaction, Viewport, public::{Glass, PublicShape, Scheme, native_luma_notification, native_regular_capsule_notification_binding, Effect}};
    let scene = Scene::new(1,1,vec![[0.2,0.4,0.6,1.]],[0.,0.],[1.,1.]).unwrap();
    let surface = Glass::REGULAR.surface([0.,0.,320.,64.],PublicShape::Capsule,Interaction::default()).unwrap();
    let view = Viewport{width:2,height:2,origin:[159.,31.],density:1.,magnification:1.,samples:2};
    let frame = view.render(&surface,&scene).unwrap();
    assert_eq!(frame.len(),4);
    assert!(frame.iter().flatten().all(|v| v.is_finite()));
    let n = native_luma_notification(0.3125).unwrap();
    let rows = native_regular_capsule_notification_binding(n,Scheme::Light).unwrap();
    let bound = Glass::REGULAR.appearance(Scheme::Light).surface_with_native_face_binding([0.,0.,320.,64.],PublicShape::Capsule,None,rows,false).unwrap();
    assert_eq!(view.render(&bound,&scene).unwrap().len(),4);
    let effect = Effect::new("consumer", [0.,0.,320.,64.], Glass::REGULAR, PublicShape::Capsule).unwrap();
    assert!(effect.native_face_binding().is_none());
    let _ = Effect::render_air_frame;
    use liquid_plexiglass_26::{shell::{desktop_widget, dock_layout, render_layers, WidgetStyle, DockOrientation}, clock_font::validate_clock_request};
    let w = desktop_widget([0.,0.],164.,Scheme::Light,true,WidgetStyle::Automatic,None).unwrap();
    assert_eq!(w.host,[-8.,-8.,180.,180.]);
    let d = dock_layout([0.,0.],DockOrientation::Left,46.,500.,Scheme::Dark,&[0.5],None).unwrap();
    assert_eq!(d.rect,[0.,0.,59.,500.]);
    let view = Viewport {origin:[80.,80.],..view};
    assert_eq!(render_layers(&w.layers,&scene,&view).unwrap().len(),4);
    validate_clock_request("12:34",63.).unwrap();
    use liquid_plexiglass_26::{air_optics::MipSource,public::Style,window_appearance::{native_window_captured_binding,render_inactive_window_frame,InactiveOptions,WindowActivation}};
    let binding=native_window_captured_binding(Style::Regular,Scheme::Dark,false,None,1.).unwrap();
    assert_eq!(binding.uniforms.shadow_opacity,0.);
    let mip=MipSource::new(vec![(1,1,vec![[0.2,0.4,0.6,1.]])]).unwrap();
    let window=render_inactive_window_frame(&effect,&mip,&view,InactiveOptions::new([0.,0.,320.,64.]),None,None,[0.;2]).unwrap();
    assert_eq!(window.len(),4);
    use liquid_plexiglass_26::native_controls::{self as controls, State, Kind, LayoutOptions};
    let layout=controls::layout(&State::new(Kind::Slider),0.,LayoutOptions::new([0.,0.,240.,16.])).unwrap();
    assert_eq!(controls::render_frame(&layout,&mip,[0.,0.,320.,160.],&view,None).unwrap().len(),4);
    let a=WindowActivation::new(true).request(false).unwrap();assert!(!a.commit(a.revision).unwrap().committed_active);
}
""")
    run(["cargo", "test", "--offline", "--manifest-path", str(consumer / "Cargo.toml"), "--target-dir", str(d / "consumer-target")], consumer)
    assert "rust/extensions/mod.rs" in names
    with (consumer / "src/lib.rs").open("a") as f:
        f.write("\n#[test]\nfn opt_in_extensions() { #[allow(unused_imports)] use liquid_plexiglass_26::extensions; }\n")
    run(["cargo", "test", "--offline", "--features", name + "/extensions", "--manifest-path", str(consumer / "Cargo.toml"), "--target-dir", str(d / "consumer-target")], consumer)
    assert "rust/extensions/materials/mosaic/mod.rs" in names
    with (consumer / "src/lib.rs").open("a") as f:
        f.write("""
#[test]
fn mosaic_consumer() {
    use liquid_plexiglass_26::extensions::materials::mosaic::{MosaicPoint,MosaicTint,evaluate};
    let mut p = MosaicPoint {base:[0.2,0.4,0.6],distance:-3.,normal:[1.,0.],edge_width:1.,size:53.,tint:Some(MosaicTint::rgb([0;3])),gain:0.,backdrop:[1.,0.,0.],untinted:Some([0.5,0.7,0.9])};
    assert!(evaluate(&p).unwrap().iter().zip(p.untinted.unwrap()).all(|(x,y)|*x<y));
    p.tint=Some(MosaicTint::rgba([0;3],0.).unwrap());assert_eq!(evaluate(&p).unwrap(),p.untinted.unwrap());
}
""")
    run(["cargo", "test", "--offline", "--features", name + "/extension-materials-mosaic", "--manifest-path", str(consumer / "Cargo.toml"), "--target-dir", str(d / "consumer-target")], consumer)
    print(json.dumps({"version":version,"private":True,"files":len(names),"archiveBytes":archive.stat().st_size,"sha256":hashlib.sha256(archive.read_bytes()).hexdigest(),"packagedBuild":"passed","externalConsumer":"passed"}))
