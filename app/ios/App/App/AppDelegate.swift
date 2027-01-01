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
    // One mixer with a fixed set of voices, and the sounds themselves kept unpacked in memory (John, 1 Jan 2027: "sound fx don't work in the squad
    // missions"). It used to open a separate player for every file, a couple of hundred by the time you'd been somewhere new, and past some number the
    // phone stops starting them. Every recording is one channel at 44,100 a second.
    private let eng = AVAudioEngine()
    private let fmt = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 1)!
    private var nodes: [AVAudioPlayerNode] = [], until: [Double] = []
    private var free: [AVAudioPlayerNode] = []
    private struct Loop { let node: AVAudioPlayerNode; let f: String; var v: Float; var gen: Int }
    private var loops: [String: Loop] = [:]
    private var bufs: [String: AVAudioPCMBuffer] = [:], used: [String: Double] = [:], held = 0
    private var bad = 0, played = 0, lastTry = 0.0, built = false
    // the songs and the narrator come through here too, so everything the game plays goes the same way
    private var songs: [String: AVAudioPlayer] = [:]
    private var want: Set<String> = []
    private var voice: AVAudioPlayer?
    private var talking = false

    override init() {
        super.init()
        NotificationCenter.default.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: nil) { [weak self] n in
            if (n.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt) == AVAudioSession.InterruptionType.ended.rawValue { self?.wake() }
        }
        // headphones in or out, or a film on the page taking the sound over: the mixer stops and has to be started again
        NotificationCenter.default.addObserver(forName: .AVAudioEngineConfigurationChange, object: eng, queue: nil) { [weak self] _ in self?.q.async { self?.lastTry = 0; _ = self?.up() } }
    }
    private func now() -> Double { return ProcessInfo.processInfo.systemUptime }
    private func open(_ path: String) -> AVAudioPlayer? {
        guard let p = try? AVAudioPlayer(contentsOf: Bundle.main.bundleURL.appendingPathComponent("public/" + path + ".mp3")) else { bad += 1; return nil }
        p.prepareToPlay(); return p
    }

    private func session() {
        let s = AVAudioSession.sharedInstance()
        if s.category != .playback { try? s.setCategory(.playback, mode: .default, options: [.mixWithOthers]) }
        try? s.setActive(true)
    }
    // is the mixer running? If it isn't, start it, but never try more than twice a second
    private func up() -> Bool {
        if eng.isRunning { return true }
        if now() - lastTry < 0.5 { return false }
        lastTry = now()
        if !built {
            built = true
            for i in 0..<30 { let n = AVAudioPlayerNode(); eng.attach(n); eng.connect(n, to: eng.mainMixerNode, format: fmt); if i < 22 { nodes.append(n); until.append(0) } else { free.append(n) } }
        }
        session(); eng.prepare()
        do { try eng.start() } catch { bad += 1; return false }
        for l in loops.values { if let b = buffer(l.f) { l.node.stop(); l.node.scheduleBuffer(b, at: nil, options: [.loops]); l.node.volume = l.v; if eng.isRunning { l.node.play() } } }
        return eng.isRunning
    }
    func wake() { q.async { self.lastTry = 0; self.session(); _ = self.up(); for n in self.want { if let p = self.songs[n], !p.isPlaying, p.numberOfLoops != 0 || p.currentTime > 0 { p.play() } }; if self.talking, let v = self.voice, !v.isPlaying, v.currentTime > 0 { v.play() } } }

    // a sound, unpacked; the ones not heard for longest make way once 40 MB is held
    private func buffer(_ f: String) -> AVAudioPCMBuffer? {
        used[f] = now(); if let b = bufs[f] { return b }
        let u = Bundle.main.bundleURL.appendingPathComponent("public/g3d/assets/" + f + ".mp3")
        guard let file = try? AVAudioFile(forReading: u), file.length > 0, let b = AVAudioPCMBuffer(pcmFormat: file.processingFormat, frameCapacity: AVAudioFrameCount(file.length)), (try? file.read(into: b)) != nil, b.frameLength > 0, b.format.channelCount == 1, b.format.sampleRate == 44100 else { bad += 1; return nil }
        bufs[f] = b; held += Int(b.frameLength) * 4
        while held > 40_000_000, bufs.count > 1, let old = bufs.keys.filter({ k in k != f && !self.loops.values.contains { $0.f == k } }).min(by: { (used[$0] ?? 0) < (used[$1] ?? 0) }) { held -= Int(bufs[old]!.frameLength) * 4; bufs[old] = nil }
        return b
    }
    private func shot(_ f: String, _ v: Float, _ pan: Float) {
        guard let b = buffer(f), up() else { return }
        let t = now(); var k = 0; for i in 0..<nodes.count { if until[i] <= t { k = i; break }; if until[i] < until[k] { k = i } }
        let n = nodes[k]; if n.isPlaying { n.stop() }
        until[k] = t + Double(b.frameLength) / 44100 + 0.03; n.volume = v; n.pan = pan; n.scheduleBuffer(b, at: nil, options: [])
        if eng.isRunning { n.play(); played += 1 }
    }
    private func fade(_ id: String, _ to: Float, _ dur: Double, _ done: (() -> Void)? = nil) {
        guard var l = loops[id] else { return }
        l.gen += 1; l.v = to; loops[id] = l; let g = l.gen, from = l.node.volume, steps = max(1, Int(dur / 0.05))
        for i in 1...steps { q.asyncAfter(deadline: .now() + dur * Double(i) / Double(steps)) { guard let m = self.loops[id], m.gen == g else { return }; m.node.volume = from + (to - from) * Float(i) / Float(steps); if i == steps { done?() } } }
    }
    private func start(_ p: AVAudioPlayer, _ wait: Double) {
        let ok = wait > 0.01 ? p.play(atTime: p.deviceCurrentTime + wait) : p.play()
        if !ok { session(); _ = p.play() }
    }

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let b = m.body as? [String: Any], let a = b["a"] as? String else { return }
        let num = { (k: String, d: Double) -> Double in (b[k] as? NSNumber)?.doubleValue ?? d }
        let f = b["f"] as? String ?? "", id = b["id"] as? String ?? "", v = Float(max(0, min(1, num("v", 1)))), pan = Float(max(-1, min(1, num("p", 0)))), wait = num("w", 0), at = num("s", 0)
        q.async {
            switch a {
            case "play":
                if wait > 0.01 { self.q.asyncAfter(deadline: .now() + wait) { self.shot(f, v, pan) } } else { self.shot(f, v, pan) }
            case "loop":
                if self.loops[id] != nil { self.fade(id, v, num("t", 0.7)); return }
                guard let b = self.buffer(f), self.up(), let n = self.free.popLast() else { return }
                n.volume = 0; n.pan = 0; n.scheduleBuffer(b, at: nil, options: [.loops]); self.loops[id] = Loop(node: n, f: f, v: v, gen: 0)
                if self.eng.isRunning { n.play() }; self.fade(id, v, 0.8)
            case "stop":
                self.fade(id, 0, 0.3) { if let l = self.loops.removeValue(forKey: id) { l.node.stop(); self.free.append(l.node) } }
            case "quiet": self.hushAll()
            // the page has just opened (or opened again after the phone closed it): nothing from before should still be sounding
            case "reset": self.hushAll(); self.want = []; for p in self.songs.values { p.stop() }; self.songs = [:]; self.talking = false; self.voice?.stop(); self.voice = nil
            case "warm": for n in (b["l"] as? [String] ?? []) { _ = self.buffer(n) }
            case "songplay":
                guard let p = self.songs[f] ?? self.open("mus/" + f) else { return }
                if self.songs[f] == nil { self.songs[f] = p; p.volume = 0; self.tell(["k": "song", "f": f, "dur": p.duration]) }
                p.numberOfLoops = (b["once"] as? Bool ?? false) ? 0 : -1; if b["s"] != nil { p.currentTime = at }
                self.want.insert(f); self.start(p, wait)
            case "songpause": self.want.remove(f); self.songs[f]?.pause()
            case "songvol": self.songs[f]?.setVolume(v, fadeDuration: num("t", 0.5))
            case "voice":
                self.voice?.stop(); guard let p = self.open("vo/" + f) else { self.tell(["k": "voice", "n": num("n", 0), "dur": 0]); return }
                self.voice = p; self.talking = true; p.volume = v; self.start(p, 0); self.tell(["k": "voice", "n": num("n", 0), "dur": p.duration])
            case "hush": self.talking = false; self.voice?.stop(); self.voice = nil
            case "test":
                self.session(); self.lastTry = 0
                guard self.buffer("world/thunder1") != nil else { self.tell(["ok": false, "why": "the sound files are missing"]); return }
                let on = self.up(); var top: Float = 0; let mix = self.eng.mainMixerNode
                mix.removeTap(onBus: 0); if on { mix.installTap(onBus: 0, bufferSize: 2048, format: nil) { b, _ in if let d = b.floatChannelData { for i in 0..<Int(b.frameLength) { top = max(top, abs(d[0][i])) } } } }
                self.shot("world/thunder1", 1, 0)
                self.q.asyncAfter(deadline: .now() + 0.9) { mix.removeTap(onBus: 0); let s = AVAudioSession.sharedInstance()
                    self.tell(["ok": self.eng.isRunning, "peak": top > 0 ? Int(20 * log10(top)) : -160, "volume": Int(s.outputVolume * 100), "route": s.currentRoute.outputs.map { $0.portName }.joined(separator: ", "), "cat": s.category.rawValue, "played": self.played, "bad": self.bad, "kept": self.bufs.count, "mb": self.held / 1_000_000, "songs": self.songs.filter { $0.value.isPlaying }.map { $0.key + " " + String(Int($0.value.volume * 100)) + "% at " + String(Int($0.value.currentTime)) + "s" }.joined(separator: ", ")]) }
            default: break
            }
        }
    }
    private func hushAll() { for l in loops.values { l.node.stop(); free.append(l.node) }; loops = [:]; for i in 0..<nodes.count { nodes[i].stop(); until[i] = 0 } }
    private func tell(_ d: [String: Any]) {
        guard let j = try? JSONSerialization.data(withJSONObject: d), let t = String(data: j, encoding: .utf8) else { return }
        DispatchQueue.main.async { self.web?.evaluateJavaScript("(function(d){ if (d.k) { window.__vhNatMsg && window.__vhNatMsg(d); } else { window.__vhNatTold && window.__vhNatTold(d); } })(" + t + ")", completionHandler: nil) }
    }
}

// the game's window, with the phone's own sound player wired in before the page loads
class VHViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        VHSound.shared.web = webView
        webView?.configuration.userContentController.add(VHSound.shared, name: "vhsnd")
        // a mark for this launch, so the page can tell it was closed and opened again while the app kept running (g3d/safety.js)
        webView?.configuration.userContentController.addUserScript(WKUserScript(source: "window.__vhLaunch = \"" + UUID().uuidString + "\";", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        NotificationCenter.default.addObserver(forName: UIApplication.didReceiveMemoryWarningNotification, object: nil, queue: .main) { [weak self] _ in
            self?.webView?.evaluateJavaScript("window.__vhLowMem && window.__vhLowMem()", completionHandler: nil)
        }
        #if DEBUG
        // the build check opens the game in a simulator and reads what the sound player says (.github/workflows/ios-check.yml)
        if ProcessInfo.processInfo.arguments.contains("-vhsoundtest") {
            let js = """
            (function(){ var o={nat:!!window.VHNAT,mus:window.__mus&&window.__mus()}; window.__vhT0=[]; try{ ["ember","frost","light","storm","stone","veil","shadow","metal"].forEach(function(r){ window.VHMAGIC&&window.VHMAGIC.bake(r) }); ["bird","crow","owl","wolf","hen","pig","sheep","dog","hit","hurt","thud","clash","swing","kill","anvil","loom","titan_groan"].forEach(window.VHSND.want); for(var k=0;k<60;k++) window.VHSND.play("hit",0.3,{wait:k*0.05}); window.VHSND.test(function(t){window.__vhT0.push(t)}); }catch(e){ o.err=String(e) }
              var ac=window.__vhAC&&window.__vhAC(); o.t=ac?ac.currentTime:-1; window.__vhO=o; return JSON.stringify(o); })()
            """
            DispatchQueue.main.asyncAfter(deadline: .now() + 45) { self.webView?.evaluateJavaScript(js) { r, e in print("VHSOUND start", r ?? "nil", e.map { String(describing: $0) } ?? "") } }
            DispatchQueue.main.asyncAfter(deadline: .now() + 52) { self.webView?.evaluateJavaScript("JSON.stringify({said:window.__vhT0,mood:window.__mus&&window.__mus().mood,mus:window.__mus&&window.__mus(),t:window.__vhAC&&window.__vhAC()?window.__vhAC().currentTime:-1,log:window.VHSND.log})") { r, e in print("VHSOUND end", r ?? "nil", e.map { String(describing: $0) } ?? "") } }
        }
        #endif
    }
}
