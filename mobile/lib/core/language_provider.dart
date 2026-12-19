import 'package:flutter/material.dart';
import 'auth_service.dart';

class LanguageProvider extends ChangeNotifier {
  Locale _locale = const Locale('en');

  Locale get locale => _locale;

  LanguageProvider() {
    _loadUserLanguage();
  }

  Future<void> _loadUserLanguage() async {
    try {
      String? lang = await AuthService().getUserLanguage();
      if (lang != null) {
        if (lang == 'English' || lang == 'en') {
          _locale = const Locale('en');
        } else if (lang == 'తెలుగు' || lang == 'te') {
          _locale = const Locale('te');
        } else if (lang == 'தமிழ்' || lang == 'ta') {
          _locale = const Locale('ta');
        }
        notifyListeners();
      }
    } catch (e) {
      debugPrint("LanguageProvider _loadUserLanguage error: $e");
    }
  }

  void setLocale(Locale newLocale) {
    if (_locale != newLocale) {
      _locale = newLocale;
      notifyListeners();
    }
  }
}
