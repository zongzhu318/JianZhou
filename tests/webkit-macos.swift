import AppKit
import WebKit

// Exercise the installed system WebKit independently of Chromium's rendering path.
final class Smoke: NSObject, WKNavigationDelegate {
    let app = NSApplication.shared
    let web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 850))
    lazy var window = NSWindow(contentRect: web.frame, styleMask: [.borderless], backing: .buffered, defer: false)
    var deadline: Date = Date()
    let lessons = ["A-02", "D-11", "C-02", "C-30", "B-11"]
    var index = 0

    func run(_ url: URL) {
        app.setActivationPolicy(.accessory)
        window.contentView = web
        window.orderBack(nil)
        web.navigationDelegate = self
        deadline = Date().addingTimeInterval(40)
        web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        poll()
        app.run()
    }
    func poll() {
        guard Date() < deadline else { print("WebKit timeout at", lessons[index]); exit(1) }
        let id = lessons[index]
        let ready = """
        document.querySelector('.lesson-head .code')?.textContent === '\(id)' &&
        !!document.querySelector('.stage canvas[data-ready="true"], .case-card') &&
        !!document.querySelector('.read-card dd, .case-card .slots')
        """
        web.evaluateJavaScript(ready) { [self] value, _ in
            if value as? Bool == true {
                print("WKWebView", id, "PASS")
                index += 1
                if index == lessons.count { exit(0) }
                web.evaluateJavaScript("location.hash='work/" + lessons[index] + "'", completionHandler: nil)
            } else if index == 0 {
                web.evaluateJavaScript("location.hash='work/A-02'", completionHandler: nil)
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { self.poll() }
        }
    }
}
guard CommandLine.arguments.count == 2 else { print("Expected offline HTML path"); exit(2) }
Smoke().run(URL(fileURLWithPath: CommandLine.arguments[1]).standardizedFileURL)
