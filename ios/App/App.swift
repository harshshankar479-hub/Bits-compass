import CoreLocation
import SafariServices
import UIKit
import WebKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate {}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = MapViewController()
        window.makeKeyAndVisible()
        self.window = window
    }
}

/// Serves the campus maps stored inside the app, so nothing has to be downloaded.
final class BundledFiles: NSObject, WKURLSchemeHandler {
    private let types = ["html": "text/html", "js": "text/javascript", "css": "text/css", "json": "application/json",
                         "png": "image/png", "woff2": "font/woff2", "svg": "image/svg+xml", "txt": "text/plain"]
    private let root = Bundle.main.url(forResource: "www", withExtension: nil)!.standardizedFileURL

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        let path = url.path.isEmpty || url.path == "/" ? "/index.html" : url.path
        let file = root.appendingPathComponent(path).standardizedFileURL
        let data = file.path.hasPrefix(root.path + "/") ? try? Data(contentsOf: file) : nil
        let headers = ["Content-Type": types[file.pathExtension] ?? "application/octet-stream",
                       "Content-Length": String(data?.count ?? 0), "Cache-Control": "no-cache"]
        task.didReceive(HTTPURLResponse(url: url, statusCode: data == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
        task.didReceive(data ?? Data())
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

/// Passes messages on without keeping the screen alive.
private final class Relay: NSObject, WKScriptMessageHandler {
    weak var target: MapViewController?
    init(_ target: MapViewController) { self.target = target }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        if let body = message.body as? [String: Any] { target?.receive(body) }
    }
}

final class MapViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, CLLocationManagerDelegate {
    private var web: WKWebView!
    private let location = CLLocationManager()
    private let haptics = UINotificationFeedbackGenerator()
    private var tracking = false

    /// Gives the map the phone's own location, compass, vibration and share sheet.
    private let bridge = """
    (()=>{const send=m=>webkit.messageHandlers.app.postMessage(m),watch=new Map();let id=0;
    const add=(ok,no,once)=>{watch.set(++id,{ok,no,once});send({do:'track'});return id};
    const drop=n=>{watch.delete(n);if(!watch.size)send({do:'rest'})};
    const geo={watchPosition:(ok,no)=>add(ok,no,false),getCurrentPosition:(ok,no)=>{add(ok,no,true)},clearWatch:drop};
    Object.defineProperty(navigator,'geolocation',{value:geo,configurable:true});
    window.nativeApp={share:u=>send({do:'share',url:u}),buzz:()=>send({do:'buzz'}),
      at:(latitude,longitude,accuracy)=>{for(const[n,w]of[...watch]){if(w.once)drop(n);w.ok({coords:{latitude,longitude,accuracy},timestamp:Date.now()})}},
      fail:code=>{for(const[n,w]of[...watch]){if(w.once)drop(n);w.no?.({code,message:''})}},
      turn:h=>dispatchEvent(Object.assign(new Event('deviceorientation'),{webkitCompassHeading:h}))}})();
    """

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "Sign")
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundledFiles(), forURLScheme: "campus")
        config.applicationNameForUserAgent = "CampusCompass/1.0 (https://bits-compass.vercel.app)"
        config.userContentController.add(Relay(self), name: "app")
        config.userContentController.addUserScript(WKUserScript(source: bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        web = WKWebView(frame: view.bounds, configuration: config)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.isScrollEnabled = false
        web.isOpaque = false
        web.backgroundColor = .clear
        web.navigationDelegate = self
        web.uiDelegate = self
        view.addSubview(web)
        location.delegate = self
        location.desiredAccuracy = kCLLocationAccuracyBest
        location.headingFilter = 2
        var start = "campus://app/"
        #if DEBUG
        if let i = CommandLine.arguments.firstIndex(of: "-open"), i + 1 < CommandLine.arguments.count { start += CommandLine.arguments[i + 1] }
        #endif
        web.load(URLRequest(url: URL(string: start)!))
    }

    // MARK: requests from the map
    fileprivate func receive(_ body: [String: Any]) {
        switch body["do"] as? String {
        case "track":
            tracking = true
            UIApplication.shared.isIdleTimerDisabled = true
            permission(location.authorizationStatus)
        case "rest":
            tracking = false
            UIApplication.shared.isIdleTimerDisabled = false
            location.stopUpdatingLocation()
            location.stopUpdatingHeading()
        case "buzz": haptics.notificationOccurred(.success)
        case "share":
            guard let text = body["url"] as? String, let url = URL(string: text) else { return }
            let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = view
            sheet.popoverPresentationController?.sourceRect = CGRect(x: 200, y: view.bounds.midY, width: 1, height: 1)
            present(sheet, animated: true)
        default: break
        }
    }

    // MARK: location and compass
    private func permission(_ status: CLAuthorizationStatus) {
        guard tracking else { return }
        switch status {
        case .notDetermined: location.requestWhenInUseAuthorization()
        case .denied, .restricted: run("nativeApp.fail(1)")
        default: location.startUpdatingLocation(); location.startUpdatingHeading()
        }
    }
    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) { permission(manager.authorizationStatus) }
    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let p = locations.last, p.horizontalAccuracy >= 0 else { return }
        run("nativeApp.at(\(p.coordinate.latitude),\(p.coordinate.longitude),\(p.horizontalAccuracy))")
    }
    func locationManager(_ manager: CLLocationManager, didUpdateHeading heading: CLHeading) {
        guard heading.headingAccuracy >= 0 else { return }
        run("nativeApp.turn(\(heading.trueHeading >= 0 ? heading.trueHeading : heading.magneticHeading))")
    }
    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        if (error as? CLError)?.code != .locationUnknown { run("nativeApp.fail(2)") }
    }
    private func run(_ script: String) { web.evaluateJavaScript(script + ";0", completionHandler: nil) }

    // MARK: links that leave the app
    private func openOutside(_ url: URL) {
        if ["http", "https"].contains(url.scheme ?? "") { present(SFSafariViewController(url: url), animated: true) }
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, url.scheme != "campus", action.targetFrame?.isMainFrame != false else { return decisionHandler(.allow) }
        if url.scheme == "about" { return decisionHandler(.allow) }
        decisionHandler(.cancel)
        openOutside(url)
    }
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url { openOutside(url) }
        return nil
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }
}
