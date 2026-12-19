// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String homeHello(String userName) {
    return 'Hello, $userName';
  }

  @override
  String homeToday(String date) {
    return 'Today, $date';
  }

  @override
  String get homeNoMedicines => 'No medicines for this day';

  @override
  String get morning => 'Morning';

  @override
  String get afternoon => 'Afternoon';

  @override
  String get evening => 'Evening';

  @override
  String pills(String count) {
    return '$count PILL(S)';
  }

  @override
  String get logout => 'Logout';

  @override
  String get medicinesMyMedicines => 'My Medicines';

  @override
  String get medicinesSearch => 'Search medicines...';

  @override
  String get medicinesNoMedicines => 'No medicines found';

  @override
  String get medicinesActive => 'Active';

  @override
  String get medicinesExpiringSoon => 'Expiring Soon';

  @override
  String get medicinesExpired => 'Expired';

  @override
  String get medicineDetailTitle => 'Medicine Details';

  @override
  String get medicineDetailDelete => 'Delete';

  @override
  String get medicineDetailDeleteTitle => 'Delete Medicine';

  @override
  String get medicineDetailDeleteContent =>
      'Are you sure you want to delete this medicine? This action cannot be undone.';

  @override
  String get medicineDetailCancel => 'Cancel';

  @override
  String get medicineDetailUsageSchedule => 'Usage & Schedule';

  @override
  String get medicineDetailFrequency => 'Frequency';

  @override
  String get medicineDetailFromDate => 'From Date';

  @override
  String get medicineDetailToDate => 'To Date';

  @override
  String get medicineDetailOngoing => 'Ongoing';

  @override
  String get medicineDetailExpiryDate => 'Expiry Date';

  @override
  String get medicineDetailDosages => 'Dosages';

  @override
  String get medicineDetailMedicalInfo => 'Medical Information';

  @override
  String get medicineDetailGenericName => 'Generic Name';

  @override
  String get medicineDetailStrength => 'Strength';

  @override
  String get medicineDetailGeneralUsage => 'General Usage';

  @override
  String get medicineDetailPrescription => 'Prescription';

  @override
  String get medicineDetailRequired => 'Required';

  @override
  String get medicineDetailNotRequired => 'Not Required';

  @override
  String get medicineDetailProductDetails => 'Product Details';

  @override
  String get medicineDetailManufacturer => 'Manufacturer';

  @override
  String get medicineDetailBatchNumber => 'Batch Number';

  @override
  String get medicineDetailPackSize => 'Pack Size';

  @override
  String get medicineDetailMRP => 'MRP';

  @override
  String get na => 'N/A';

  @override
  String get navHome => 'Home';

  @override
  String get navAdd => 'Add';

  @override
  String get navMedicines => 'Medicines';

  @override
  String get addBrandName => 'Brand Name';

  @override
  String get addGenericName => 'Generic Name';

  @override
  String get addManufacturer => 'Manufacturer';

  @override
  String get addMedicineForm => 'Medicine Form';

  @override
  String get addFrequency => 'Frequency';

  @override
  String get addFrom => 'From';

  @override
  String get addTo => 'To';

  @override
  String get addEndDate => 'End Date';

  @override
  String get addExpiryDate => 'Expiry Date';

  @override
  String get addStandardReminder => 'Set as a standard Reminder';

  @override
  String get addMorning => 'Morning';

  @override
  String get addAfternoon => 'Afternoon';

  @override
  String get addEvening => 'Evening';

  @override
  String get addSave => 'Save';

  @override
  String get addMedicine => 'Medicine';

  @override
  String get navScan => 'Scan';

  @override
  String get navDetector => 'Detector';

  @override
  String get navNotifications => 'Notifications';
}
