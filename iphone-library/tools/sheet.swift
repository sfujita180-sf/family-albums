import Foundation
import AppKit
import ImageIO

// usage: sheet <list.txt> <outdir> : 5x4 contact sheets labelled with the list line number
let args = CommandLine.arguments
let files = try! String(contentsOfFile: args[1], encoding: .utf8).split(separator: "\n").map(String.init)
let cols = 5, rows = 4, cell = 320
for (n, start) in stride(from: 0, to: files.count, by: cols * rows).enumerated() {
    autoreleasepool {
        let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: cols * cell, pixelsHigh: rows * cell, bitsPerSample: 8,
            samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
        NSColor.white.setFill(); NSRect(x: 0, y: 0, width: cols * cell, height: rows * cell).fill()
        for i in start..<min(start + cols * rows, files.count) {
            let k = i - start, x = (k % cols) * cell, y = (rows - 1 - k / cols) * cell
            let opts = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true,
                        kCGImageSourceThumbnailMaxPixelSize: cell - 6] as CFDictionary
            if let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: files[i]) as CFURL, nil),
               let img = CGImageSourceCreateThumbnailAtIndex(s, 0, opts) {
                let w = CGFloat(img.width), h = CGFloat(img.height)
                NSGraphicsContext.current!.cgContext.draw(img, in: CGRect(x: CGFloat(x) + (CGFloat(cell) - w) / 2, y: CGFloat(y) + (CGFloat(cell) - h) / 2, width: w, height: h))
            }
            " \(i + 1) ".draw(at: NSPoint(x: x + 4, y: y + cell - 28), withAttributes: [.font: NSFont.boldSystemFont(ofSize: 20), .foregroundColor: NSColor.white, .backgroundColor: NSColor.black])
        }
        try! rep.representation(using: .jpeg, properties: [.compressionFactor: 0.8])!
            .write(to: URL(fileURLWithPath: String(format: "%@/sheet%03d.jpg", args[2], n + 1)))
    }
}
