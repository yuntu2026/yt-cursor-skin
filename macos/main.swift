import AppKit
import UniformTypeIdentifiers

struct Scheme: Decodable {
    struct Cursor:Decodable {let label:String;let frames:[String];let hots:[[Int]];let rate:Int}
    let data:[Cursor]
}
enum ImportError:Error {case format}
func readImage(_ data:Data)throws->NSImage {
    guard data.starts(with:[137,80,78,71,13,10,26,10]),let bitmap=NSBitmapImageRep(data:data),
          bitmap.pixelsWide<=4096,bitmap.pixelsHigh<=4096,bitmap.pixelsHigh>0,bitmap.pixelsWide>0 else {throw ImportError.format}
    let canvas=NSImage(size:NSSize(width:96,height:96))
    canvas.lockFocus()
    let scale=96/CGFloat(max(bitmap.pixelsWide,bitmap.pixelsHigh))
    bitmap.draw(in:NSRect(x:0,y:96-CGFloat(bitmap.pixelsHigh)*scale,width:CGFloat(bitmap.pixelsWide)*scale,height:CGFloat(bitmap.pixelsHigh)*scale))
    canvas.unlockFocus()
    canvas.size=NSSize(width:48,height:48)
    return canvas
}
func png(_ image:NSImage,_ width:Int)->Data {
    let b=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:width,pixelsHigh:width,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
    NSGraphicsContext.saveGraphicsState();NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:b)
    image.draw(in:NSRect(x:0,y:0,width:width,height:width))
    NSGraphicsContext.restoreGraphicsState()
    return b.representation(using:.png,properties:[:])!
}
class Board:NSView {
    override var isFlipped:Bool{true}
    var images=[NSImage](),spot=NSPoint.zero
    var index=0
    var edit=NSRect(x:0,y:0,width:260,height:260)
    var sample=NSRect(x:282,y:0,width:310,height:260)
    override func resetCursorRects(){
        addCursorRect(edit,cursor:.crosshair)
        if !images.isEmpty{addCursorRect(sample,cursor:NSCursor(image:images[index],hotSpot:spot))}
    }
    override func draw(_ dirtyRect:NSRect){
        for area in [edit,sample]{
            NSColor(calibratedWhite:0.93,alpha:1).setFill()
            NSBezierPath(roundedRect:area,xRadius:16,yRadius:16).fill()
        }
        guard !images.isEmpty else{return}
        images[index].draw(in:edit,from:.zero,operation:.sourceOver,fraction:1,respectFlipped:true,hints:nil)
        let x=spot.x*260/48,y=spot.y*260/48
        NSColor.systemRed.setStroke()
        let ring=NSBezierPath(ovalIn:NSRect(x:x-5,y:y-5,width:10,height:10));ring.lineWidth=2;ring.stroke()
        for j in 0...2 {for i in 0...3 {
            NSColor.systemTeal.setStroke()
            NSBezierPath(ovalIn:NSRect(x:320+i*70,y:44+j*72,width:26,height:26)).stroke()
        }}
    }
    func refresh(){needsDisplay=true;window?.invalidateCursorRects(for:self)}
    override func mouseDown(with e:NSEvent) {
        let p=convert(e.locationInWindow,from:nil)
        if edit.contains(p){spot=NSPoint(x:floor(p.x*48/260),y:floor(p.y*48/260));refresh()}
    }
}
let board=Board(frame:NSRect(x:32,y:105,width:592,height:260))
let choice=NSPopUpButton(frame:NSRect(x:32,y:388,width:185,height:30))
let msg=NSTextField(wrappingLabelWithString:"")
let win=NSWindow(contentRect:NSRect(x:0,y:0,width:656,height:520),styleMask:[.titled,.closable,.miniaturizable],backing:.buffered,defer:false)
class Studio:NSObject,NSApplicationDelegate {
    var entries=[Scheme.Cursor]()
    var timer:Timer?
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool{true}
    func load(_ url:URL)throws{
        guard let n=try url.resourceValues(forKeys:[.fileSizeKey]).fileSize,n<64*1024*1024 else{throw ImportError.format}
        let data=try Data(contentsOf:url)
        var next=[Scheme.Cursor]()
        if url.pathExtension.lowercased()=="png"{
            _=try readImage(data)
            next=[.init(label:"自定义箭头",frames:[data.base64EncodedString()],hots:[[0,0],[0,0]],rate:0)]
        }else{
            // Read JSON only. Never execute code in an imported HTML document.
            guard let text=String(data:data,encoding:.utf8),let start=text.range(of:"const schemes=")?.upperBound,
                  let line=text[start...].split(separator:"\n").first,let end=line.lastIndex(of:";") else{throw ImportError.format}
            next=try JSONDecoder().decode([Scheme].self,from:Data(line[..<end].utf8)).first?.data ?? []
        }
        guard (1...15).contains(next.count) else{throw ImportError.format}
        entries=next;choice.removeAllItems();choice.addItems(withTitles:entries.map{$0.label})
        choice.selectItem(at:0);show()
    }
    @objc func show(){
        timer?.invalidate()
        guard entries.indices.contains(choice.indexOfSelectedItem) else{return}
        let e=entries[choice.indexOfSelectedItem]
        do{
            guard (1...64).contains(e.frames.count),e.hots.count>1,e.hots[1].count==2,e.hots[1].allSatisfy({(0..<48).contains($0)}) else{throw ImportError.format}
            board.images=try e.frames.map{guard let d=Data(base64Encoded:$0) else{throw ImportError.format};return try readImage(d)}
            board.spot=NSPoint(x:e.hots[1][0],y:e.hots[1][1]);board.index=0;board.refresh()
            if board.images.count>1 {
                timer=Timer.scheduledTimer(withTimeInterval:max(0.05,Double(e.rate)/60),repeats:true){_ in
                    board.index=(board.index+1)%board.images.count;board.refresh()
                }
            }
            msg.stringValue="左侧点击设置热点，右侧移动鼠标试用。导出用当前第一帧替换箭头，其他系统指针保持不变。"
        }catch{board.images=[];board.refresh();msg.stringValue="无法读取这枚指针，请检查图片和热点。"}
    }
    @objc func pick(){
        let p=NSOpenPanel();p.allowedContentTypes=[.png,.html]
        if p.runModal() == .OK,let url=p.url{
            do{try load(url)}catch{msg.stringValue="请选择透明 PNG 或角色光标工坊生成的光标试用 HTML。"}
        }
    }
    @objc func make(){NSWorkspace.shared.open(Bundle.main.url(forResource:"studio",withExtension:"html")!)}
    func cape()throws->Data {
        guard let arrow=board.images.first else{throw ImportError.format}
        let cursor:[String:Any]=["FrameCount":1,"FrameDuration":1.0,"HotSpotX":board.spot.x,"HotSpotY":board.spot.y,"PointsHigh":48.0,"PointsWide":48.0,"Representations":[png(arrow,48),png(arrow,96)]]
        let data:[String:Any]=["Author":"Yuntu Tech","CapeName":"YT Arrow","CapeVersion":1.0,"Cloud":false,"HiDPI":true,"Identifier":"cn.yuntuagi.arrow."+UUID().uuidString,"MinimumVersion":2.0,"Version":2.0,"Cursors":["com.apple.coregraphics.Arrow":cursor]]
        return try PropertyListSerialization.data(fromPropertyList:data,format:.xml,options:0)
    }
    @objc func save(){
        guard !board.images.isEmpty else{msg.stringValue="请先导入光标。";return}
        let panel=NSSavePanel();panel.nameFieldStringValue="YT-Arrow.cape"
        if panel.runModal() == .OK,let url=panel.url{
            do{try cape().write(to:url,options:.atomic);msg.stringValue="已导出单枚静态箭头。可用第三方 Mousecape 试用。尚未修改系统光标。"}catch{msg.stringValue="导出失败，请换一个目录。"}
        }
    }
}
let app=NSApplication.shared,studio=Studio();app.delegate=studio;app.setActivationPolicy(.regular)
let content=win.contentView!;win.title="YT 角色光标工坊";win.isReleasedWhenClosed=false
let heading=NSTextField(labelWithString:"试试你的新光标");heading.font = .systemFont(ofSize:26,weight:.semibold)
heading.frame=NSRect(x:32,y:448,width:500,height:42)
msg.frame=NSRect(x:32,y:22,width:592,height:62);msg.font = .systemFont(ofSize:14)
msg.stringValue="打开一张透明 PNG，或在离线工坊里制图，下载试用页再导入。试用只在本窗口内生效。"
choice.target=studio;choice.action=#selector(Studio.show)
for v in [heading,msg,choice,board] as [NSView]{content.addSubview(v)}
for (i,pair) in [("离线工坊",#selector(Studio.make)),("导入图片或试用页",#selector(Studio.pick)),("导出 .cape",#selector(Studio.save))].enumerated(){
    let btn=NSButton(title:pair.0,target:studio,action:pair.1);btn.frame=NSRect(x:[221,327,500][i],y:388,width:[106,173,124][i],height:32);content.addSubview(btn)
}
if CommandLine.arguments.contains("--check"){
    try studio.load(URL(fileURLWithPath:CommandLine.arguments[2]))
    try studio.cape().write(to:URL(fileURLWithPath:CommandLine.arguments[3]))
    print(choice.numberOfItems)
    exit(0)
}
win.center();win.makeKeyAndOrderFront(nil);app.activate(ignoringOtherApps:true)
if CommandLine.arguments.contains("--smoke"){DispatchQueue.main.asyncAfter(deadline:.now()+1){precondition(win.isVisible);app.terminate(nil)}}
app.run()
