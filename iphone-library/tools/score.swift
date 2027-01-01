import Foundation
import Vision
import ImageIO

// stdin: image paths. stdout: path, score, distance to the previous image. Runs on this Mac only.
var prev: VNFeaturePrintObservation?
while let path = readLine() {
    autoreleasepool {
        let opts = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true,
                    kCGImageSourceThumbnailMaxPixelSize: 1600] as CFDictionary
        guard let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil),
              let img = CGImageSourceCreateThumbnailAtIndex(s, 0, opts) else { print("\(path)\t0\t9"); return }
        let look = VNCalculateImageAestheticsScoresRequest(), face = VNDetectFaceCaptureQualityRequest(), fp = VNGenerateImageFeaturePrintRequest()
        try? VNImageRequestHandler(cgImage: img).perform([look, face, fp])
        var score = Double(look.results?.first?.overallScore ?? 0)
        let q = (face.results ?? []).compactMap { $0.faceCaptureQuality }
        if !q.isEmpty { score += Double(q.reduce(0, +)) / Double(q.count) }
        var dist: Float = 9
        let cur = fp.results?.first as? VNFeaturePrintObservation
        if let a = prev, let b = cur { try? a.computeDistance(&dist, to: b) }
        prev = cur
        print("\(path)\t\(score)\t\(dist)")
    }
}
