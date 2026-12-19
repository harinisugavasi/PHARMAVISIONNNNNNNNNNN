import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:provider/provider.dart';
import '../../theme/app_theme.dart';
import '../../core/medicine_service.dart';
import '../../core/language_provider.dart';
import 'package:pharma_vision_app/l10n/app_localizations.dart';
import '../../services/notification_service.dart';
import '../../services/tts_service.dart';

class MedicineAddScreen extends StatefulWidget {
  final Map<String, dynamic>? initialData;

  const MedicineAddScreen({super.key, this.initialData});

  @override
  State<MedicineAddScreen> createState() => _MedicineAddScreenState();
}

class _MedicineAddScreenState extends State<MedicineAddScreen> {
  final MedicineService _medicineService = MedicineService();
  final TTSService _ttsService = TTSService();
  
  late final TextEditingController _brandNameController;
  late final TextEditingController _genericNameController;
  late final TextEditingController _manufacturerController;
  
  bool _toEnabled = false;
  String _frequency = 'Everyday';
  DateTime _fromDate = DateTime.now();
  DateTime? _toDate;
  DateTime _expiryDate = DateTime.now().add(const Duration(days: 365)); // Default +1 year
  
  int _morningDosage = 0;
  int _afternoonDosage = 0;
  int _eveningDosage = 0;
  
  TimeOfDay _morningTime = const TimeOfDay(hour: 8, minute: 0);
  TimeOfDay _afternoonTime = const TimeOfDay(hour: 13, minute: 0);
  TimeOfDay _eveningTime = const TimeOfDay(hour: 20, minute: 0);
  
  bool _isLoading = false;
  bool _isPlayingUsage = false;
  
  String _medicineForm = 'unknown';
  dynamic _generalUsage;

  @override
  void initState() {
    super.initState();
    String brandName = '';
    String genericName = '';
    String manufacturer = '';
    
    if (widget.initialData != null) {
      brandName = widget.initialData!['brand_name']?.toString() ?? '';
      genericName = widget.initialData!['generic_name']?.toString() ?? '';
      manufacturer = widget.initialData!['manufacturer']?.toString() ?? '';
      _generalUsage = widget.initialData!['general_usage'];
      
      if (widget.initialData!['medicine_form'] != null && widget.initialData!['medicine_form'].toString().isNotEmpty) {
        _medicineForm = widget.initialData!['medicine_form'].toString().toLowerCase();
      }
      
      // Attempt to parse expiry date if provided
      if (widget.initialData!['expiry_date'] != null && widget.initialData!['expiry_date'].toString().isNotEmpty) {
        try {
          String expiryStr = widget.initialData!['expiry_date'].toString();
          if (expiryStr.length == 7 && expiryStr.contains('-')) {
            expiryStr += '-01'; // Convert YYYY-MM to YYYY-MM-DD
          }
          _expiryDate = DateTime.parse(expiryStr);
        } catch (_) {
          // Keep default if parsing fails
        }
      }
    }
    
    _brandNameController = TextEditingController(text: brandName);
    _genericNameController = TextEditingController(text: genericName);
    _manufacturerController = TextEditingController(text: manufacturer);

    _ttsService.setCompletionHandler(() {
      if (mounted) {
        setState(() => _isPlayingUsage = false);
      }
    });
  }

  @override
  void dispose() {
    _ttsService.stop();
    _brandNameController.dispose();
    _genericNameController.dispose();
    _manufacturerController.dispose();
    super.dispose();
  }

  String _currentLangCode(BuildContext context) {
    try {
      return context.watch<LanguageProvider>().locale.languageCode;
    } catch (_) {
      return Localizations.localeOf(context).languageCode;
    }
  }

  String _resolveLocalizedUsage(String langCode) {
    final usage = _generalUsage;
    if (usage == null) return '';
    if (usage is String) return usage.trim();
    if (usage is Map) {
      final raw = usage[langCode] ?? usage['en'];
      return raw?.toString().trim() ?? '';
    }
    return '';
  }

  Future<void> _toggleUsageTTS(String usageText, String langCode) async {
    if (_isPlayingUsage) {
      await _ttsService.stop();
      if (mounted) {
        setState(() => _isPlayingUsage = false);
      }
      return;
    }

    if (usageText.isEmpty) return;

    setState(() => _isPlayingUsage = true);
    await _ttsService.setLanguage(langCode);
    await _ttsService.speak(usageText);
  }

  Future<void> _selectDate(BuildContext context, {required String type}) async {
    DateTime initialDate = DateTime.now();
    DateTime firstDate = DateTime(2020);
    DateTime lastDate = DateTime(2101);
    
    if (type == 'from') initialDate = _fromDate;
    else if (type == 'to') initialDate = _toDate ?? DateTime.now();
    else if (type == 'expiry') initialDate = _expiryDate;

    final picked = await showDatePicker(
      context: context,
      initialDate: initialDate,
      firstDate: firstDate,
      lastDate: lastDate,
    );
    
    if (picked != null) {
      setState(() {
        if (type == 'from') {
          _fromDate = picked;
          if (_toDate != null && _toDate!.isBefore(_fromDate)) {
            _toDate = _fromDate;
          }
        } else if (type == 'to') {
          _toDate = picked;
        } else if (type == 'expiry') {
          _expiryDate = picked;
        }
      });
    }
  }

  Future<void> _saveMedicine() async {
    final brandName = _brandNameController.text.trim();
    final genericName = _genericNameController.text.trim();
    final manufacturer = _manufacturerController.text.trim();
    
    if (brandName.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Brand name cannot be empty')),
      );
      return;
    }

    if (_toEnabled && _toDate == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please select a To Date')),
      );
      return;
    }
    
    if (_morningDosage == 0 && _afternoonDosage == 0 && _eveningDosage == 0) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please set at least one dosage > 0')),
      );
      return;
    }

    setState(() => _isLoading = true);
    
    try {
      final docId = await _medicineService.addMedicine(
        brandName: brandName,
        genericName: genericName.isNotEmpty ? genericName : widget.initialData?['generic_name']?.toString(),
        manufacturer: manufacturer.isNotEmpty ? manufacturer : widget.initialData?['manufacturer']?.toString(),
        frequency: _frequency,
        fromDate: _fromDate,
        toDate: _toEnabled ? _toDate : null,
        expiryDate: _expiryDate,
        isStandardReminder: true,
        morningDosage: _morningDosage,
        afternoonDosage: _afternoonDosage,
        eveningDosage: _eveningDosage,
        morningTime: _morningDosage > 0 ? '${_morningTime.hour.toString().padLeft(2, '0')}:${_morningTime.minute.toString().padLeft(2, '0')}' : null,
        afternoonTime: _afternoonDosage > 0 ? '${_afternoonTime.hour.toString().padLeft(2, '0')}:${_afternoonTime.minute.toString().padLeft(2, '0')}' : null,
        eveningTime: _eveningDosage > 0 ? '${_eveningTime.hour.toString().padLeft(2, '0')}:${_eveningTime.minute.toString().padLeft(2, '0')}' : null,
        medicineForm: _medicineForm,
        batchNumber: widget.initialData?['batch_number']?.toString(),
        strength: widget.initialData?['strength']?.toString(),
        mrp: widget.initialData?['mrp'] as num?,
        packSize: widget.initialData?['pack_size']?.toString(),
        isPrescriptionRequired: widget.initialData?['is_prescription_required'] as bool?,
        generalUsage: widget.initialData?['general_usage'],
      );
      
      // Always schedule notifications at each dosage time
      try {
        final notificationService = NotificationService();
        await notificationService.requestPermissions();
        final int baseId = docId.hashCode.abs();

        if (_morningDosage > 0) {
          await notificationService.scheduleDailyMedicineAlarm(
              brandName, baseId + 1, _morningTime);
        }
        if (_afternoonDosage > 0) {
          await notificationService.scheduleDailyMedicineAlarm(
              brandName, baseId + 2, _afternoonTime);
        }
        if (_eveningDosage > 0) {
          await notificationService.scheduleDailyMedicineAlarm(
              brandName, baseId + 3, _eveningTime);
        }
      } catch (alarmError) {
        debugPrint('Warning: Could not schedule notification alarms: $alarmError');
      }
      
      if (mounted) {
        context.pop();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to save medicine: $e')),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  String _formatDate(DateTime date) {
    final now = DateTime.now();
    if (date.year == now.year && date.month == now.month && date.day == now.day) {
      return 'Today';
    }
    return '${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')}/${date.year}';
  }

  @override
  Widget build(BuildContext context) {
    final langCode = _currentLangCode(context);
    final localizedUsage = _resolveLocalizedUsage(langCode);

    return Scaffold(
      backgroundColor: Colors.white,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        centerTitle: true,
        leading: IconButton(
          icon: const Icon(Icons.close, color: AppTheme.primary),
          onPressed: () => context.pop(),
        ),
        title: Text(
          AppLocalizations.of(context)!.addMedicine,
          style: const TextStyle(
            color: Color(0xFF1E293B),
            fontSize: 18,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
      body: SingleChildScrollView(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24.0, vertical: 16.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _buildTextField(AppLocalizations.of(context)!.addBrandName, _brandNameController, maxLength: 30, hint: 'e.g. Dolo, Okacet'),
              const SizedBox(height: 24),
              
              _buildTextField(AppLocalizations.of(context)!.addGenericName, _genericNameController, maxLength: 50, hint: 'e.g. Paracetamol, Cetirizine'),
              const SizedBox(height: 24),
              
              _buildTextField(AppLocalizations.of(context)!.addManufacturer, _manufacturerController, maxLength: 50, hint: 'e.g. Cipla Ltd.'),
              if (localizedUsage.isNotEmpty) ...[
                const SizedBox(height: 24),
                _buildGeneralUsageCard(localizedUsage, langCode),
              ],
              const SizedBox(height: 32),
              
              _buildMedicineFormIcon(),
              const Divider(height: 32, color: Color(0xFFF1F5F9)),
              
              _buildRowWithIcon(
                icon: Icons.calendar_today_outlined,
                title: AppLocalizations.of(context)!.addFrequency,
                value: _frequency,
                onTap: () => _showFrequencyPicker(context),
              ),
              const Divider(height: 32, color: Color(0xFFF1F5F9)),
              
              _buildRowWithIcon(
                icon: Icons.edit_calendar_outlined,
                title: AppLocalizations.of(context)!.addFrom,
                value: _formatDate(_fromDate),
                onTap: () => _selectDate(context, type: 'from'),
              ),
              const Divider(height: 32, color: Color(0xFFF1F5F9)),
              
              _buildToToggle(),
              if (_toEnabled) ...[
                const SizedBox(height: 16),
                _buildRowWithIcon(
                  icon: Icons.calendar_month_outlined,
                  title: AppLocalizations.of(context)!.addEndDate,
                  value: _toDate == null ? 'Select Date' : _formatDate(_toDate!),
                  onTap: () => _selectDate(context, type: 'to'),
                ),
                const Divider(height: 32, color: Color(0xFFF1F5F9)),
              ] else ... [
                const Divider(height: 32, color: Color(0xFFF1F5F9)),
              ],
              
              _buildRowWithIcon(
                icon: Icons.event_busy_outlined,
                title: AppLocalizations.of(context)!.addExpiryDate,
                value: _formatDate(_expiryDate),
                onTap: () => _selectDate(context, type: 'expiry'),
              ),
              const Divider(height: 32, color: Color(0xFFF1F5F9)),
              
              _buildRemindersAndDosage(),
              const SizedBox(height: 48),
              SizedBox(
                width: double.infinity,
                height: 56,
                child: ElevatedButton(
                  onPressed: _isLoading ? null : _saveMedicine,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.primary,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                  ),
                  child: _isLoading 
                      ? const SizedBox(width: 24, height: 24, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                      : Text(AppLocalizations.of(context)!.addSave, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: Colors.white)),
                ),
              ),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildTextField(String label, TextEditingController controller, {required int maxLength, String? hint}) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: const TextStyle(
            color: Color(0xFF94A3B8),
            fontSize: 13,
            fontWeight: FontWeight.w500,
          ),
        ),
        TextField(
          controller: controller,
          maxLength: maxLength,
          style: const TextStyle(
            color: Color(0xFF1E293B),
            fontSize: 16,
            fontWeight: FontWeight.w500,
          ),
          decoration: InputDecoration(
            hintText: hint,
            hintStyle: TextStyle(color: Colors.grey.shade400),
            counterText: '${controller.text.length} / $maxLength',
            counterStyle: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 12),
            enabledBorder: const UnderlineInputBorder(
              borderSide: BorderSide(color: Color(0xFFE2E8F0)),
            ),
            focusedBorder: const UnderlineInputBorder(
              borderSide: BorderSide(color: AppTheme.primary, width: 2),
            ),
            isDense: true,
            contentPadding: const EdgeInsets.symmetric(vertical: 8),
          ),
          onChanged: (val) {
            setState(() {});
          },
        ),
      ],
    );
  }

  String _getMedicineIcon(String form) {
    switch (form.toLowerCase()) {
      case 'tablet':
        return 'assets/images/tablet.svg';
      case 'capsule':
        return 'assets/images/capsule.svg';
      case 'syrup':
        return 'assets/images/syrup.svg';
      case 'injection':
        return 'assets/images/injection.svg';
      case 'ointment':
        return 'assets/images/ointment.svg';
      case 'drops':
        return 'assets/images/drops.svg';
      default:
        return 'assets/images/default-others.svg';
    }
  }

  void _showMedicineFormPicker(BuildContext context) {
    final forms = ['tablet', 'capsule', 'syrup', 'injection', 'ointment', 'drops', 'unknown'];
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) {
        return SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Padding(
                padding: EdgeInsets.all(16.0),
                child: Text(
                  'Select Medicine Form',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                    color: Color(0xFF1E293B),
                  ),
                ),
              ),
              Flexible(
                child: ListView.builder(
                  shrinkWrap: true,
                  itemCount: forms.length,
                  itemBuilder: (context, index) {
                    final form = forms[index];
                    return ListTile(
                      leading: SvgPicture.asset(
                        _getMedicineIcon(form),
                        width: 32,
                        height: 32,
                      ),
                      title: Text(
                        form.toUpperCase(),
                        style: const TextStyle(
                          color: Color(0xFF1E293B),
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      trailing: _medicineForm == form
                          ? const Icon(Icons.check_circle, color: AppTheme.primary)
                          : null,
                      onTap: () {
                        setState(() {
                          _medicineForm = form;
                        });
                        Navigator.pop(context);
                      },
                    );
                  },
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  void _showFrequencyPicker(BuildContext context) {
    final frequencies = ['Everyday', 'Every 2 days', 'Specific days of week', 'As needed'];
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) {
        return SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Padding(
                padding: EdgeInsets.all(16.0),
                child: Text(
                  'Select Frequency',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                    color: Color(0xFF1E293B),
                  ),
                ),
              ),
              Flexible(
                child: ListView.builder(
                  shrinkWrap: true,
                  itemCount: frequencies.length,
                  itemBuilder: (context, index) {
                    final freq = frequencies[index];
                    return ListTile(
                      title: Text(
                        freq,
                        style: const TextStyle(
                          color: Color(0xFF1E293B),
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      trailing: _frequency == freq
                          ? const Icon(Icons.check_circle, color: AppTheme.primary)
                          : null,
                      onTap: () {
                        setState(() {
                          _frequency = freq;
                        });
                        Navigator.pop(context);
                      },
                    );
                  },
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildGeneralUsageCard(String usageText, String langCode) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppTheme.primary.withValues(alpha: 0.06),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.primary.withValues(alpha: 0.2)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.info_outline, color: AppTheme.primary, size: 18),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  AppLocalizations.of(context)!.medicineDetailGeneralUsage,
                  style: const TextStyle(
                    color: Color(0xFF1E293B),
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              IconButton(
                icon: Icon(
                  _isPlayingUsage ? Icons.stop_circle : Icons.volume_up,
                  color: AppTheme.primary,
                ),
                tooltip: _isPlayingUsage ? 'Stop' : 'Listen',
                onPressed: () => _toggleUsageTTS(usageText, langCode),
                visualDensity: VisualDensity.compact,
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            usageText,
            style: const TextStyle(
              color: Color(0xFF334155),
              fontSize: 14,
              height: 1.4,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMedicineFormIcon() {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Icon(Icons.medication_outlined, color: AppTheme.primary, size: 22),
        const SizedBox(width: 16),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                AppLocalizations.of(context)!.addMedicineForm,
                style: const TextStyle(
                  color: Color(0xFF1E293B),
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 16),
              GestureDetector(
                onTap: () => _showMedicineFormPicker(context),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: Row(
                    children: [
                      SvgPicture.asset(
                        _getMedicineIcon(_medicineForm),
                        width: 40,
                        height: 40,
                      ),
                      const SizedBox(width: 16),
                      Expanded(
                        child: Text(
                          _medicineForm.toUpperCase(),
                          style: const TextStyle(
                            color: Color(0xFF1E293B),
                            fontSize: 16,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                      const Icon(Icons.arrow_drop_down, color: Color(0xFF94A3B8)),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildRowWithIcon({
    required IconData icon,
    required String title,
    required String value,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      child: Row(
        children: [
          Icon(icon, color: AppTheme.primary, size: 22),
          const SizedBox(width: 16),
          Text(
            title,
            style: const TextStyle(
              color: Color(0xFF1E293B),
              fontSize: 16,
              fontWeight: FontWeight.w600,
            ),
          ),
          const Spacer(),
          Text(
            value,
            style: const TextStyle(
              color: Color(0xFF64748B),
              fontSize: 16,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildToToggle() {
    return Row(
      children: [
        const SizedBox(width: 38),
        Text(
          AppLocalizations.of(context)!.addTo,
          style: const TextStyle(
            color: Color(0xFF1E293B),
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
        const Spacer(),
        Switch(
          value: _toEnabled,
          onChanged: (val) {
            setState(() {
              _toEnabled = val;
              if (val && _toDate == null) {
                _toDate = _fromDate.add(const Duration(days: 7));
              }
            });
          },
          activeColor: AppTheme.primary,
          inactiveThumbColor: Colors.white,
          inactiveTrackColor: const Color(0xFFE2E8F0),
        ),
      ],
    );
  }

  Widget _buildRemindersAndDosage() {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Icon(Icons.medication_outlined, color: AppTheme.primary, size: 22),
        const SizedBox(width: 16),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Dosage & Reminders',
                style: TextStyle(
                  color: Color(0xFF1E293B),
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'Notifications will be sent at each set time',
                style: TextStyle(fontSize: 12, color: Colors.grey.shade500),
              ),
              const SizedBox(height: 20),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceAround,
                children: [
                  _buildDosageTimeItem(Icons.wb_sunny_outlined, Colors.amber, _morningDosage, _morningTime,
                    onRemove: () => setState(() => _morningDosage = _morningDosage > 0 ? _morningDosage - 1 : 0),
                    onAdd: () => setState(() => _morningDosage++),
                    onTimeChanged: (time) => setState(() => _morningTime = time),
                  ),
                  _buildDosageTimeItem(Icons.wb_sunny, Colors.amber, _afternoonDosage, _afternoonTime,
                    onRemove: () => setState(() => _afternoonDosage = _afternoonDosage > 0 ? _afternoonDosage - 1 : 0),
                    onAdd: () => setState(() => _afternoonDosage++),
                    onTimeChanged: (time) => setState(() => _afternoonTime = time),
                  ),
                  _buildDosageTimeItem(Icons.nightlight_round, Colors.amber.shade700, _eveningDosage, _eveningTime,
                    onRemove: () => setState(() => _eveningDosage = _eveningDosage > 0 ? _eveningDosage - 1 : 0),
                    onAdd: () => setState(() => _eveningDosage++),
                    onTimeChanged: (time) => setState(() => _eveningTime = time),
                  ),
                ],
              ),
              const SizedBox(height: 8),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildDosageTimeItem(IconData icon, Color iconColor, int dosage, TimeOfDay time, {required VoidCallback onRemove, required VoidCallback onAdd, required ValueChanged<TimeOfDay> onTimeChanged}) {
    return Column(
      children: [
        Icon(icon, color: iconColor, size: 28),
        const SizedBox(height: 8),
        Container(
          decoration: BoxDecoration(
            color: const Color(0xFFF8FAFC),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: const Color(0xFFE2E8F0)),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              InkWell(
                onTap: onRemove,
                borderRadius: const BorderRadius.horizontal(left: Radius.circular(20)),
                child: const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  child: Text('-', style: TextStyle(fontSize: 18, color: Color(0xFF64748B), fontWeight: FontWeight.bold)),
                ),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 8),
                child: Text(
                  dosage.toString(),
                  style: const TextStyle(
                    color: Color(0xFF1E293B),
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              InkWell(
                onTap: onAdd,
                borderRadius: const BorderRadius.horizontal(right: Radius.circular(20)),
                child: const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  child: Text('+', style: TextStyle(fontSize: 18, color: AppTheme.primary, fontWeight: FontWeight.bold)),
                ),
              ),
            ],
          ),
        ),
        if (dosage > 0) ...[
          const SizedBox(height: 8),
          GestureDetector(
            onTap: () async {
              final newTime = await showTimePicker(
                context: context,
                initialTime: time,
              );
              if (newTime != null) {
                onTimeChanged(newTime);
              }
            },
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
              decoration: BoxDecoration(
                color: AppTheme.primary.withOpacity(0.1),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text(
                time.format(context),
                style: const TextStyle(
                  color: AppTheme.primary,
                  fontWeight: FontWeight.w600,
                  fontSize: 12,
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }
}
