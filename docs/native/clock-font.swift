// Host tool for requested text only. Uses the installed system UI font at
// the requested size, including its native optical axis and shaping.
import Foundation
import AppKit
import CoreText
import CoreGraphics

let mode = CommandLine.arguments.count == 3 ? CommandLine.arguments[2] : ""
let raw = mode == "--raw"
let union = mode == "--union"
guard (CommandLine.arguments.count == 2 || raw || union),
      let size = Double(CommandLine.arguments[1]), size.isFinite, size > 0, size <= 1e6
else { fatalError("Usage: swift clock-font.swift POINT_SIZE [--raw|--union] < text.txt") }
let input = FileHandle.standardInput.readDataToEndOfFile()
guard input.count <= 16384, let text = String(data: input, encoding: .utf8),
      text.utf16.count <= 4096 else { fatalError("Invalid text") }
let font = NSFont.systemFont(ofSize: CGFloat(size), weight: .regular) as CTFont
let name = CTFontCopyPostScriptName(font) as String
guard name == ".SFNS-Regular" else { fatalError("Unqualified system font: " + name) }
let line = CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: [
    NSAttributedString.Key(kCTFontAttributeName as String): font
]))
func contours(_ path: CGPath) -> [[[[Double]]]] {
    var result = [[[[Double]]]](), current = [[[Double]]](), start = [Double](), p = [Double]()
    func xy(_ v: CGPoint) -> [Double] { [Double(v.x), -Double(v.y)] }
    func finish() {
        if !current.isEmpty {
            if p != start { current.append([p, start]) }
            result.append(current)
        }
        current = []
    }
    path.applyWithBlock { ptr in
        let e = ptr.pointee
        switch e.type {
        case .moveToPoint: finish(); start = xy(e.points[0]); p = start
        case .addLineToPoint:
            let q = xy(e.points[0]); if raw || p != q { current.append([p, q]) }; p = q
        case .addQuadCurveToPoint:
            let q = xy(e.points[1]); current.append([p, xy(e.points[0]), q]); p = q
        case .addCurveToPoint:
            let q = xy(e.points[2]); current.append([p, xy(e.points[0]), xy(e.points[1]), q]); p = q
        case .closeSubpath: finish(); p = start
        @unknown default: fatalError("Unknown path element")
        }
    }
    finish()
    return result
}
var glyphs = [[String: Any]]()
var unionPath: CGPath?
for run in CTLineGetGlyphRuns(line) as! [CTRun] {
    let attrs = CTRunGetAttributes(run) as NSDictionary
    let f = attrs[kCTFontAttributeName] as! CTFont
    let count = CTRunGetGlyphCount(run)
    var ids = [CGGlyph](repeating: 0, count: count), positions = [CGPoint](repeating: .zero, count: count)
    CTRunGetGlyphs(run, CFRange(location: 0, length: 0), &ids)
    CTRunGetPositions(run, CFRange(location: 0, length: 0), &positions)
    for i in 0..<count {
        // Spaces have no path. Color bitmap glyphs are not silently rasterized.
        let path = CTFontCreatePathForGlyph(f, ids[i], nil)
        if path == nil && CTFontGetSymbolicTraits(f).contains(.traitColorGlyphs) {
            fatalError("Color glyph requires a non-outline renderer")
        }
        if union, let path = path, !path.isEmpty {
            var transform = CGAffineTransform(translationX: positions[i].x, y: positions[i].y)
            guard let positioned = path.copy(using: &transform) else { fatalError("Invalid positioned glyph") }
            let normalized = positioned.normalized(using: .winding)
            // Union the *filled* glyphs, not their signed distances or a raster mask.
            unionPath = unionPath.map { $0.union(normalized, using: .winding) } ?? normalized
        }
        glyphs.append(["glyphId": Int(ids[i]), "font": CTFontCopyPostScriptName(f) as String,
                       "position": [Double(positions[i].x), -Double(positions[i].y)],
                       "contours": path.map { contours(raw ? $0 : $0.normalized(using: .winding)) } ?? []])
    }
}
var ascent: CGFloat = 0, descent: CGFloat = 0, leading: CGFloat = 0
let advance = CTLineGetTypographicBounds(line, &ascent, &descent, &leading)
let variation = CTFontCopyVariation(font) as? [NSNumber: NSNumber] ?? [:]
let optical = variation[NSNumber(value: 0x6f70737a)]?.doubleValue ?? 28
var output: [String: Any] = ["schema": 1, "font": name, "size": size, "opticalSize": optical, "pathMode": raw ? "raw-nonzero" : "normalized-winding",
                             "metrics": [advance, Double(ascent), Double(descent)], "glyphs": glyphs]
if union { output["unionContours"] = unionPath.map { contours($0.normalized(using: .winding)) } ?? [] }
// The tab-free single-line flush model is independently qualified. Do not
// emit these operands for tab/newline layout; the host must resolve its origin.
if !text.contains("\t") && text.rangeOfCharacter(from: .newlines) == nil {
    output["alignment"] = ["mode": "tab-free", "trailingWhitespace": CTLineGetTrailingWhitespaceWidth(line)]
}
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: output, options: [.sortedKeys]))
