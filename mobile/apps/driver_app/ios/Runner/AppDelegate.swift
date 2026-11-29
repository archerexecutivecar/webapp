import CoreLocation
import Flutter
import UIKit

@main
@objc class AppDelegate: FlutterAppDelegate {
  private let locationManager = CLLocationManager()

  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    GeneratedPluginRegistrant.register(with: self)
    registerLocationChannel()
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  // Mirrors MainActivity.kt: foreground-only, returns the most recent known position.
  private func registerLocationChannel() {
    guard let registrar = registrar(forPlugin: "ArcherDriverLocation") else { return }
    let channel = FlutterMethodChannel(
      name: "com.archerexecutivecar.archer_driver/location",
      binaryMessenger: registrar.messenger())
    locationManager.desiredAccuracy = kCLLocationAccuracyNearestTenMeters

    channel.setMethodCallHandler { [weak self] call, result in
      guard call.method == "getCurrentLocation", let manager = self?.locationManager else {
        result(FlutterMethodNotImplemented)
        return
      }

      switch CLLocationManager.authorizationStatus() {
      case .authorizedWhenInUse, .authorizedAlways:
        manager.startUpdatingLocation()
        guard let location = manager.location else {
          result(nil)
          return
        }
        let heading: Any = location.course >= 0 ? location.course : NSNull()
        let speed: Any = location.speed >= 0 ? location.speed : NSNull()
        result([
          "lat": location.coordinate.latitude,
          "lng": location.coordinate.longitude,
          "heading": heading,
          "speed": speed,
        ])
      default:
        manager.requestWhenInUseAuthorization()
        result(FlutterError(
          code: "PERMISSION_DENIED", message: "Location permission requested.", details: nil))
      }
    }
  }
}
