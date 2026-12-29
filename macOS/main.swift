import Cocoa

MainActor.assumeIsolated {
  let app = NSApplication.shared
  let delegate = Desktop()
  app.delegate = delegate
  app.setActivationPolicy(.regular)
  app.run()
}
