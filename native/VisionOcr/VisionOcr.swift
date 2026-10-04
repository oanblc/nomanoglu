import Foundation
import Vision
import UIKit
import React

@objc(VisionOcr)
class VisionOcr: NSObject {

  @objc
  static func requiresMainQueueSetup() -> Bool {
    return false
  }

  @objc(recognize:resolver:rejecter:)
  func recognize(_ uri: String,
                 resolver resolve: @escaping RCTPromiseResolveBlock,
                 rejecter reject: @escaping RCTPromiseRejectBlock) {
    var path = uri
    if path.hasPrefix("file://") {
      path = String(path.dropFirst("file://".count))
    }
    guard let image = UIImage(contentsOfFile: path), let cg = image.cgImage else {
      resolve(["text": ""])
      return
    }

    let request = VNRecognizeTextRequest { (req, err) in
      if let err = err {
        reject("VISION_ERR", err.localizedDescription, err)
        return
      }
      let observations = req.results as? [VNRecognizedTextObservation] ?? []
      let lines = observations.compactMap { $0.topCandidates(1).first?.string }
      resolve(["text": lines.joined(separator: "\n")])
    }
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = false

    let handler = VNImageRequestHandler(cgImage: cg, orientation: .up, options: [:])
    DispatchQueue.global(qos: .userInitiated).async {
      do {
        try handler.perform([request])
      } catch {
        reject("VISION_ERR", error.localizedDescription, error)
      }
    }
  }
}
