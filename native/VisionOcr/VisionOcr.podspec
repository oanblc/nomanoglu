Pod::Spec.new do |s|
  s.name         = "VisionOcr"
  s.version      = "1.0.0"
  s.summary      = "Apple Vision OCR native module"
  s.description  = "On-device text recognition using Apple Vision framework."
  s.homepage     = "https://example.com/visionocr"
  s.license      = { :type => "MIT" }
  s.author       = { "dev" => "dev@example.com" }
  s.platform     = :ios, "15.1"
  s.source       = { :git => "" }
  s.source_files = "*.{h,m,mm,swift}"
  s.frameworks   = "Vision"
  s.dependency "React-Core"
end
