// A short beep from the phone, for scanning: one clear beep when a code was
// taken, a lower double tone when it was not. The sound itself is made on the
// Android side (MainActivity.kt, ToneGenerator): no sound files, no package.

import 'package:flutter/services.dart';

const _channel = MethodChannel('stock_app/beep');

/// Plays the beep. Never throws: no sound is no reason to stop selling (and
/// the tests have no phone to ask).
void beep({bool ok = true}) {
  try {
    _channel.invokeMethod<void>('beep', {'ok': ok}).catchError((_) {});
  } catch (_) {}
}
