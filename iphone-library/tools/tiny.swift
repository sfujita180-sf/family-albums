import Foundation
import ImageIO
import CoreGraphics

// stdin: image paths. stdout: path and a 32x32 grayscale fingerprint.
while let path = readLine() {
    autoreleasepool {
        let opts = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true,
                    kCGImageSourceThumbnailMaxPixelSize: 256] as CFDictionary
        guard let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil),
              let img = CGImageSourceCreateThumbnailAtIndex(s, 0, opts) else { return }
        var px = [UInt8](repeating: 0, count: 1024)
        px.withUnsafeMutableBytes { b in
            CGContext(data: b.baseAddress, width: 32, height: 32, bitsPerComponent: 8, bytesPerRow: 32,
                      space: CGColorSpaceCreateDeviceGray(), bitmapInfo: 0)!.draw(img, in: CGRect(x: 0, y: 0, width: 32, height: 32))
        }
        print("\(path)\t\(img.width)x\(img.height)\t\(px.map { String(format: "%02x", $0) }.joined())")
    }
}
