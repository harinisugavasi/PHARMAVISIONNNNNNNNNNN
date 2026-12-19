import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:pharma_vision_app/l10n/app_localizations.dart';
import '../../core/medicine_service.dart';
import '../../core/auth_service.dart';
import '../../theme/app_theme.dart';
import '../../services/tts_service.dart';
import '../../services/notification_service.dart';

class MedicineDetailScreen extends StatelessWidget {
  final Map<String, dynamic> medicine;

  const MedicineDetailScreen({super.key, required this.medicine});

  Future<String> _getLocalizedUsage() async {
    final usage = medicine['generalUsage'];
    if (usage == null) return 'N/A';
    if (usage is String) return usage;
    if (usage is Map) {
      String lang = await AuthService().getUserLanguage() ?? 'en';
      if (lang == 'English') lang = 'en';
      if (lang == 'తెలుగు') lang = 'te';
      if (lang == 'தமிழ்') lang = 'ta';
      return usage[lang]?.toString() ?? usage['en']?.toString() ?? 'N/A';
    }
    return 'N/A';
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

  void _showDeleteConfirmation(BuildContext context) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(AppLocalizations.of(context)!.medicineDetailDeleteTitle),
        content: Text(AppLocalizations.of(context)!.medicineDetailDeleteContent),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text(AppLocalizations.of(context)!.medicineDetailCancel, style: const TextStyle(color: Colors.grey)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            onPressed: () async {
              Navigator.pop(ctx);
              try {
                await MedicineService().deleteMedicine(medicine['id']);
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Medicine deleted successfully')),
                  );
                  context.pop();
                }
              } catch (e) {
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text('Error deleting medicine: $e')),
                  );
                }
              }
            },
            child: Text(AppLocalizations.of(context)!.medicineDetailDelete, style: const TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );
  }

  String _formatDate(dynamic timestamp, BuildContext context) {
    if (timestamp == null) return AppLocalizations.of(context)!.na;
    if (timestamp is Timestamp) {
      return DateFormat('dd MMM yyyy').format(timestamp.toDate());
    }
    return AppLocalizations.of(context)!.na;
  }

  void _showReminderBottomSheet(BuildContext context) {
    TimeOfDay selectedTime = TimeOfDay.now();

    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (context, setModalState) {
          return Padding(
            padding: const EdgeInsets.all(24.0),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Set a Reminder',
                  style: TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.bold,
                    color: Color(0xFF1E293B),
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 8),
                Text(
                  'For ${medicine['brandName'] ?? 'Medicine'}',
                  style: TextStyle(fontSize: 14, color: Colors.grey.shade600),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 24),
                Center(
                  child: InkWell(
                    onTap: () async {
                      final picked = await showTimePicker(
                        context: context,
                        initialTime: selectedTime,
                      );
                      if (picked != null) {
                        setModalState(() => selectedTime = picked);
                      }
                    },
                    borderRadius: BorderRadius.circular(12),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
                      decoration: BoxDecoration(
                        color: AppTheme.primary.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.access_time, color: AppTheme.primary),
                          const SizedBox(width: 12),
                          Text(
                            selectedTime.format(context),
                            style: const TextStyle(
                              fontSize: 24,
                              fontWeight: FontWeight.bold,
                              color: AppTheme.primary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 32),
                ElevatedButton(
                  onPressed: () async {
                    Navigator.pop(ctx);
                    try {
                      final notificationService = NotificationService();
                      await notificationService.requestPermissions();
                      
                      final medicineName = medicine['brandName'] ?? 'Medicine';
                      final medicineId = medicine['id'].hashCode.abs() + 1000; // Unique ID for one-off
                      
                      await notificationService.scheduleOneOffNotification(
                        medicineName,
                        medicineId,
                        selectedTime,
                      );
                      
                      if (context.mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text('Reminder set for ${selectedTime.format(context)} today'),
                            backgroundColor: AppTheme.primary,
                          ),
                        );
                      }
                    } catch (e) {
                      if (context.mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text('Failed to set reminder: $e'),
                            backgroundColor: Colors.red,
                          ),
                        );
                      }
                    }
                  },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.primary,
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  child: const Text('Save Reminder', style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w600)),
                ),
                const SizedBox(height: 16),
              ],
            ),
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final form = medicine['medicineForm'] as String? ?? 'unknown';
    
    return Scaffold(
      backgroundColor: AppTheme.surfaceContainerLowest,
      appBar: AppBar(
        backgroundColor: AppTheme.primary,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: Colors.white),
          onPressed: () => context.pop(),
        ),
        title: Text(AppLocalizations.of(context)!.medicineDetailTitle, style: const TextStyle(color: Colors.white)),
        actions: [
          IconButton(
            icon: const Icon(Icons.notifications_none, color: Colors.white),
            onPressed: () => _showReminderBottomSheet(context),
          ),
          IconButton(
            icon: const Icon(Icons.delete_outline, color: Colors.white),
            onPressed: () => _showDeleteConfirmation(context),
          ),
        ],
      ),
      body: SingleChildScrollView(
        child: Column(
          children: [
            // Header Section
            Container(
              width: double.infinity,
              color: AppTheme.primary,
              padding: const EdgeInsets.only(left: 24, right: 24, bottom: 32),
              child: Column(
                children: [
                  Container(
                    width: 80,
                    height: 80,
                    decoration: const BoxDecoration(
                      color: Colors.white,
                      shape: BoxShape.circle,
                    ),
                    child: Center(
                      child: SvgPicture.asset(
                        _getMedicineIcon(form),
                        width: 40,
                        height: 40,
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(
                        medicine['brandName'] ?? 'Unknown',
                        style: const TextStyle(
                          fontSize: 24,
                          fontWeight: FontWeight.bold,
                          color: Colors.white,
                        ),
                      ),
                      const SizedBox(width: 8),
                      TTSButton(medicine: medicine, getLocalizedUsage: _getLocalizedUsage),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                    decoration: BoxDecoration(
                      color: Colors.white.withOpacity(0.2),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Text(
                      form.toUpperCase(),
                      style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
                    ),
                  ),
                ],
              ),
            ),
            
            // Content Sections
            Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _buildSectionTitle(
                    AppLocalizations.of(context)!.medicineDetailMedicalInfo,
                    trailing: TTSButton(
                      medicine: medicine,
                      getLocalizedUsage: _getLocalizedUsage,
                      iconColor: Colors.black,
                      medicalInfoOnly: true,
                    ),
                  ),
                  _buildCard([
                    _buildInfoRow(AppLocalizations.of(context)!.medicineDetailGenericName, medicine['genericName'] ?? AppLocalizations.of(context)!.na, Icons.medical_information),
                    const Divider(),
                    _buildInfoRow(AppLocalizations.of(context)!.medicineDetailStrength, medicine['strength'] ?? AppLocalizations.of(context)!.na, Icons.fitness_center),
                    const Divider(),
                    FutureBuilder<String>(
                      future: _getLocalizedUsage(),
                      builder: (context, snapshot) {
                        return _buildInfoRow(AppLocalizations.of(context)!.medicineDetailGeneralUsage, snapshot.data ?? 'Loading...', Icons.info_outline);
                      },
                    ),
                    const Divider(),
                    _buildInfoRow(AppLocalizations.of(context)!.medicineDetailPrescription, (medicine['isPrescriptionRequired'] == true) ? AppLocalizations.of(context)!.medicineDetailRequired : AppLocalizations.of(context)!.medicineDetailNotRequired, Icons.assignment),
                  ]),

                  const SizedBox(height: 24),

                  _buildSectionTitle(AppLocalizations.of(context)!.medicineDetailUsageSchedule),
                  _buildCard([
                    _buildInfoRow(AppLocalizations.of(context)!.medicineDetailFrequency, medicine['frequency'] ?? AppLocalizations.of(context)!.na, Icons.calendar_today),
                    const Divider(),
                    _buildInfoRow(AppLocalizations.of(context)!.medicineDetailFromDate, _formatDate(medicine['fromDate'], context), Icons.date_range),
                    const Divider(),
                    _buildInfoRow(AppLocalizations.of(context)!.medicineDetailToDate, medicine['toDate'] != null ? _formatDate(medicine['toDate'], context) : AppLocalizations.of(context)!.medicineDetailOngoing, Icons.date_range),
                    const Divider(),
                    _buildInfoRow(AppLocalizations.of(context)!.medicineDetailExpiryDate, _formatDate(medicine['expiryDate'], context), Icons.warning_amber_rounded, isAlert: true),
                  ]),
                  
                  const SizedBox(height: 24),
                  
                  _buildSectionTitle(AppLocalizations.of(context)!.medicineDetailDosages),
                  _buildCard([
                    _buildDosageRow(AppLocalizations.of(context)!.morning, medicine['dosages']?['morningTime'] ?? '--:--', medicine['dosages']?['morning'] ?? 0, Icons.wb_sunny_outlined, Colors.amber),
                    const Divider(),
                    _buildDosageRow(AppLocalizations.of(context)!.afternoon, medicine['dosages']?['afternoonTime'] ?? '--:--', medicine['dosages']?['afternoon'] ?? 0, Icons.wb_sunny, Colors.amber),
                    const Divider(),
                    _buildDosageRow(AppLocalizations.of(context)!.evening, medicine['dosages']?['eveningTime'] ?? '--:--', medicine['dosages']?['evening'] ?? 0, Icons.nightlight_round, Colors.indigo),
                  ]),

                  const SizedBox(height: 24),
                  
                  _buildSectionTitle(AppLocalizations.of(context)!.medicineDetailProductDetails),
                  _buildCard([
                    _buildInfoRow(AppLocalizations.of(context)!.medicineDetailManufacturer, medicine['manufacturer'] ?? AppLocalizations.of(context)!.na, Icons.business),
                    const Divider(),
                    _buildInfoRow(AppLocalizations.of(context)!.medicineDetailBatchNumber, medicine['batchNumber'] ?? AppLocalizations.of(context)!.na, Icons.numbers),
                    const Divider(),
                    _buildInfoRow(AppLocalizations.of(context)!.medicineDetailPackSize, medicine['packSize'] ?? AppLocalizations.of(context)!.na, Icons.shopping_bag),
                    const Divider(),
                    _buildInfoRow(AppLocalizations.of(context)!.medicineDetailMRP, medicine['mrp'] != null ? '₹${medicine['mrp']}' : AppLocalizations.of(context)!.na, Icons.attach_money),
                  ]),
                  
                  const SizedBox(height: 40),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSectionTitle(String title, {Widget? trailing}) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12, left: 4),
      child: Row(
        children: [
          Flexible(
            child: Text(
              title,
              style: const TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: Color(0xFF1E293B),
              ),
            ),
          ),
          if (trailing != null) ...[
            const SizedBox(width: 4),
            trailing,
          ],
        ],
      ),
    );
  }

  Widget _buildCard(List<Widget> children) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.03),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      padding: const EdgeInsets.all(16),
      child: Column(
        children: children,
      ),
    );
  }

  Widget _buildInfoRow(String label, String value, IconData icon, {bool isAlert = false}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 20, color: isAlert ? Colors.red.shade400 : Colors.grey.shade500),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: TextStyle(fontSize: 13, color: Colors.grey.shade500, fontWeight: FontWeight.w500),
                ),
                const SizedBox(height: 4),
                Text(
                  value,
                  style: TextStyle(
                    fontSize: 15,
                    color: isAlert ? Colors.red.shade700 : const Color(0xFF1E293B),
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildDosageRow(String timeOfDay, String time, int dosage, IconData icon, Color iconColor) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          Icon(icon, size: 24, color: iconColor),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              timeOfDay,
              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: Color(0xFF1E293B)),
            ),
          ),
          if (dosage > 0) ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: AppTheme.primary.withOpacity(0.1),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text(
                time,
                style: const TextStyle(color: AppTheme.primary, fontWeight: FontWeight.bold, fontSize: 13),
              ),
            ),
            const SizedBox(width: 12),
            Text(
              '$dosage Pill(s)',
              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold, color: Color(0xFF1E293B)),
            ),
          ] else ...[
            Text(
              'No dosage',
              style: TextStyle(fontSize: 15, color: Colors.grey.shade500, fontStyle: FontStyle.italic),
            ),
          ],
        ],
      ),
    );
  }
}

class TTSButton extends StatefulWidget {
  final Map<String, dynamic> medicine;
  final Future<String> Function() getLocalizedUsage;
  final Color iconColor;
  final bool medicalInfoOnly;
  
  const TTSButton({
    super.key,
    required this.medicine,
    required this.getLocalizedUsage,
    this.iconColor = Colors.white,
    this.medicalInfoOnly = false,
  });

  @override
  State<TTSButton> createState() => _TTSButtonState();
}

class _TTSButtonState extends State<TTSButton> {
  bool _isPlaying = false;
  final TTSService _ttsService = TTSService();

  @override
  void initState() {
    super.initState();
    _ttsService.setCompletionHandler(() {
      if (mounted) setState(() => _isPlaying = false);
    });
  }

  @override
  void dispose() {
    _ttsService.stop();
    super.dispose();
  }

  Future<void> _toggleTTS() async {
    if (_isPlaying) {
      await _ttsService.stop();
      if (mounted) setState(() => _isPlaying = false);
    } else {
      final l10n = AppLocalizations.of(context)!;
      setState(() => _isPlaying = true);
      String lang = await AuthService().getUserLanguage() ?? 'en';
      String localeCode = 'en';
      if (lang == 'తెలుగు' || lang == 'te') localeCode = 'te';
      if (lang == 'தமிழ்' || lang == 'ta') localeCode = 'ta';
      
      await _ttsService.setLanguage(localeCode);
      final usage = await widget.getLocalizedUsage();

      String text;
      if (widget.medicalInfoOnly) {
        final genericName = (widget.medicine['genericName']?.toString().trim().isNotEmpty ?? false)
            ? widget.medicine['genericName'].toString().trim()
            : l10n.na;
        final strength = (widget.medicine['strength']?.toString().trim().isNotEmpty ?? false)
            ? widget.medicine['strength'].toString().trim()
            : l10n.na;
        final prescription = (widget.medicine['isPrescriptionRequired'] == true)
            ? l10n.medicineDetailRequired
            : l10n.medicineDetailNotRequired;
        text = '${l10n.medicineDetailGenericName}: $genericName. '
            '${l10n.medicineDetailStrength}: $strength. '
            '${l10n.medicineDetailGeneralUsage}: $usage. '
            '${l10n.medicineDetailPrescription}: $prescription.';
      } else {
        final name = widget.medicine['brandName'] ?? 'Unknown';
        final strength = widget.medicine['strength'] ?? '';
        
        // Determine frequency string based on dosage arrays vs frequency string
        String dosageStr = '';
        if (widget.medicine['dosages'] != null) {
          final d = widget.medicine['dosages'];
          List<String> times = [];
          if (d['morning'] != null && d['morning'] > 0) times.add('${d['morning']} morning');
          if (d['afternoon'] != null && d['afternoon'] > 0) times.add('${d['afternoon']} afternoon');
          if (d['evening'] != null && d['evening'] > 0) times.add('${d['evening']} evening');
          if (times.isNotEmpty) {
             dosageStr = times.join(', ');
          }
        }
        if (dosageStr.isEmpty) {
          dosageStr = widget.medicine['frequency'] ?? '';
        }
        
        text = '$name $strength. Take $dosageStr. $usage';
        if (widget.medicine['isPrescriptionRequired'] == true) {
          text += ' Safety Alert: Prescription required.';
        }
        if (widget.medicine['expiryDate'] != null) {
          String expiry = DateFormat('MMMM yyyy').format((widget.medicine['expiryDate'] as Timestamp).toDate());
          text += ' Expires $expiry.';
        }
      }

      if (!mounted) return;
      await _ttsService.speak(text);
    }
  }

  @override
  Widget build(BuildContext context) {
    return IconButton(
      icon: Icon(_isPlaying ? Icons.stop_circle : Icons.volume_up, color: widget.iconColor),
      onPressed: _toggleTTS,
    );
  }
}

