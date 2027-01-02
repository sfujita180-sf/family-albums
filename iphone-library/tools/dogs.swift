import Foundation
import Vision
import ImageIO

// On-device dog detection. Appends "file<TAB>confidence" to dogs.tsv; files already listed are skipped.
let lib = URL(fileURLWithPath: CommandLine.arguments[0]).standardizedFileURL.deletingLastPathComponent().deletingLastPathComponent()
let inbox = lib.appendingPathComponent("originals")
let out = lib.appendingPathComponent("dogs.tsv")
let fm = FileManager.default
if !fm.fileExists(atPath: out.path) { fm.createFile(atPath: out.path, contents: nil) }
let done = Set(((try? String(contentsOf: out, encoding: .utf8)) ?? "").split(separator: "\n").map { String($0.split(separator: "\t")[0]) })
let handle = try! FileHandle(forWritingTo: out)
handle.seekToEndOfFile()
let names = (try! fm.contentsOfDirectory(atPath: inbox.path))
    .filter { ["heic","jpg","jpeg"].contains(($0 as NSString).pathExtension.lowercased()) && !done.contains($0) }.sorted()
var found = 0
for name in names {
    autoreleasepool {
        let url = inbox.appendingPathComponent(name) as CFURL
        let opts = [kCGImageSourceCreateThumbnailFromImageAlways: true,
                    kCGImageSourceCreateThumbnailWithTransform: true,
                    kCGImageSourceThumbnailMaxPixelSize: 1024] as CFDictionary
        guard let s = CGImageSourceCreateWithURL(url, nil),
              let img = CGImageSourceCreateThumbnailAtIndex(s, 0, opts) else { return }  // retried next run
        let req = VNRecognizeAnimalsRequest()
        guard (try? VNImageRequestHandler(cgImage: img).perform([req])) != nil else { return }
        let conf = (req.results ?? []).flatMap { $0.labels }.filter { $0.identifier == "Dog" }.map { $0.confidence }.max() ?? 0
        if conf > 0 { found += 1 }
        handle.write("\(name)\t\(String(format: "%.2f", conf))\n".data(using: .utf8)!)
    }
}
print("checked \(names.count), dogs in \(found)")
