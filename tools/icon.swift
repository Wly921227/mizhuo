import Cocoa
for size in [16,32,128,256,512] {
 for scale in [1,2] {
  let n = size * scale
  let bitmap = NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:n,pixelsHigh:n,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep:bitmap)
  let ctx = NSGraphicsContext.current!.cgContext
  let s = CGFloat(n)/48
  ctx.translateBy(x:4*s,y:44*s)
  ctx.scaleBy(x:s,y:-s)
  ctx.setFillColor(CGColor(srgbRed:65/255,green:105/255,blue:237/255,alpha:1))
  ctx.addPath(CGPath(roundedRect:CGRect(x:0,y:0,width:40,height:40),cornerWidth:12,cornerHeight:12,transform:nil))
  ctx.fillPath()
  ctx.setStrokeColor(NSColor.white.cgColor)
  ctx.setLineWidth(3.6)
  ctx.setLineJoin(.round)
  ctx.setLineCap(.round)
  ctx.addLines(between:[CGPoint(x:9,y:28),CGPoint(x:9,y:13),CGPoint(x:20,y:22),CGPoint(x:31,y:13),CGPoint(x:31,y:28)])
  ctx.move(to:CGPoint(x:20,y:8))
  ctx.addLine(to:CGPoint(x:20,y:14))
  ctx.strokePath()
  NSGraphicsContext.current = nil
  let name = "build/Mizhuo.iconset/icon_\(size)x\(size)" + (scale == 2 ? "@2x" : "") + ".png"
  try bitmap.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:name))
 }
}
func chunk(_ tag: String, _ content: Data) -> Data {
  var length = UInt32(content.count + 8).bigEndian
  return Data(tag.utf8) + Data(bytes: &length, count: 4) + content
}
var icons = Data()
for (size, tags) in zip([16,32,128,256,512], [["icp4","ic11"],["icp5","ic12"],["ic07","ic13"],["ic08","ic14"],["ic09","ic10"]]) {
  for (tag, suffix) in zip(tags, ["","@2x"]) {
    let path = "build/Mizhuo.iconset/icon_\(size)x\(size)\(suffix).png"
    icons.append(chunk(tag, try Data(contentsOf: URL(fileURLWithPath: path))))
  }
}
try chunk("icns", icons).write(to: URL(fileURLWithPath: "build/AppIcon.icns"))
