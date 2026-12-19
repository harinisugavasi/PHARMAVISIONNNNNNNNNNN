import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:pharma_vision_app/l10n/app_localizations.dart';
import '../../core/medicine_service.dart';
import '../../theme/app_theme.dart';

class MedicinesScreen extends StatefulWidget {
  const MedicinesScreen({super.key});

  @override
  State<MedicinesScreen> createState() => _MedicinesScreenState();
}

class _MedicinesScreenState extends State<MedicinesScreen> {
  String _searchQuery = '';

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

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.surfaceContainerLowest,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        title: Text(
          AppLocalizations.of(context)!.medicinesMyMedicines,
          style: const TextStyle(color: Color(0xFF1E293B), fontWeight: FontWeight.bold),
        ),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(70),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            child: TextField(
              decoration: InputDecoration(
                hintText: AppLocalizations.of(context)!.medicinesSearch,
                prefixIcon: const Icon(Icons.search, color: Colors.grey),
                filled: true,
                fillColor: const Color(0xFFF1F5F9),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide.none,
                ),
                contentPadding: const EdgeInsets.symmetric(vertical: 0),
              ),
              onChanged: (value) {
                setState(() {
                  _searchQuery = value.toLowerCase();
                });
              },
            ),
          ),
        ),
      ),
      body: StreamBuilder<List<Map<String, dynamic>>>(
        stream: MedicineService().getMedicines(),
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snapshot.hasError) {
            return Center(child: Text('Error: ${snapshot.error}'));
          }

          var medicines = snapshot.data ?? [];
          
          if (_searchQuery.isNotEmpty) {
            medicines = medicines.where((m) {
              final name = (m['brandName'] ?? '').toString().toLowerCase();
              return name.contains(_searchQuery);
            }).toList();
          }

          if (medicines.isEmpty) {
            return Center(
              child: Text(
                AppLocalizations.of(context)!.medicinesNoMedicines,
                style: const TextStyle(color: Colors.grey, fontSize: 16),
              ),
            );
          }

          final now = DateTime.now();
          final today = DateTime(now.year, now.month, now.day);
          
          final active = <Map<String, dynamic>>[];
          final expiringSoon = <Map<String, dynamic>>[];
          final expired = <Map<String, dynamic>>[];

          for (var med in medicines) {
            if (med['expiryDate'] == null) continue;
            final expiryDate = (med['expiryDate'] as Timestamp).toDate();
            final expiryDay = DateTime(expiryDate.year, expiryDate.month, expiryDate.day);
            
            if (expiryDay.isBefore(today)) {
              expired.add(med);
            } else if (expiryDay.difference(today).inDays <= 30) {
              expiringSoon.add(med);
            } else {
              active.add(med);
            }
          }

          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              if (active.isNotEmpty) ...[
                _buildSectionHeader(AppLocalizations.of(context)!.medicinesActive, showInfo: true),
                ...active.map((m) => _buildMedicineCard(m, 'Active', Colors.green)),
                const SizedBox(height: 24),
              ],
              if (expiringSoon.isNotEmpty) ...[
                _buildSectionHeader(AppLocalizations.of(context)!.medicinesExpiringSoon),
                ...expiringSoon.map((m) => _buildMedicineCard(m, 'Expiring Soon', Colors.orange)),
                const SizedBox(height: 24),
              ],
              if (expired.isNotEmpty) ...[
                _buildSectionHeader(AppLocalizations.of(context)!.medicinesExpired),
                ...expired.map((m) => _buildMedicineCard(m, 'Expired', Colors.red)),
                const SizedBox(height: 24),
              ],
            ],
          );
        },
      ),
    );
  }

  Widget _buildSectionHeader(String title, {bool showInfo = false}) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            title,
            style: const TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: Color(0xFF1E293B),
            ),
          ),
          if (showInfo) ...[
            const SizedBox(width: 8),
            GestureDetector(
              onTap: () {
                showDialog(
                  context: context,
                  builder: (ctx) => AlertDialog(
                    title: const Text('Expiry Tracking', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                    content: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Medications are automatically grouped based on their expiry date:',
                          style: TextStyle(fontSize: 14),
                        ),
                        const SizedBox(height: 16),
                        _buildInfoDialogRow('Active', 'Safe to consume', Colors.green),
                        const SizedBox(height: 12),
                        _buildInfoDialogRow('Expiring Soon', 'Expiring within the next 30 days', Colors.orange),
                        const SizedBox(height: 12),
                        _buildInfoDialogRow('Expired', 'Already past their expiry date', Colors.red),
                      ],
                    ),
                    actions: [
                      TextButton(
                        onPressed: () => Navigator.pop(ctx),
                        child: const Text('Got it'),
                      ),
                    ],
                  ),
                );
              },
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: Colors.blue.shade50,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: Colors.blue.shade100),
                ),
                child: Row(
                  children: [
                    Icon(Icons.info_outline, size: 14, color: Colors.blue.shade700),
                    const SizedBox(width: 4),
                    Text('Info', style: TextStyle(fontSize: 11, color: Colors.blue.shade700, fontWeight: FontWeight.bold)),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildInfoDialogRow(String tag, String desc, Color color) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 95,
          child: Align(
            alignment: Alignment.centerLeft,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: color.withOpacity(0.1),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text(
                tag,
                style: TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.bold,
                  color: color,
                ),
              ),
            ),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Text(
            desc,
            style: const TextStyle(fontSize: 13, color: Colors.black87),
          ),
        ),
      ],
    );
  }

  Widget _buildStatusTag(BuildContext context, String status) {
    Color color;
    Color bgColor;
    String text;

    switch (status) {
      case 'Active':
        color = Colors.green.shade700;
        bgColor = Colors.green.shade50;
        text = AppLocalizations.of(context)!.medicinesActive;
        break;
      case 'Expiring Soon':
        color = Colors.orange.shade700;
        bgColor = Colors.orange.shade50;
        text = AppLocalizations.of(context)!.medicinesExpiringSoon;
        break;
      case 'Expired':
        color = Colors.red.shade700;
        bgColor = Colors.red.shade50;
        text = AppLocalizations.of(context)!.medicinesExpired;
        break;
      default:
        color = Colors.grey.shade700;
        bgColor = Colors.grey.shade50;
        text = status;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: color.withOpacity(0.3)),
      ),
      child: Text(
        text,
        style: TextStyle(
          color: color,
          fontSize: 12,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }

  Widget _buildMedicineCard(Map<String, dynamic> medicine, String status, Color statusColor) {
    final form = medicine['medicineForm'] as String? ?? 'unknown';
    
    return Card(
      elevation: 0,
      margin: const EdgeInsets.only(bottom: 12),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: Colors.grey.shade200),
      ),
      color: Colors.white,
      child: InkWell(
        onTap: () {
          context.push('/medicine_detail', extra: medicine);
        },
        borderRadius: BorderRadius.circular(16),
        child: Padding(
          padding: const EdgeInsets.all(16.0),
          child: Row(
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: Colors.grey.shade50,
                  shape: BoxShape.circle,
                ),
                child: Center(
                  child: SvgPicture.asset(
                    _getMedicineIcon(form),
                    width: 28,
                    height: 28,
                  ),
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      medicine['brandName'] ?? 'Unknown',
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                        color: Color(0xFF1E293B),
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      medicine['genericName'] ?? AppLocalizations.of(context)!.na,
                      style: TextStyle(
                        fontSize: 13,
                        color: Colors.grey.shade600,
                      ),
                    ),
                  ],
                ),
              ),
              _buildStatusTag(context, status),
            ],
          ),
        ),
      ),
    );
  }
}
