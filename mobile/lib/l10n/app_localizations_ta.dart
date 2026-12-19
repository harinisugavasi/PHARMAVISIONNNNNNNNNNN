// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Tamil (`ta`).
class AppLocalizationsTa extends AppLocalizations {
  AppLocalizationsTa([String locale = 'ta']) : super(locale);

  @override
  String homeHello(String userName) {
    return 'வணக்கம், $userName';
  }

  @override
  String homeToday(String date) {
    return 'இன்று, $date';
  }

  @override
  String get homeNoMedicines => 'இன்று மருந்துகள் இல்லை';

  @override
  String get morning => 'காலை';

  @override
  String get afternoon => 'மதியம்';

  @override
  String get evening => 'இரவு';

  @override
  String pills(String count) {
    return '$count மாத்திரை(கள்)';
  }

  @override
  String get logout => 'வெளியேறு';

  @override
  String get medicinesMyMedicines => 'என் மருந்துகள்';

  @override
  String get medicinesSearch => 'மருந்துகளைத் தேடுங்கள்...';

  @override
  String get medicinesNoMedicines => 'மருந்துகள் கிடைக்கவில்லை';

  @override
  String get medicinesActive => 'செயலில்';

  @override
  String get medicinesExpiringSoon => 'விரைவில் காலாவதியாகிறது';

  @override
  String get medicinesExpired => 'காலாவதியானது';

  @override
  String get medicineDetailTitle => 'மருந்து விவரங்கள்';

  @override
  String get medicineDetailDelete => 'நீக்கு';

  @override
  String get medicineDetailDeleteTitle => 'மருந்தை நீக்கு';

  @override
  String get medicineDetailDeleteContent =>
      'இந்த மருந்தை நிச்சயமாக நீக்க வேண்டுமா? இந்த செயலை மாற்ற முடியாது.';

  @override
  String get medicineDetailCancel => 'ரத்துசெய்';

  @override
  String get medicineDetailUsageSchedule => 'பயன்பாடு & அட்டவணை';

  @override
  String get medicineDetailFrequency => 'அடிக்கடி';

  @override
  String get medicineDetailFromDate => 'தொடக்க தேதி';

  @override
  String get medicineDetailToDate => 'முடிவு தேதி';

  @override
  String get medicineDetailOngoing => 'தொடர்கிறது';

  @override
  String get medicineDetailExpiryDate => 'காலாவதி தேதி';

  @override
  String get medicineDetailDosages => 'மருந்தளவுகள்';

  @override
  String get medicineDetailMedicalInfo => 'மருத்துவ தகவல்';

  @override
  String get medicineDetailGenericName => 'பொதுப் பெயர்';

  @override
  String get medicineDetailStrength => 'வலிமை';

  @override
  String get medicineDetailGeneralUsage => 'பொதுவான பயன்பாடு';

  @override
  String get medicineDetailPrescription => 'பரிந்துரைப்பு';

  @override
  String get medicineDetailRequired => 'தேவை';

  @override
  String get medicineDetailNotRequired => 'தேவையில்லை';

  @override
  String get medicineDetailProductDetails => 'தயாரிப்பு விவரங்கள்';

  @override
  String get medicineDetailManufacturer => 'உற்பத்தியாளர்';

  @override
  String get medicineDetailBatchNumber => 'தொகுதி எண்';

  @override
  String get medicineDetailPackSize => 'பேக் அளவு';

  @override
  String get medicineDetailMRP => 'எம்.ஆர்.பி (MRP)';

  @override
  String get na => 'பொருந்தாது';

  @override
  String get navHome => 'முகப்பு';

  @override
  String get navAdd => 'சேர்';

  @override
  String get navMedicines => 'மருந்துகள்';

  @override
  String get addBrandName => 'பிராண்ட் பெயர்';

  @override
  String get addGenericName => 'பொதுவான பெயர்';

  @override
  String get addManufacturer => 'உற்பத்தியாளர்';

  @override
  String get addMedicineForm => 'மருந்து வடிவம்';

  @override
  String get addFrequency => 'அதிர்வெண்';

  @override
  String get addFrom => 'இருந்து';

  @override
  String get addTo => 'வரை';

  @override
  String get addEndDate => 'முடிவு தேதி';

  @override
  String get addExpiryDate => 'காலாவதி தேதி';

  @override
  String get addStandardReminder => 'நிலையான நினைவூட்டலாக அமைக்கவும்';

  @override
  String get addMorning => 'காலை';

  @override
  String get addAfternoon => 'மதியம்';

  @override
  String get addEvening => 'மாலை';

  @override
  String get addSave => 'சேமி';

  @override
  String get addMedicine => 'மருந்து';

  @override
  String get navScan => 'ஸ்கேன்';

  @override
  String get navDetector => 'போலி சரிபார்ப்பு';

  @override
  String get navNotifications => 'அறிவிப்புகள்';
}
