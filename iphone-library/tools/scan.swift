import Foundation
import ImageIO
import AVFoundation

// Reads date and GPS metadata only; writes manifest.tsv (file, kind, taken, lat, lon, bytes).
let lib = URL(fileURLWithPath: CommandLine.arguments[0]).standardizedFileURL.deletingLastPathComponent().deletingLastPathComponent()
let inbox = lib.appendingPathComponent("inbox")
let fm = FileManager.default
let names = (try! fm.contentsOfDirectory(atPath: inbox.path)).filter { !$0.hasPrefix(".") }.sorted()
let local = DateFormatter()
local.locale = Locale(identifier: "en_US_POSIX")
local.dateFormat = "yyyy-MM-dd HH:mm:ss"
var rows = ["file\tkind\ttaken\tlat\tlon\tbytes\tdate_source"]
for name in names {
    let url = inbox.appendingPathComponent(name)
    let attr = (try? fm.attributesOfItem(atPath: url.path)) ?? [:]
    let ext = url.pathExtension.lowercased()
    var kind = "other", taken = "", lat = "", lon = "", src = "exif"
    if ["heic","jpg","jpeg","png","dng","gif","webp"].contains(ext) {
        kind = "photo"
        if let s = CGImageSourceCreateWithURL(url as CFURL, nil),
           let p = CGImageSourceCopyPropertiesAtIndex(s, 0, nil) as? [CFString: Any] {
            if let e = p[kCGImagePropertyExifDictionary] as? [CFString: Any],
               let d = e[kCGImagePropertyExifDateTimeOriginal] as? String, d.count >= 19 {
                taken = d.prefix(10).replacingOccurrences(of: ":", with: "-") + d.dropFirst(10).prefix(9)
            }
            if let g = p[kCGImagePropertyGPSDictionary] as? [CFString: Any],
               let a = g[kCGImagePropertyGPSLatitude] as? Double,
               let o = g[kCGImagePropertyGPSLongitude] as? Double {
                lat = String(format: "%.4f", (g[kCGImagePropertyGPSLatitudeRef] as? String) == "S" ? -a : a)
                lon = String(format: "%.4f", (g[kCGImagePropertyGPSLongitudeRef] as? String) == "W" ? -o : o)
            }
        }
    } else if ["mov","mp4","m4v"].contains(ext) {
        kind = "video"
        let meta = AVURLAsset(url: url).metadata
        func value(_ id: AVMetadataIdentifier) -> String? {
            AVMetadataItem.metadataItems(from: meta, filteredByIdentifier: id).first?.stringValue
        }
        if let d = value(.quickTimeMetadataCreationDate), d.count >= 19 {
            taken = d.prefix(19).replacingOccurrences(of: "T", with: " ")
        }
        if let l = value(.quickTimeMetadataLocationISO6709) {
            let re = try! NSRegularExpression(pattern: "[+-][0-9.]+")
            let m = re.matches(in: l, range: NSRange(l.startIndex..., in: l)).map { String(l[Range($0.range, in: l)!]) }
            if m.count >= 2 { lat = m[0]; lon = m[1] }
        }
    }
    if taken.isEmpty, let d = attr[.modificationDate] as? Date { taken = local.string(from: d); src = "file" }
    rows.append([name, kind, taken, lat, lon, "\(attr[.size] as? Int ?? 0)", src].joined(separator: "\t"))
}
try! rows.joined(separator: "\n").write(to: lib.appendingPathComponent("incoming.tsv"), atomically: true, encoding: .utf8)
print("scanned \(names.count)")
