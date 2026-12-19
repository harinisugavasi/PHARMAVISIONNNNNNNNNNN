import 'package:flutter_tts/flutter_tts.dart';

class TTSService {
  final FlutterTts _flutterTts = FlutterTts();
  bool _isInitialized = false;

  TTSService() {
    _initTts();
  }

  Future<void> _initTts() async {
    await _flutterTts.setSpeechRate(0.4);
    _isInitialized = true;
  }

  Future<void> setLanguage(String languageCode) async {
    String ttsLocale;
    switch (languageCode) {
      case 'te':
        ttsLocale = 'te-IN';
        break;
      case 'ta':
        ttsLocale = 'ta-IN';
        break;
      case 'en':
      default:
        ttsLocale = 'en-US';
        break;
    }
    
    await _flutterTts.setLanguage(ttsLocale);
  }

  Future<void> speak(String text) async {
    if (!_isInitialized) await _initTts();
    await _flutterTts.speak(text);
  }

  Future<void> stop() async {
    await _flutterTts.stop();
  }
  
  void setCompletionHandler(void Function() handler) {
    _flutterTts.setCompletionHandler(handler);
  }
}
