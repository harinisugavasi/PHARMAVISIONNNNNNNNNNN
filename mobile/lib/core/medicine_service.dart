import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';

class MedicineService {
  final FirebaseFirestore _firestore = FirebaseFirestore.instance;
  final FirebaseAuth _auth = FirebaseAuth.instance;

  Future<String> addMedicine({
    required String brandName,
    required String frequency,
    required DateTime fromDate,
    DateTime? toDate,
    required DateTime expiryDate,
    required bool isStandardReminder,
    required int morningDosage,
    required int afternoonDosage,
    required int eveningDosage,
    String? morningTime,
    String? afternoonTime,
    String? eveningTime,
    String? genericName,
    String? strength,
    String? medicineForm,
    String? manufacturer,
    String? batchNumber,
    num? mrp,
    String? packSize,
    bool? isPrescriptionRequired,
    dynamic generalUsage,
  }) async {
    final user = _auth.currentUser;
    if (user == null) {
      throw Exception('User is not logged in');
    }

    final data = {
      'userId': user.uid,
      'brandName': brandName,
      'frequency': frequency,
      'fromDate': Timestamp.fromDate(fromDate),
      'toDate': toDate != null ? Timestamp.fromDate(toDate) : null,
      'expiryDate': Timestamp.fromDate(expiryDate),
      'isStandardReminder': isStandardReminder,
      'dosages': {
        'morning': morningDosage,
        'afternoon': afternoonDosage,
        'evening': eveningDosage,
        'morningTime': morningTime,
        'afternoonTime': afternoonTime,
        'eveningTime': eveningTime,
      },
      'genericName': genericName,
      'strength': strength,
      'medicineForm': medicineForm,
      'manufacturer': manufacturer,
      'batchNumber': batchNumber,
      'mrp': mrp,
      'packSize': packSize,
      'isPrescriptionRequired': isPrescriptionRequired,
      'generalUsage': generalUsage,
      'createdAt': FieldValue.serverTimestamp(),
    };

    final docRef = await _firestore.collection('medicines').add(data);
    return docRef.id;
  }

  Stream<List<Map<String, dynamic>>> getMedicines() {
    final user = _auth.currentUser;
    if (user == null) {
      return Stream.value([]);
    }
    return _firestore
        .collection('medicines')
        .where('userId', isEqualTo: user.uid)
        .snapshots()
        .map((snapshot) {
      return snapshot.docs.map((doc) {
        final data = doc.data();
        data['id'] = doc.id;
        return data;
      }).toList();
    });
  }

  Future<void> deleteMedicine(String id) async {
    final user = _auth.currentUser;
    if (user == null) {
      throw Exception('User is not logged in');
    }
    await _firestore.collection('medicines').doc(id).delete();
  }
}
