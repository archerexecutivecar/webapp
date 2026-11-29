package com.archerexecutivecar.archer_driver

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private val channelName = "com.archerexecutivecar.archer_driver/location"
    private val locationRequestCode = 4102

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, channelName)
            .setMethodCallHandler { call, result ->
                if (call.method == "getCurrentLocation") {
                    val hasFine = ContextCompat.checkSelfPermission(
                        this,
                        Manifest.permission.ACCESS_FINE_LOCATION
                    ) == PackageManager.PERMISSION_GRANTED
                    val hasCoarse = ContextCompat.checkSelfPermission(
                        this,
                        Manifest.permission.ACCESS_COARSE_LOCATION
                    ) == PackageManager.PERMISSION_GRANTED

                    if (!hasFine && !hasCoarse) {
                        ActivityCompat.requestPermissions(
                            this,
                            arrayOf(
                                Manifest.permission.ACCESS_FINE_LOCATION,
                                Manifest.permission.ACCESS_COARSE_LOCATION
                            ),
                            locationRequestCode
                        )
                        result.error("PERMISSION_DENIED", "Location permission requested.", null)
                        return@setMethodCallHandler
                    }

                    val manager = getSystemService(Context.LOCATION_SERVICE) as LocationManager
                    val providers = listOf(
                        LocationManager.GPS_PROVIDER,
                        LocationManager.NETWORK_PROVIDER,
                        LocationManager.PASSIVE_PROVIDER
                    )
                    var best: Location? = null
                    for (provider in providers) {
                        if (!manager.isProviderEnabled(provider)) continue
                        val loc = manager.getLastKnownLocation(provider)
                        if (loc != null && (best == null || loc.time > best.time)) {
                            best = loc
                        }
                    }

                    if (best == null) {
                        result.success(null)
                    } else {
                        val payload = hashMapOf<String, Any?>(
                            "lat" to best.latitude,
                            "lng" to best.longitude,
                            "heading" to if (best.hasBearing()) best.bearing.toDouble() else null,
                            "speed" to if (best.hasSpeed()) best.speed.toDouble() else null
                        )
                        result.success(payload)
                    }
                } else {
                    result.notImplemented()
                }
            }
    }
}
