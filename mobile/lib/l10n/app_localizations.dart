import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_en.dart';
import 'app_localizations_ta.dart';
import 'app_localizations_te.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations? of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations);
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('en'),
    Locale('ta'),
    Locale('te'),
  ];

  /// No description provided for @homeHello.
  ///
  /// In en, this message translates to:
  /// **'Hello, {userName}'**
  String homeHello(String userName);

  /// No description provided for @homeToday.
  ///
  /// In en, this message translates to:
  /// **'Today, {date}'**
  String homeToday(String date);

  /// No description provided for @homeNoMedicines.
  ///
  /// In en, this message translates to:
  /// **'No medicines for this day'**
  String get homeNoMedicines;

  /// No description provided for @morning.
  ///
  /// In en, this message translates to:
  /// **'Morning'**
  String get morning;

  /// No description provided for @afternoon.
  ///
  /// In en, this message translates to:
  /// **'Afternoon'**
  String get afternoon;

  /// No description provided for @evening.
  ///
  /// In en, this message translates to:
  /// **'Evening'**
  String get evening;

  /// No description provided for @pills.
  ///
  /// In en, this message translates to:
  /// **'{count} PILL(S)'**
  String pills(String count);

  /// No description provided for @logout.
  ///
  /// In en, this message translates to:
  /// **'Logout'**
  String get logout;

  /// No description provided for @medicinesMyMedicines.
  ///
  /// In en, this message translates to:
  /// **'My Medicines'**
  String get medicinesMyMedicines;

  /// No description provided for @medicinesSearch.
  ///
  /// In en, this message translates to:
  /// **'Search medicines...'**
  String get medicinesSearch;

  /// No description provided for @medicinesNoMedicines.
  ///
  /// In en, this message translates to:
  /// **'No medicines found'**
  String get medicinesNoMedicines;

  /// No description provided for @medicinesActive.
  ///
  /// In en, this message translates to:
  /// **'Active'**
  String get medicinesActive;

  /// No description provided for @medicinesExpiringSoon.
  ///
  /// In en, this message translates to:
  /// **'Expiring Soon'**
  String get medicinesExpiringSoon;

  /// No description provided for @medicinesExpired.
  ///
  /// In en, this message translates to:
  /// **'Expired'**
  String get medicinesExpired;

  /// No description provided for @medicineDetailTitle.
  ///
  /// In en, this message translates to:
  /// **'Medicine Details'**
  String get medicineDetailTitle;

  /// No description provided for @medicineDetailDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get medicineDetailDelete;

  /// No description provided for @medicineDetailDeleteTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete Medicine'**
  String get medicineDetailDeleteTitle;

  /// No description provided for @medicineDetailDeleteContent.
  ///
  /// In en, this message translates to:
  /// **'Are you sure you want to delete this medicine? This action cannot be undone.'**
  String get medicineDetailDeleteContent;

  /// No description provided for @medicineDetailCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get medicineDetailCancel;

  /// No description provided for @medicineDetailUsageSchedule.
  ///
  /// In en, this message translates to:
  /// **'Usage & Schedule'**
  String get medicineDetailUsageSchedule;

  /// No description provided for @medicineDetailFrequency.
  ///
  /// In en, this message translates to:
  /// **'Frequency'**
  String get medicineDetailFrequency;

  /// No description provided for @medicineDetailFromDate.
  ///
  /// In en, this message translates to:
  /// **'From Date'**
  String get medicineDetailFromDate;

  /// No description provided for @medicineDetailToDate.
  ///
  /// In en, this message translates to:
  /// **'To Date'**
  String get medicineDetailToDate;

  /// No description provided for @medicineDetailOngoing.
  ///
  /// In en, this message translates to:
  /// **'Ongoing'**
  String get medicineDetailOngoing;

  /// No description provided for @medicineDetailExpiryDate.
  ///
  /// In en, this message translates to:
  /// **'Expiry Date'**
  String get medicineDetailExpiryDate;

  /// No description provided for @medicineDetailDosages.
  ///
  /// In en, this message translates to:
  /// **'Dosages'**
  String get medicineDetailDosages;

  /// No description provided for @medicineDetailMedicalInfo.
  ///
  /// In en, this message translates to:
  /// **'Medical Information'**
  String get medicineDetailMedicalInfo;

  /// No description provided for @medicineDetailGenericName.
  ///
  /// In en, this message translates to:
  /// **'Generic Name'**
  String get medicineDetailGenericName;

  /// No description provided for @medicineDetailStrength.
  ///
  /// In en, this message translates to:
  /// **'Strength'**
  String get medicineDetailStrength;

  /// No description provided for @medicineDetailGeneralUsage.
  ///
  /// In en, this message translates to:
  /// **'General Usage'**
  String get medicineDetailGeneralUsage;

  /// No description provided for @medicineDetailPrescription.
  ///
  /// In en, this message translates to:
  /// **'Prescription'**
  String get medicineDetailPrescription;

  /// No description provided for @medicineDetailRequired.
  ///
  /// In en, this message translates to:
  /// **'Required'**
  String get medicineDetailRequired;

  /// No description provided for @medicineDetailNotRequired.
  ///
  /// In en, this message translates to:
  /// **'Not Required'**
  String get medicineDetailNotRequired;

  /// No description provided for @medicineDetailProductDetails.
  ///
  /// In en, this message translates to:
  /// **'Product Details'**
  String get medicineDetailProductDetails;

  /// No description provided for @medicineDetailManufacturer.
  ///
  /// In en, this message translates to:
  /// **'Manufacturer'**
  String get medicineDetailManufacturer;

  /// No description provided for @medicineDetailBatchNumber.
  ///
  /// In en, this message translates to:
  /// **'Batch Number'**
  String get medicineDetailBatchNumber;

  /// No description provided for @medicineDetailPackSize.
  ///
  /// In en, this message translates to:
  /// **'Pack Size'**
  String get medicineDetailPackSize;

  /// No description provided for @medicineDetailMRP.
  ///
  /// In en, this message translates to:
  /// **'MRP'**
  String get medicineDetailMRP;

  /// No description provided for @na.
  ///
  /// In en, this message translates to:
  /// **'N/A'**
  String get na;

  /// No description provided for @navHome.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get navHome;

  /// No description provided for @navAdd.
  ///
  /// In en, this message translates to:
  /// **'Add'**
  String get navAdd;

  /// No description provided for @navMedicines.
  ///
  /// In en, this message translates to:
  /// **'Medicines'**
  String get navMedicines;

  /// No description provided for @addBrandName.
  ///
  /// In en, this message translates to:
  /// **'Brand Name'**
  String get addBrandName;

  /// No description provided for @addGenericName.
  ///
  /// In en, this message translates to:
  /// **'Generic Name'**
  String get addGenericName;

  /// No description provided for @addManufacturer.
  ///
  /// In en, this message translates to:
  /// **'Manufacturer'**
  String get addManufacturer;

  /// No description provided for @addMedicineForm.
  ///
  /// In en, this message translates to:
  /// **'Medicine Form'**
  String get addMedicineForm;

  /// No description provided for @addFrequency.
  ///
  /// In en, this message translates to:
  /// **'Frequency'**
  String get addFrequency;

  /// No description provided for @addFrom.
  ///
  /// In en, this message translates to:
  /// **'From'**
  String get addFrom;

  /// No description provided for @addTo.
  ///
  /// In en, this message translates to:
  /// **'To'**
  String get addTo;

  /// No description provided for @addEndDate.
  ///
  /// In en, this message translates to:
  /// **'End Date'**
  String get addEndDate;

  /// No description provided for @addExpiryDate.
  ///
  /// In en, this message translates to:
  /// **'Expiry Date'**
  String get addExpiryDate;

  /// No description provided for @addStandardReminder.
  ///
  /// In en, this message translates to:
  /// **'Set as a standard Reminder'**
  String get addStandardReminder;

  /// No description provided for @addMorning.
  ///
  /// In en, this message translates to:
  /// **'Morning'**
  String get addMorning;

  /// No description provided for @addAfternoon.
  ///
  /// In en, this message translates to:
  /// **'Afternoon'**
  String get addAfternoon;

  /// No description provided for @addEvening.
  ///
  /// In en, this message translates to:
  /// **'Evening'**
  String get addEvening;

  /// No description provided for @addSave.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get addSave;

  /// No description provided for @addMedicine.
  ///
  /// In en, this message translates to:
  /// **'Medicine'**
  String get addMedicine;

  /// No description provided for @navScan.
  ///
  /// In en, this message translates to:
  /// **'Scan'**
  String get navScan;

  /// No description provided for @navDetector.
  ///
  /// In en, this message translates to:
  /// **'Detector'**
  String get navDetector;

  /// No description provided for @navNotifications.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get navNotifications;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['en', 'ta', 'te'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'en':
      return AppLocalizationsEn();
    case 'ta':
      return AppLocalizationsTa();
    case 'te':
      return AppLocalizationsTe();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
