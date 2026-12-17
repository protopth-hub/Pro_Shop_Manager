package com.stocksales.stock_app

import android.media.AudioManager
import android.media.ToneGenerator
import android.os.Handler
import android.os.Looper
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        // The scan beep (lib/beep.dart): a short beep, or a lower tone when the code was not taken.
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "stock_app/beep")
            .setMethodCallHandler { call, result ->
                if (call.method == "beep") {
                    val ok = call.argument<Boolean>("ok") ?: true
                    try {
                        val tone = ToneGenerator(AudioManager.STREAM_MUSIC, 100)
                        tone.startTone(
                            if (ok) ToneGenerator.TONE_PROP_BEEP else ToneGenerator.TONE_PROP_NACK,
                            if (ok) 150 else 300
                        )
                        // let the tone finish, then give the generator back
                        Handler(Looper.getMainLooper()).postDelayed({ tone.release() }, 600)
                    } catch (e: Exception) {
                        // no sound is no reason to stop selling
                    }
                    result.success(null)
                } else {
                    result.notImplemented()
                }
            }
    }
}
