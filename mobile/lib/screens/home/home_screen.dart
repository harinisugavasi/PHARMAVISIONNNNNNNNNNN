import 'dart:io';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:provider/provider.dart';
import 'package:pharma_vision_app/l10n/app_localizations.dart';
import '../../theme/app_theme.dart';
import '../../core/auth_service.dart';
import '../../core/medicine_service.dart';
import '../../core/language_provider.dart';
import '../../services/profile_image_cache_service.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  DateTime _selectedDate = DateTime.now();
  late List<DateTime> _currentWeek;
  
  bool _isCalendarExpanded = false;
  late DateTime _displayedMonth;
  String _currentLanguage = 'en';
  File? _cachedAvatarFile;

  @override
  void initState() {
    super.initState();
    _displayedMonth = DateTime(_selectedDate.year, _selectedDate.month);
    _generateCurrentWeek();
    _loadCachedProfileAvatar();
  }

  Future<void> _loadCachedProfileAvatar() async {
    final user = AuthService().currentUser;
    final photoUrl = user?.photoURL;
    if (user == null || photoUrl == null || photoUrl.isEmpty) return;

    final cacheService = ProfileImageCacheService();
    final cached = await cacheService.getCachedFile(user.uid, photoUrl);
    if (cached != null) {
      if (mounted) {
        setState(() => _cachedAvatarFile = cached);
      }
      return;
    }

    final downloaded = await cacheService.fetchAndCache(user.uid, photoUrl);
    if (downloaded != null && mounted) {
      setState(() => _cachedAvatarFile = downloaded);
    }
  }

  Future<void> _changeLanguage(String newLanguage) async {
    context.read<LanguageProvider>().setLocale(Locale(newLanguage));
    await AuthService().saveUserLanguage(newLanguage);
  }

  void _generateCurrentWeek() {
    final targetDate = _selectedDate;
    final monday = targetDate.subtract(Duration(days: targetDate.weekday - 1));
    _currentWeek = List.generate(7, (index) => monday.add(Duration(days: index)));
  }

  _DateState _getDateState(DateTime date) {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final target = DateTime(date.year, date.month, date.day);
    final selected = DateTime(_selectedDate.year, _selectedDate.month, _selectedDate.day);
    
    if (target.isAtSameMomentAs(selected)) return _DateState.current;
    if (target.isBefore(today)) return _DateState.pastBlue;
    return _DateState.future;
  }

  // Removing _showFullCalendar as we are building custom inline calendar.

  void _showProfileOptions(BuildContext context) {
    final user = AuthService().currentUser;
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(24.0),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                CircleAvatar(
                  radius: 32,
                  backgroundImage: _cachedAvatarFile != null
                      ? FileImage(_cachedAvatarFile!)
                      : (user?.photoURL != null ? NetworkImage(user!.photoURL!) as ImageProvider : null),
                  child: (_cachedAvatarFile == null && user?.photoURL == null)
                      ? const Icon(Icons.person, size: 32)
                      : null,
                ),
                const SizedBox(height: 16),
                Text(
                  AppLocalizations.of(context)!.homeHello(user?.displayName ?? 'User'),
                  style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: Color(0xFF1E293B)),
                ),
                if (user?.email != null) ...[
                  const SizedBox(height: 4),
                  Text(
                    user!.email!,
                    style: TextStyle(fontSize: 14, color: Colors.grey.shade600),
                  ),
                ],
                const SizedBox(height: 24),
                SizedBox(
                  width: double.infinity,
                  height: 48,
                  child: ElevatedButton.icon(
                    icon: const Icon(Icons.logout, color: Colors.white),
                    label: Text(AppLocalizations.of(context)!.logout, style: const TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.bold)),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Colors.red.shade400,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                    onPressed: () async {
                      Navigator.pop(context);
                      await AuthService().signOut();
                      if (context.mounted) {
                        context.go('/login');
                      }
                    },
                  ),
                ),
                const SizedBox(height: 14),
                Text(
                  'v-1.0.0',
                  style: TextStyle(
                    fontSize: 12,
                    color: Colors.grey.shade500,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
        );
      },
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

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.surfaceContainerLowest,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            _buildHeader(context),
            Expanded(
              child: StreamBuilder<List<Map<String, dynamic>>>(
                stream: MedicineService().getMedicines(),
                builder: (context, snapshot) {
                  if (snapshot.connectionState == ConnectionState.waiting) {
                    return const Center(child: CircularProgressIndicator());
                  }
                  if (snapshot.hasError) {
                    return Center(child: Text('Error: ${snapshot.error}'));
                  }
                  
                  final medicines = snapshot.data ?? [];
                  
                  final activeMedicines = medicines.where((med) {
                    if (med['fromDate'] == null || med['expiryDate'] == null) return false;
                    
                    final fromDate = (med['fromDate'] as Timestamp).toDate();
                    final toDate = med['toDate'] != null ? (med['toDate'] as Timestamp).toDate() : null;
                    final expiryDate = (med['expiryDate'] as Timestamp).toDate();
                    
                    final target = DateTime(_selectedDate.year, _selectedDate.month, _selectedDate.day);
                    final from = DateTime(fromDate.year, fromDate.month, fromDate.day);
                    
                    if (target.isBefore(from)) return false;
                    
                    if (toDate != null) {
                      final to = DateTime(toDate.year, toDate.month, toDate.day);
                      if (target.isAfter(to)) return false;
                    } else {
                      final expiry = DateTime(expiryDate.year, expiryDate.month, expiryDate.day);
                      if (target.isAfter(expiry)) return false;
                    }
                    
                    final frequency = med['frequency'] as String? ?? 'Everyday';
                    if (frequency == 'Every 2 days') {
                      final difference = target.difference(from).inDays;
                      if (difference % 2 != 0) return false;
                    }
                    
                    return true;
                  }).toList();

                  final morningMeds = activeMedicines.where((m) => (m['dosages']['morning'] ?? 0) > 0).toList();
                  final afternoonMeds = activeMedicines.where((m) => (m['dosages']['afternoon'] ?? 0) > 0).toList();
                  final eveningMeds = activeMedicines.where((m) => (m['dosages']['evening'] ?? 0) > 0).toList();

                  final isToday = _selectedDate.year == DateTime.now().year && 
                                  _selectedDate.month == DateTime.now().month && 
                                  _selectedDate.day == DateTime.now().day;

                  return ListView(
                    padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
                    children: [
                      if (morningMeds.isNotEmpty) ...[
                        _buildTimeSection(AppLocalizations.of(context)!.morning, Icons.wb_sunny_outlined, Colors.amber),
                        const SizedBox(height: 12),
                        ...morningMeds.map((m) => Padding(
                          padding: const EdgeInsets.only(bottom: 12),
                          child: _buildMedicineCard(
                            time: m['dosages']['morningTime'] ?? '08:00',
                            name: m['brandName'] ?? 'Unknown',
                            dosage: AppLocalizations.of(context)!.pills(m['dosages']['morning'].toString()),
                            isActive: isToday,
                            medicineForm: m['medicineForm'] ?? 'unknown',
                            onTap: () => context.push('/medicine_detail', extra: m),
                          ),
                        )),
                        const SizedBox(height: 20),
                      ],
                      if (afternoonMeds.isNotEmpty) ...[
                        _buildTimeSection(AppLocalizations.of(context)!.afternoon, Icons.wb_sunny, Colors.amber),
                        const SizedBox(height: 12),
                        ...afternoonMeds.map((m) => Padding(
                          padding: const EdgeInsets.only(bottom: 12),
                          child: _buildMedicineCard(
                            time: m['dosages']['afternoonTime'] ?? '13:00',
                            name: m['brandName'] ?? 'Unknown',
                            dosage: AppLocalizations.of(context)!.pills(m['dosages']['afternoon'].toString()),
                            isActive: isToday,
                            medicineForm: m['medicineForm'] ?? 'unknown',
                            onTap: () => context.push('/medicine_detail', extra: m),
                          ),
                        )),
                        const SizedBox(height: 20),
                      ],
                      if (eveningMeds.isNotEmpty) ...[
                        _buildTimeSection(AppLocalizations.of(context)!.evening, Icons.nightlight_round, Colors.amber.shade700),
                        const SizedBox(height: 12),
                        ...eveningMeds.map((m) => Padding(
                          padding: const EdgeInsets.only(bottom: 12),
                          child: _buildMedicineCard(
                            time: m['dosages']['eveningTime'] ?? '20:00',
                            name: m['brandName'] ?? 'Unknown',
                            dosage: AppLocalizations.of(context)!.pills(m['dosages']['evening'].toString()),
                            isActive: isToday,
                            medicineForm: m['medicineForm'] ?? 'unknown',
                            onTap: () => context.push('/medicine_detail', extra: m),
                          ),
                        )),
                        const SizedBox(height: 20),
                      ],
                      if (morningMeds.isEmpty && afternoonMeds.isEmpty && eveningMeds.isEmpty)
                        Center(
                          child: Padding(
                            padding: const EdgeInsets.only(top: 40),
                            child: Text(
                              AppLocalizations.of(context)!.homeNoMedicines,
                              style: const TextStyle(color: Colors.grey, fontSize: 16),
                            ),
                          ),
                        )
                    ],
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildHeader(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: const BorderRadius.only(
          bottomLeft: Radius.circular(32),
          bottomRight: Radius.circular(32),
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.04),
            blurRadius: 15,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              GestureDetector(
                onTap: () => _showProfileOptions(context),
                child: Container(
                  width: 48,
                  height: 48,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(color: Colors.grey.shade300, width: 1.5),
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: _cachedAvatarFile != null
                      ? Image.file(_cachedAvatarFile!, fit: BoxFit.cover)
                      : (AuthService().currentUser?.photoURL != null
                          ? Image.network(AuthService().currentUser!.photoURL!, fit: BoxFit.cover)
                          : Icon(Icons.person_outline, color: Colors.grey.shade600, size: 24)),
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Text(
                  AppLocalizations.of(context)!.homeHello(AuthService().currentUser?.displayName ?? 'User'),
                  style: const TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF1E293B),
                  ),
                ),
              ),
              _buildLanguageSwitcher(context),
            ],
          ),
          const SizedBox(height: 24),
          
          Text(
            AppLocalizations.of(context)!.homeToday(DateFormat('d MMM').format(DateTime.now())),
            style: Theme.of(context).textTheme.displayMedium?.copyWith(
              color: const Color(0xFF1E293B),
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 20),
          
          if (_isCalendarExpanded) ...[
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                IconButton(
                  icon: const Icon(Icons.chevron_left, color: Color(0xFF1E293B)),
                  onPressed: () {
                    setState(() {
                      _displayedMonth = DateTime(_displayedMonth.year, _displayedMonth.month - 1);
                    });
                  },
                ),
                Text(
                  DateFormat('MMMM yyyy').format(_displayedMonth),
                  style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: Color(0xFF1E293B)),
                ),
                IconButton(
                  icon: const Icon(Icons.chevron_right, color: Color(0xFF1E293B)),
                  onPressed: () {
                    setState(() {
                      _displayedMonth = DateTime(_displayedMonth.year, _displayedMonth.month + 1);
                    });
                  },
                ),
              ],
            ),
            const SizedBox(height: 16),
            _buildMonthGrid(),
          ] else ...[
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: _currentWeek.map((date) {
                return GestureDetector(
                  onTap: () {
                    setState(() {
                      _selectedDate = date;
                    });
                  },
                  child: _buildDateColumn(
                    DateFormat('E').format(date),
                    date.day.toString(),
                    _getDateState(date),
                  ),
                );
              }).toList(),
            ),
          ],
          const SizedBox(height: 16),
          
          GestureDetector(
            onTap: () {
              setState(() {
                _isCalendarExpanded = !_isCalendarExpanded;
                if (_isCalendarExpanded) {
                  _displayedMonth = DateTime(_selectedDate.year, _selectedDate.month);
                }
              });
            },
            behavior: HitTestBehavior.opaque,
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 8.0),
              child: Center(
                child: Container(
                  width: 32,
                  height: 4,
                  decoration: BoxDecoration(
                    color: Colors.grey.shade300,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildLanguageSwitcher(BuildContext context) {
    final currentLanguage = context.watch<LanguageProvider>().locale.languageCode;
    return Container(
      height: 36,
      padding: const EdgeInsets.symmetric(horizontal: 12),
      decoration: BoxDecoration(
        color: AppTheme.secondaryContainer,
        borderRadius: BorderRadius.circular(18),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          value: currentLanguage,
          icon: const Icon(Icons.arrow_drop_down, color: AppTheme.onSecondaryContainer),
          style: TextStyle(
            color: AppTheme.onSecondaryContainer,
            fontWeight: FontWeight.bold,
            fontSize: 12,
          ),
          onChanged: (String? newValue) {
            if (newValue != null) {
              _changeLanguage(newValue);
            }
          },
          items: const [
            DropdownMenuItem(value: 'en', child: Text('English')),
            DropdownMenuItem(value: 'te', child: Text('తెలుగు')),
            DropdownMenuItem(value: 'ta', child: Text('தமிழ்')),
          ],
        ),
      ),
    );
  }

  Widget _buildMonthGrid() {
    final firstDayOfMonth = DateTime(_displayedMonth.year, _displayedMonth.month, 1);
    final daysInMonth = DateTime(_displayedMonth.year, _displayedMonth.month + 1, 0).day;
    
    final firstWeekday = firstDayOfMonth.weekday;
    final headers = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    final days = <Widget>[];
    
    for (int i = 1; i < firstWeekday; i++) {
      days.add(const SizedBox(width: 36, height: 36));
    }
    
    for (int i = 1; i <= daysInMonth; i++) {
      final date = DateTime(_displayedMonth.year, _displayedMonth.month, i);
      days.add(
        GestureDetector(
          onTap: () {
            setState(() {
              _selectedDate = date;
              _generateCurrentWeek();
              _isCalendarExpanded = false;
            });
          },
          child: _buildDateColumn('', date.day.toString(), _getDateState(date), isGrid: true),
        ),
      );
    }
    
    return GestureDetector(
      onHorizontalDragEnd: (details) {
        if (details.primaryVelocity! > 0) {
          setState(() {
            _displayedMonth = DateTime(_displayedMonth.year, _displayedMonth.month - 1);
          });
        } else if (details.primaryVelocity! < 0) {
          setState(() {
            _displayedMonth = DateTime(_displayedMonth.year, _displayedMonth.month + 1);
          });
        }
      },
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: headers.map((h) => Expanded(
              child: Center(
                child: Text(
                  h,
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w500, color: Colors.grey.shade500),
                ),
              ),
            )).toList(),
          ),
          const SizedBox(height: 12),
          GridView.count(
            crossAxisCount: 7,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 16,
            crossAxisSpacing: 0,
            children: days,
          ),
        ],
      ),
    );
  }

  Widget _buildDateColumn(String day, String date, _DateState state, {bool isGrid = false}) {
    Color borderColor;
    Color bgColor;
    Color textColor;
    
    switch (state) {
      case _DateState.pastRed:
        borderColor = Colors.red.shade700;
        bgColor = Colors.white;
        textColor = Colors.black87;
        break;
      case _DateState.pastBlue:
        borderColor = AppTheme.primary;
        bgColor = Colors.white;
        textColor = Colors.black87;
        break;
      case _DateState.current:
        borderColor = AppTheme.primary;
        bgColor = AppTheme.primary;
        textColor = Colors.white;
        break;
      case _DateState.future:
        borderColor = Colors.grey.shade300;
        bgColor = Colors.white;
        textColor = Colors.grey.shade500;
        break;
    }

    final circle = Container(
      width: 36,
      height: 36,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: bgColor,
        border: Border.all(color: borderColor, width: 1.5),
      ),
      alignment: Alignment.center,
      child: Text(
        date,
        style: TextStyle(
          fontSize: 14,
          fontWeight: FontWeight.w600,
          color: textColor,
        ),
      ),
    );

    if (isGrid) {
      return Center(child: circle);
    }

    return Column(
      children: [
        Text(
          day,
          style: TextStyle(
            fontSize: 12,
            fontWeight: state == _DateState.current ? FontWeight.w600 : FontWeight.w500,
            color: state == _DateState.current ? AppTheme.primary : (state == _DateState.future ? Colors.grey.shade500 : Colors.black87),
          ),
        ),
        const SizedBox(height: 12),
        circle,
      ],
    );
  }

  Widget _buildTimeSection(String title, IconData icon, Color iconColor) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Icon(icon, color: iconColor, size: 20),
        const SizedBox(width: 8),
        Text(
          title,
          style: const TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w600,
            color: Color(0xFF1E293B),
          ),
        ),
      ],
    );
  }

  Widget _buildMedicineCard({
    required String time,
    required String name,
    required String dosage,
    required bool isActive,
    required String medicineForm,
    VoidCallback? onTap,
  }) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: isActive ? Border.all(color: AppTheme.primary.withValues(alpha: 0.5), width: 1) : null,
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.03),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          child: IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (isActive)
                  Container(
                    width: 4,
                    color: AppTheme.primary,
                  ),
                
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          time,
                          style: const TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.bold,
                            color: Color(0xFF1E293B),
                          ),
                        ),
                        const SizedBox(height: 12),
                        Row(
                          children: [
                            Container(
                              width: 40,
                              height: 40,
                              decoration: BoxDecoration(
                                color: Colors.grey.shade50,
                                shape: BoxShape.circle,
                              ),
                              child: Center(
                                child: SvgPicture.asset(
                                  _getMedicineIcon(medicineForm),
                                  width: 24,
                                  height: 24,
                                ),
                              ),
                            ),
                            const SizedBox(width: 16),
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  name,
                                  style: const TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w600,
                                    color: Color(0xFF1E293B),
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  dosage,
                                  style: TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w500,
                                    color: Colors.grey.shade500,
                                    letterSpacing: 0.5,
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

enum _DateState {
  pastRed,
  pastBlue,
  current,
  future,
}
