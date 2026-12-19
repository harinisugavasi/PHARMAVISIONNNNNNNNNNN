// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Telugu (`te`).
class AppLocalizationsTe extends AppLocalizations {
  AppLocalizationsTe([String locale = 'te']) : super(locale);

  @override
  String homeHello(String userName) {
    return 'నమస్కారం, $userName';
  }

  @override
  String homeToday(String date) {
    return 'నేడు, $date';
  }

  @override
  String get homeNoMedicines => 'ఈ రోజు మందులు లేవు';

  @override
  String get morning => 'ఉదయం';

  @override
  String get afternoon => 'మధ్యాహ్నం';

  @override
  String get evening => 'సాయంత్రం';

  @override
  String pills(String count) {
    return '$count మాత్ర(లు)';
  }

  @override
  String get logout => 'లాగ్ అవుట్';

  @override
  String get medicinesMyMedicines => 'నా మందులు';

  @override
  String get medicinesSearch => 'మందుల కోసం వెతకండి...';

  @override
  String get medicinesNoMedicines => 'మందులు కనుగొనబడలేదు';

  @override
  String get medicinesActive => 'యాక్టివ్';

  @override
  String get medicinesExpiringSoon => 'త్వరలో ముగుస్తుంది';

  @override
  String get medicinesExpired => 'గడువు ముగిసినవి';

  @override
  String get medicineDetailTitle => 'మందుల వివరాలు';

  @override
  String get medicineDetailDelete => 'తొలగించు';

  @override
  String get medicineDetailDeleteTitle => 'మందులను తొలగించు';

  @override
  String get medicineDetailDeleteContent =>
      'మీరు ఈ మందును ఖచ్చితంగా తొలగించాలనుకుంటున్నారా? ఈ చర్యను వెనక్కి తీసుకోలేము.';

  @override
  String get medicineDetailCancel => 'రద్దు';

  @override
  String get medicineDetailUsageSchedule => 'వాడుక మరియు షెడ్యూల్';

  @override
  String get medicineDetailFrequency => 'పౌనఃపున్యం';

  @override
  String get medicineDetailFromDate => 'ప్రారంభ తేదీ';

  @override
  String get medicineDetailToDate => 'ముగింపు తేదీ';

  @override
  String get medicineDetailOngoing => 'కొనసాగుతోంది';

  @override
  String get medicineDetailExpiryDate => 'గడువు తేదీ';

  @override
  String get medicineDetailDosages => 'మోతాదులు';

  @override
  String get medicineDetailMedicalInfo => 'వైద్య సమాచారం';

  @override
  String get medicineDetailGenericName => 'సాధారణ పేరు';

  @override
  String get medicineDetailStrength => 'బలం';

  @override
  String get medicineDetailGeneralUsage => 'సాధారణ వాడుక';

  @override
  String get medicineDetailPrescription => 'ప్రిస్క్రిప్షన్';

  @override
  String get medicineDetailRequired => 'అవసరం';

  @override
  String get medicineDetailNotRequired => 'అవసరం లేదు';

  @override
  String get medicineDetailProductDetails => 'ఉత్పత్తి వివరాలు';

  @override
  String get medicineDetailManufacturer => 'తయారీదారు';

  @override
  String get medicineDetailBatchNumber => 'బ్యాచ్ సంఖ్య';

  @override
  String get medicineDetailPackSize => 'ప్యాక్ పరిమాణం';

  @override
  String get medicineDetailMRP => 'ఎమ్మార్పీ';

  @override
  String get na => 'వర్తించదు';

  @override
  String get navHome => 'హోమ్';

  @override
  String get navAdd => 'జోడించు';

  @override
  String get navMedicines => 'మందులు';

  @override
  String get addBrandName => 'బ్రాండ్ పేరు';

  @override
  String get addGenericName => 'సాధారణ పేరు';

  @override
  String get addManufacturer => 'తయారీదారు';

  @override
  String get addMedicineForm => 'మందు రూపం';

  @override
  String get addFrequency => 'ఫ్రీక్వెన్సీ';

  @override
  String get addFrom => 'నుండి';

  @override
  String get addTo => 'వరకు';

  @override
  String get addEndDate => 'చివరి తేదీ';

  @override
  String get addExpiryDate => 'గడువు తేదీ';

  @override
  String get addStandardReminder => 'ప్రామాణిక రిమైండర్‌గా సెట్ చేయండి';

  @override
  String get addMorning => 'ఉదయం';

  @override
  String get addAfternoon => 'మధ్యాహ్నం';

  @override
  String get addEvening => 'సాయంత్రం';

  @override
  String get addSave => 'సేవ్ చేయండి';

  @override
  String get addMedicine => 'మందు';

  @override
  String get navScan => 'స్కాన్';

  @override
  String get navDetector => 'నకిలీ తనిఖీ';

  @override
  String get navNotifications => 'నోటిఫికేషన్లు';
}
