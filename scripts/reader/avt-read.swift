// Reads PDFs and pictures on this Mac with Apple's PDFKit and Vision. Nothing is sent anywhere.
// Usage: avt-read pdf|image <file>. Prints JSON. Boxes run 0..1 from the top left.
import AppKit
import Foundation
import PDFKit
import Vision

struct Line: Encodable { let text: String; let confidence: Double; let box: [Double] }
struct Page: Encodable { let n: Int; let text: String; let method: String; let lines: [Line]? }
struct Output: Encodable { let totalPages: Int; let pages: [Page]; let paper: [[Double]]? }

let maxPages = 200
let maxOCRPages = 40

func fail(_ reason: String) -> Never {
  FileHandle.standardError.write(Data(reason.utf8))
  exit(1)
}

/// Text lines top to bottom. Pieces on the same row are joined left to right.
func recognise(_ image: CGImage) -> [Line] {
  let request = VNRecognizeTextRequest()
  request.recognitionLevel = .accurate
  // Correction would "fix" a child's wrong sum, so it is off.
  request.usesLanguageCorrection = false
  request.recognitionLanguages = ["en-US"]
  do { try VNImageRequestHandler(cgImage: image, options: [:]).perform([request]) } catch { fail("ocr-failed") }
  let found = (request.results ?? []).compactMap { o -> (String, Double, CGRect)? in
    guard let best = o.topCandidates(1).first else { return nil }
    return (best.string, Double(best.confidence), o.boundingBox)
  }.sorted { $0.2.midY > $1.2.midY }
  var rows: [[(String, Double, CGRect)]] = []
  for item in found {
    if let last = rows.last, let anchor = last.first, abs(anchor.2.midY - item.2.midY) < min(anchor.2.height, item.2.height) * 0.6 {
      rows[rows.count - 1].append(item)
    } else { rows.append([item]) }
  }
  return rows.map { row in
    let parts = row.sorted { $0.2.minX < $1.2.minX }
    let box = parts.dropFirst().reduce(parts[0].2) { $0.union($1.2) }
    return Line(text: parts.map { $0.0 }.joined(separator: " "), confidence: parts.map { $0.1 }.min() ?? 0,
                box: [box.minX, 1 - box.maxY, box.width, box.height].map { Double($0) })
  }
}

func paperCorners(_ image: CGImage) -> [[Double]]? {
  let request = VNDetectDocumentSegmentationRequest()
  do { try VNImageRequestHandler(cgImage: image, options: [:]).perform([request]) } catch { return nil }
  guard let found = request.results?.first, found.confidence > 0.6 else { return nil }
  return [found.topLeft, found.topRight, found.bottomRight, found.bottomLeft].map { [Double($0.x), Double(1 - $0.y)] }
}

func render(_ page: PDFPage) -> CGImage? {
  let bounds = page.bounds(for: .mediaBox)
  guard bounds.width > 0, bounds.height > 0 else { return nil }
  let scale = min(3.0, 2200.0 / max(bounds.width, bounds.height))
  let image = page.thumbnail(of: NSSize(width: bounds.width * scale, height: bounds.height * scale), for: .mediaBox)
  return image.cgImage(forProposedRect: nil, context: nil, hints: nil)
}

let arguments = CommandLine.arguments
guard arguments.count == 3 else { fail("usage") }
let url = URL(fileURLWithPath: arguments[2])
let output: Output

if arguments[1] == "pdf" {
  guard let document = PDFDocument(url: url) else { fail("unreadable") }
  if document.isLocked { fail("locked") }
  var pages: [Page] = []
  var ocr = 0
  for index in 0..<min(document.pageCount, maxPages) {
    guard let page = document.page(at: index) else { continue }
    let text = (page.string ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    if text.count >= 10 { pages.append(Page(n: index + 1, text: text, method: "text", lines: nil)); continue }
    if ocr < maxOCRPages, let image = render(page) {
      ocr += 1
      let read = recognise(image).filter { $0.confidence >= 0.3 }.map { $0.text }.joined(separator: "\n")
      pages.append(Page(n: index + 1, text: read, method: "ocr", lines: nil))
    } else { pages.append(Page(n: index + 1, text: text, method: "text", lines: nil)) }
  }
  output = Output(totalPages: document.pageCount, pages: pages, paper: nil)
} else {
  // Turned the way the camera meant, and no larger than needed.
  let options: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: 2600]
  guard let source = CGImageSourceCreateWithURL(url as CFURL, nil), let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { fail("unreadable") }
  let lines = recognise(image)
  output = Output(totalPages: 1, pages: [Page(n: 1, text: lines.map { $0.text }.joined(separator: "\n"), method: "ocr", lines: lines)], paper: paperCorners(image))
}

FileHandle.standardOutput.write(try! JSONEncoder().encode(output))
