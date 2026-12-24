import Cocoa
import WebKit
// Nadelöhr für den Mac: zeigt die mitgelieferte App in einem eigenen Fenster.
final class Dateien: NSObject, WKURLSchemeHandler {
    let wurzel: URL; init(_ u: URL) { wurzel = u.standardizedFileURL }
    let art = ["html":"text/html","js":"text/javascript","css":"text/css","json":"application/json","webmanifest":"application/manifest+json","svg":"image/svg+xml","png":"image/png","webp":"image/webp","woff2":"font/woff2","txt":"text/plain"]
    func webView(_ w: WKWebView, start t: WKURLSchemeTask) {
        let u = t.request.url!; let p = u.path.isEmpty || u.path == "/" ? "/index.html" : u.path
        let f = wurzel.appendingPathComponent(p).standardizedFileURL
        guard f.path.hasPrefix(wurzel.path + "/"), let d = try? Data(contentsOf: f) else { t.didReceive(HTTPURLResponse(url: u, statusCode: 404, httpVersion: nil, headerFields: nil)!); t.didFinish(); return }
        t.didReceive(HTTPURLResponse(url: u, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": art[f.pathExtension] ?? "application/octet-stream", "Content-Length": "\(d.count)", "Access-Control-Allow-Origin": "app://nadeloehr"])!); t.didReceive(d); t.didFinish()
    }
    func webView(_ w: WKWebView, stop t: WKURLSchemeTask) {}
}
final class App: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate {
    var f: NSWindow!; var w: WKWebView!
    func applicationDidFinishLaunching(_ n: Notification) {
        let c = WKWebViewConfiguration(); c.setURLSchemeHandler(Dateien(Bundle.main.resourceURL!.appendingPathComponent("app")), forURLScheme: "app")
        w = WKWebView(frame: .zero, configuration: c); w.navigationDelegate = self; w.uiDelegate = self
        f = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1320, height: 840), styleMask: [.titled,.closable,.miniaturizable,.resizable], backing: .buffered, defer: false)
        f.title = "Nadelöhr"; f.minSize = NSSize(width: 380, height: 560); f.contentView = w; f.center(); f.setFrameAutosaveName("nadeloehr"); f.collectionBehavior = [.fullScreenPrimary]; f.makeKeyAndOrderFront(nil)
        w.load(URLRequest(url: URL(string: "app://nadeloehr/index.html")!)); menue(); NSApp.activate(ignoringOtherApps: true)
    }
    func menue() {
        let m = NSMenu(); func u(_ t: String) -> NSMenu { let i = NSMenuItem(); let s = NSMenu(title: t); i.submenu = s; m.addItem(i); return s }
        let a = u("Nadelöhr"); a.addItem(withTitle: "Nadelöhr ausblenden", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h"); a.addItem(withTitle: "Nadelöhr beenden", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let b = u("Bearbeiten"); b.addItem(withTitle: "Ausschneiden", action: #selector(NSText.cut(_:)), keyEquivalent: "x"); b.addItem(withTitle: "Kopieren", action: #selector(NSText.copy(_:)), keyEquivalent: "c"); b.addItem(withTitle: "Einsetzen", action: #selector(NSText.paste(_:)), keyEquivalent: "v"); b.addItem(withTitle: "Alles auswählen", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        let d = u("Darstellung"); d.addItem(withTitle: "Neu laden", action: #selector(WKWebView.reload(_:)), keyEquivalent: "r"); let v = d.addItem(withTitle: "Vollbild", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f"); v.keyEquivalentModifierMask = [.command,.control]
        let e = u("Fenster"); e.addItem(withTitle: "Schließen", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w"); e.addItem(withTitle: "Im Dock ablegen", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m"); NSApp.mainMenu = m
    }
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler h: @escaping (WKNavigationActionPolicy) -> Void) {
        if let u = a.request.url, u.scheme == "https", a.targetFrame?.isMainFrame ?? true { NSWorkspace.shared.open(u); h(.cancel) } else { h(.allow) }   // Links im Browser öffnen
    }
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? { if let u = a.request.url, u.scheme == "https" { NSWorkspace.shared.open(u) }; return nil }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }
    func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { true }
}
let app = NSApplication.shared; let d = App(); app.delegate = d; app.setActivationPolicy(.regular); app.run()
