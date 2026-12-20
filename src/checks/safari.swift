// Use: python3 -m http.server 4319 --bind 127.0.0.1   (in the ai-accountant-demo folder, stop it after)
//      xcrun swiftc -O src/checks/safari.swift -o /tmp/safari-test && /tmp/safari-test http://127.0.0.1:4319/ "$PWD/AI Accountant Demo.html" /tmp
// Runs the button test inside the Safari engine (WebKit), in a window nobody sees, and takes pictures.
import AppKit
import WebKit
setbuf(stdout, nil)
let app = NSApplication.shared; app.setActivationPolicy(.accessory)
final class Nav: NSObject, WKNavigationDelegate {
  var done: (() -> Void)?
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) { done?(); done = nil }
  func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { print("load failed", e); done?(); done = nil }
  func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { print("load failed", e); done?(); done = nil }
}
let base = CommandLine.arguments[1], file = CommandLine.arguments[2], out = CommandLine.arguments[3]
@MainActor func open(_ v: WKWebView, _ nav: Nav, _ go: @escaping () -> Void) async { await withCheckedContinuation { (c: CheckedContinuation<Void, Never>) in nav.done = { c.resume() }; go() } }
@MainActor func shot(_ v: WKWebView, _ name: String) async {
  let c = WKSnapshotConfiguration(); if let i = try? await v.takeSnapshot(configuration: c), let t = i.tiffRepresentation, let b = NSBitmapImageRep(data: t), let j = b.representation(using: .jpeg, properties: [.compressionFactor: 0.8]) { try? j.write(to: URL(fileURLWithPath: out + "/" + name + ".jpg")) }
}
@MainActor func work() async {
  for (w, h) in [(1280, 860), (700, 900), (390, 844), (330, 640)] {
    let cfg = WKWebViewConfiguration(); cfg.websiteDataStore = .nonPersistent()
    let box = NSRect(x: -6000, y: -6000, width: w, height: h), win = NSWindow(contentRect: box, styleMask: [.borderless], backing: .buffered, defer: false)
    let v = WKWebView(frame: NSRect(x: 0, y: 0, width: w, height: h), configuration: cfg), nav = Nav(); v.navigationDelegate = nav; win.contentView = v; win.orderBack(nil)
    await open(v, nav) { v.load(URLRequest(url: URL(string: base + "AI%20Accountant%20Demo.html#today")!)) }
    let agent = (try? await v.evaluateJavaScript("navigator.userAgent + ' | width ' + innerWidth")) ?? ""; if w == 1280 { print(agent) }
    _ = try? await v.evaluateJavaScript("window.__err = []; addEventListener('error', e => __err.push(e.message)); const s = document.createElement('script'); s.type = 'module'; s.textContent = \"import * as m from '/src/check-screens.js'; m.run({ max: 40 }).then(r => { window.__r = JSON.stringify({ checks: r.checks, failed: r.failed, different: (r.different || []).slice(0, 12) }); }, e => { window.__r = 'crash ' + (e && e.stack || e); });\"; document.head.append(s); 1")
    var r: String? = nil; for _ in 0..<600 { r = (try? await v.evaluateJavaScript("window.__r || ''")) as? String; if let x = r, !x.isEmpty { break }; try? await Task.sleep(nanoseconds: 200_000_000) }
    print(w, r ?? "no answer", "page errors:", (try? await v.evaluateJavaScript("JSON.stringify(__err)")) ?? "?")
    // the file itself, opened the way a double click does
    await open(v, nav) { v.loadFileURL(URL(fileURLWithPath: file), allowingReadAccessTo: URL(fileURLWithPath: file).deletingLastPathComponent()) }
    try? await Task.sleep(nanoseconds: 700_000_000); await shot(v, "safari-\(w)-today")
    for tab in ["bills", "sales", "ahead", "reports"] { _ = try? await v.evaluateJavaScript("document.querySelector('[data-do=tab][data-to=\(tab)]').click(); 1"); try? await Task.sleep(nanoseconds: 400_000_000); await shot(v, "safari-\(w)-\(tab)") }
    print(w, "from the file:", (try? await v.evaluateJavaScript("document.querySelector('h1')?.innerText + ' | wider than the screen: ' + (document.documentElement.scrollWidth > innerWidth)")) ?? "?")
    win.orderOut(nil)
  }
  exit(0)
}
Task { @MainActor in await work() }
DispatchQueue.main.asyncAfter(deadline: .now() + 400) { print("took too long"); exit(1) }
app.run()
