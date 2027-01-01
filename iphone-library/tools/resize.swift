import Foundation
import ImageIO
import UniformTypeIdentifiers

// stdin lines: input<TAB>output<TAB>maxpixels. Writes a fresh JPEG carrying no EXIF/GPS.
while let line = readLine() {
    let p = line.split(separator: "\t").map(String.init)
    autoreleasepool {
        let opts = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true,
                    kCGImageSourceThumbnailMaxPixelSize: Int(p[2])!] as CFDictionary
        guard let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: p[0]) as CFURL, nil),
              let img = CGImageSourceCreateThumbnailAtIndex(s, 0, opts),
              let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: p[1]) as CFURL, UTType.jpeg.identifier as CFString, 1, nil)
        else { print("FAILED \(p[0])"); return }
        CGImageDestinationAddImage(d, img, [kCGImageDestinationLossyCompressionQuality: 0.82] as CFDictionary)
        if !CGImageDestinationFinalize(d) { print("FAILED \(p[0])") }
    }
}
