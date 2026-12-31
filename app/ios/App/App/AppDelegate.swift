import UIKit
import Capacitor
import AVFoundation
import WebKit

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Game sound plays whatever the side switch says, and alongside the player's own music if they have some on.
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [.mixWithOthers])
        try? AVAudioSession.sharedInstance().setActive(true)
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        VHSound.shared.wake()
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ application: UIApplication,
                     configurationForConnecting connectingSceneSession: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: "Default Configuration",
                                          sessionRole: connectingSceneSession.role)
        config.delegateClass = SceneDelegate.self
        return config
    }
}

// Sound effects, played by the phone itself instead of the web page (John, 1 Jan 2027: "still no sound fx"). The game posts
// { a: "play", f: "world/hit1", v: 0.8 } to the "vhsnd" handler. Files are the same recordings the web version uses, in public/g3d/assets.
class VHSound: NSObject, WKScriptMessageHandler {
    static let shared = VHSound()
    weak var web: WKWebView?
    private let q = DispatchQueue(label: "vh.sound", qos: .userInteractive)
    private var pool: [String: [AVAudioPlayer]] = [:]
    private var loops: [String: AVAudioPlayer] = [:]
    private var bad = 0, played = 0

    private func session() {
        let s = AVAudioSession.sharedInstance()
        if s.category != .playback { try? s.setCategory(.playback, mode: .default, options: [.mixWithOthers]) }
        try? s.setActive(true)
    }
    func wake() { q.async { self.session(); for p in self.loops.values where !p.isPlaying { p.play() } } }

    private func make(_ f: String) -> AVAudioPlayer? {
        let u = Bundle.main.bundleURL.appendingPathComponent("public/g3d/assets/" + f + ".mp3")
        guard let p = try? AVAudioPlayer(contentsOf: u) else { bad += 1; return nil }
        p.prepareToPlay(); return p
    }
    private func spare(_ f: String) -> AVAudioPlayer? {
        var l = pool[f] ?? []
        if let p = l.first(where: { !$0.isPlaying }) { p.currentTime = 0; return p }
        if l.count >= 4 { let p = l.removeFirst(); p.stop(); p.currentTime = 0; l.append(p); pool[f] = l; return p }
        guard let p = make(f) else { return nil }
        l.append(p); pool[f] = l; return p
    }
    private func start(_ p: AVAudioPlayer, _ wait: Double) {
        let ok = wait > 0.01 ? p.play(atTime: p.deviceCurrentTime + wait) : p.play()
        if !ok { session(); _ = p.play() }
        played += 1
    }

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let b = m.body as? [String: Any], let a = b["a"] as? String else { return }
        let num = { (k: String, d: Double) -> Double in (b[k] as? NSNumber)?.doubleValue ?? d }
        let f = b["f"] as? String ?? "", id = b["id"] as? String ?? "", v = Float(max(0, min(1, num("v", 1)))), pan = Float(max(-1, min(1, num("p", 0)))), wait = num("w", 0), at = num("s", 0)
        q.async {
            switch a {
            case "play":
                guard let p = self.spare(f) else { return }
                p.volume = v; p.pan = pan; self.start(p, wait)
            case "loop":
                if let p = self.loops[id] { p.setVolume(v, fadeDuration: num("t", 0.7)); if !p.isPlaying { p.play() }; return }
                guard let p = self.make(f) else { return }
                p.numberOfLoops = -1; p.volume = 0; p.currentTime = at.truncatingRemainder(dividingBy: max(0.1, p.duration)); self.loops[id] = p; self.start(p, 0); p.setVolume(v, fadeDuration: 0.8)
            case "stop":
                if let p = self.loops.removeValue(forKey: id) { p.setVolume(0, fadeDuration: 0.3); self.q.asyncAfter(deadline: .now() + 0.5) { p.stop() } }
            case "quiet":
                for p in self.loops.values { p.stop() }; self.loops = [:]; for l in self.pool.values { for p in l { p.stop() } }
            case "warm":
                for n in (b["l"] as? [String] ?? []) where self.pool[n] == nil { if let p = self.make(n) { self.pool[n] = [p] } }
            case "test":
                self.session()
                guard let p = self.spare("world/thunder1") else { self.tell(["ok": false, "why": "the sound files are missing"]); return }
                p.isMeteringEnabled = true; p.volume = 1; p.pan = 0; self.start(p, 0)
                var top: Float = -160
                for i in 1...8 { self.q.asyncAfter(deadline: .now() + Double(i) * 0.1) { p.updateMeters(); top = max(top, p.peakPower(forChannel: 0))
                    if i == 8 { let s = AVAudioSession.sharedInstance(); self.tell(["ok": p.isPlaying, "peak": Int(top), "volume": Int(s.outputVolume * 100), "route": s.currentRoute.outputs.map { $0.portName }.joined(separator: ", "), "cat": s.category.rawValue, "played": self.played, "bad": self.bad]) } } }
            default: break
            }
        }
    }
    private func tell(_ d: [String: Any]) {
        guard let j = try? JSONSerialization.data(withJSONObject: d), let t = String(data: j, encoding: .utf8) else { return }
        DispatchQueue.main.async { self.web?.evaluateJavaScript("window.__vhNatTold && window.__vhNatTold(" + t + ")", completionHandler: nil) }
    }
}

// the game's window, with the phone's own sound player wired in before the page loads
class VHViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        VHSound.shared.web = webView
        webView?.configuration.userContentController.add(VHSound.shared, name: "vhsnd")
        #if DEBUG
        // the build check opens the game in a simulator and reads what the sound player says (.github/workflows/ios-check.yml)
        if ProcessInfo.processInfo.arguments.contains("-vhsoundtest") {
            let js = """
            (function(){ var o={nat:!!window.VHNAT,mus:window.__mus&&window.__mus()}; window.__vhT0=[]; try{ window.VHSND.test(function(t){window.__vhT0.push(t)}); }catch(e){ o.err=String(e) }
              var ac=window.__vhAC&&window.__vhAC(); o.t=ac?ac.currentTime:-1; window.__vhO=o; return JSON.stringify(o); })()
            """
            DispatchQueue.main.asyncAfter(deadline: .now() + 45) { self.webView?.evaluateJavaScript(js) { r, e in print("VHSOUND start", r ?? "nil", e.map { String(describing: $0) } ?? "") } }
            DispatchQueue.main.asyncAfter(deadline: .now() + 52) { self.webView?.evaluateJavaScript("JSON.stringify({said:window.__vhT0,mus:window.__mus&&window.__mus(),t:window.__vhAC&&window.__vhAC()?window.__vhAC().currentTime:-1,log:window.VHSND.log})") { r, e in print("VHSOUND end", r ?? "nil", e.map { String(describing: $0) } ?? "") } }
        }
        #endif
    }
}
