import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { clampList, clampText, generateSafeId, getTodayISO } from '../lib/formatters';
import { seedSampleDojangData } from '../lib/seedDojang';
import {
  AthleteSwot,
  AttendanceRecord,
  DojangSettings,
  FinanceTransaction,
  LiveMatch,
  MatchHistoryRecord,
  Payment,
  PhysicalTest,
  Rival,
  Schedule,
  Student,
  TrainingLog,
  TrainingMaterial,
  WhatsAppLog,
} from '../types/dojang';

export function useDojangData() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const [settings, setSettings] = useState<DojangSettings | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [materials, setMaterials] = useState<TrainingMaterial[]>([]);
  const [trainingLogs, setTrainingLogs] = useState<TrainingLog[]>([]);
  const [physicalTests, setPhysicalTests] = useState<PhysicalTest[]>([]);
  const [athleteSwots, setAthleteSwots] = useState<AthleteSwot[]>([]);
  const [rivals, setRivals] = useState<Rival[]>([]);
  const [liveMatches, setLiveMatches] = useState<LiveMatch[]>([]);
  const [matchHistory, setMatchHistory] = useState<MatchHistoryRecord[]>([]);
  const [whatsappLogs, setWhatsappLogs] = useState<WhatsAppLog[]>([]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        setLoading(false);
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid ?? null;

  const fetchCollection = useCallback(
    async <T extends { id: string }>(colName: string, maxDocs = 100): Promise<T[]> => {
      if (!uid) return [];
      try {
        const q = query(collection(db, colName), where('ownerId', '==', uid), limit(maxDocs));
        const snap = await getDocs(q);
        return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) })) as T[];
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, colName);
      }
    },
    [uid],
  );

  const loadAllStaticCollections = useCallback(async () => {
    if (!uid) return;
    setLoading(true);
    try {
      const settingsSnap = await getDoc(doc(db, 'dojangSettings', uid)).catch((error) => {
        handleFirestoreError(error, OperationType.GET, `dojangSettings/${uid}`);
      });

      if (settingsSnap && settingsSnap.exists()) {
        setSettings({ id: settingsSnap.id, ...(settingsSnap.data() as Omit<DojangSettings, 'id'>) });
      } else {
        setSettings(null);
      }

      const [
        stuList,
        payList,
        txList,
        schList,
        attList,
        matList,
        logList,
        physList,
        swotList,
        rivList,
        histList,
        waList,
      ] = await Promise.all([
        fetchCollection<Student>('students', 120),
        fetchCollection<Payment>('payments', 150),
        fetchCollection<FinanceTransaction>('financeTransactions', 150),
        fetchCollection<Schedule>('schedules', 40),
        fetchCollection<AttendanceRecord>('attendance', 200),
        fetchCollection<TrainingMaterial>('trainingMaterials', 80),
        fetchCollection<TrainingLog>('trainingLogs', 120),
        fetchCollection<PhysicalTest>('physicalTests', 150),
        fetchCollection<AthleteSwot>('athleteSwots', 80),
        fetchCollection<Rival>('rivals', 60),
        fetchCollection<MatchHistoryRecord>('matchHistory', 120),
        fetchCollection<WhatsAppLog>('whatsappLogs', 80),
      ]);

      setStudents(stuList.sort((a, b) => a.fullName.localeCompare(b.fullName)));
      setPayments(payList.sort((a, b) => b.monthKey.localeCompare(a.monthKey)));
      setTransactions(txList.sort((a, b) => b.date.localeCompare(a.date)));
      setSchedules(schList);
      setAttendance(attList.sort((a, b) => b.date.localeCompare(a.date)));
      setMaterials(matList.sort((a, b) => b.date.localeCompare(a.date)));
      setTrainingLogs(logList.sort((a, b) => b.date.localeCompare(a.date)));
      setPhysicalTests(physList.sort((a, b) => b.date.localeCompare(a.date)));
      setAthleteSwots(swotList);
      setRivals(rivList);
      setMatchHistory(histList.sort((a, b) => b.date.localeCompare(a.date)));
      setWhatsappLogs(waList.sort((a, b) => b.sentDate.localeCompare(a.sentDate)));
    } finally {
      setLoading(false);
    }
  }, [uid, fetchCollection]);

  useEffect(() => {
    if (!authReady || !uid) return;
    loadAllStaticCollections();
  }, [authReady, uid, loadAllStaticCollections]);

  // Real-time listener strictly for live Kyorugi match stats
  useEffect(() => {
    if (!authReady || !uid) {
      setLiveMatches([]);
      return;
    }
    const q = query(collection(db, 'liveMatches'), where('ownerId', '==', uid), limit(20));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<LiveMatch, 'id'>),
        }));
        setLiveMatches(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'liveMatches');
      },
    );
    return unsubscribe;
  }, [authReady, uid]);

  const handleLoadSampleData = useCallback(async () => {
    if (!uid || seeding) return;
    setSeeding(true);
    try {
      await seedSampleDojangData(uid);
      await loadAllStaticCollections();
    } finally {
      setSeeding(false);
    }
  }, [uid, seeding, loadAllStaticCollections]);

  // --- CRUD Actions ---

  const saveDojangSettings = useCallback(
    async (input: {
      dojangName: string;
      headCoach: string;
      address?: string;
      city?: string;
      logoUrl?: string;
      defaultMonthlyFee: number;
    }) => {
      if (!uid) return;
      const cleanDojangName = clampText(input.dojangName, 120);
      const cleanHeadCoach = clampText(input.headCoach, 100);
      const cleanAddress = clampText(input.address || '', 300);
      const cleanCity = clampText(input.city || '', 100);
      const cleanLogoUrl = (input.logoUrl || '').trim().slice(0, 30000);
      const cleanFee = Math.max(
        0,
        Math.min(100000000, Math.round(Number(input.defaultMonthlyFee) || 0)),
      );

      try {
        const ref = doc(db, 'dojangSettings', uid);
        const existingSnap = await getDoc(ref);
        if (existingSnap.exists()) {
          await updateDoc(ref, {
            dojangName: cleanDojangName,
            headCoach: cleanHeadCoach,
            address: cleanAddress,
            city: cleanCity,
            logoUrl: cleanLogoUrl,
            defaultMonthlyFee: cleanFee,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ownerId: uid,
            dojangName: cleanDojangName,
            headCoach: cleanHeadCoach,
            address: cleanAddress,
            city: cleanCity,
            logoUrl: cleanLogoUrl,
            defaultMonthlyFee: cleanFee,
            sampleSeeded: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        const updatedSnap = await getDoc(ref);
        if (updatedSnap.exists()) {
          setSettings({
            id: updatedSnap.id,
            ...(updatedSnap.data() as Omit<DojangSettings, 'id'>),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `dojangSettings/${uid}`);
      }
    },
    [uid],
  );

  const addStudent = useCallback(
    async (
      input: Omit<Student, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
      createFirstInvoice?: { monthKey: string; dueDate: string },
    ) => {
      if (!uid) return;
      const studentId = generateSafeId('stu');
      const cleanStudent: Record<string, unknown> = {
        ownerId: uid,
        fullName: clampText(input.fullName, 120),
        gender: input.gender,
        whatsapp: clampText(input.whatsapp, 24),
        beltRank: clampText(input.beltRank, 60),
        category: input.category,
        weightClass: clampText(input.weightClass, 40),
        monthlyFee: Math.max(0, Number(input.monthlyFee) || 0),
        status: input.status,
        joinDate: clampText(input.joinDate, 20),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.registrationNumber) {
        cleanStudent.registrationNumber = clampText(input.registrationNumber, 40).toUpperCase();
      }
      if (input.birthDate) cleanStudent.birthDate = clampText(input.birthDate, 20);
      if (input.guardianName) cleanStudent.guardianName = clampText(input.guardianName, 120);
      if (typeof input.weightKg === 'number' && !Number.isNaN(input.weightKg)) cleanStudent.weightKg = input.weightKg;
      if (typeof input.heightCm === 'number' && !Number.isNaN(input.heightCm)) cleanStudent.heightCm = input.heightCm;
      if (input.avatarUrl) cleanStudent.avatarUrl = clampText(input.avatarUrl, 300);

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'students', studentId), cleanStudent);

        if (createFirstInvoice) {
          const payId = generateSafeId('pay');
          batch.set(doc(db, 'payments', payId), {
            ownerId: uid,
            studentId,
            studentName: clampText(input.fullName, 120),
            monthKey: clampText(createFirstInvoice.monthKey, 20),
            amount: Math.max(0, Number(input.monthlyFee) || 0),
            dueDate: clampText(createFirstInvoice.dueDate, 20),
            status: 'belum_lunas',
            notes: 'Tagihan SPP bulan pertama pendaftaran',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        await batch.commit();
        await loadAllStaticCollections();
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `students/${studentId}`);
      }
    },
    [uid, loadAllStaticCollections],
  );

  const updateStudent = useCallback(
    async (id: string, updates: Partial<Omit<Student, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>) => {
      if (!uid) return;
      const existingDoc = students.find((s) => s.id === id);
      if (!existingDoc) return;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.registrationNumber !== undefined) {
        payload.registrationNumber = clampText(updates.registrationNumber, 40).toUpperCase();
      }
      if (updates.fullName !== undefined) payload.fullName = clampText(updates.fullName, 120);
      if (updates.gender !== undefined) payload.gender = updates.gender;
      if (updates.birthDate !== undefined) payload.birthDate = clampText(updates.birthDate, 20);
      if (updates.whatsapp !== undefined) payload.whatsapp = clampText(updates.whatsapp, 24);
      if (updates.guardianName !== undefined) payload.guardianName = clampText(updates.guardianName, 120);
      if (updates.beltRank !== undefined) payload.beltRank = clampText(updates.beltRank, 60);
      if (updates.category !== undefined) payload.category = updates.category;
      if (updates.weightClass !== undefined) payload.weightClass = clampText(updates.weightClass, 40);
      if (updates.weightKg !== undefined) payload.weightKg = Number(updates.weightKg) || 0;
      if (updates.heightCm !== undefined) payload.heightCm = Number(updates.heightCm) || 0;
      if (updates.monthlyFee !== undefined) payload.monthlyFee = Math.max(0, Number(updates.monthlyFee) || 0);
      if (updates.status !== undefined) payload.status = updates.status;
      if (updates.joinDate !== undefined) payload.joinDate = clampText(updates.joinDate, 20);
      if (updates.avatarUrl !== undefined) payload.avatarUrl = clampText(updates.avatarUrl, 300);

      try {
        await updateDoc(doc(db, 'students', id), payload);
        const refreshed = await fetchCollection<Student>('students', 120);
        setStudents(refreshed.sort((a, b) => a.fullName.localeCompare(b.fullName)));
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `students/${id}`);
      }
    },
    [uid, students, fetchCollection],
  );

  const deleteStudent = useCallback(
    async (id: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'students', id));
        setStudents((prev) => prev.filter((s) => s.id !== id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `students/${id}`);
      }
    },
    [uid],
  );

  const addPayment = useCallback(
    async (input: Omit<Payment, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) return;
      const payId = generateSafeId('pay');
      const payload: Record<string, unknown> = {
        ownerId: uid,
        studentId: input.studentId,
        studentName: clampText(input.studentName, 120),
        monthKey: clampText(input.monthKey, 20),
        amount: Math.max(0, Number(input.amount) || 0),
        dueDate: clampText(input.dueDate, 20),
        status: input.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.paidAt) payload.paidAt = clampText(input.paidAt, 30);
      if (input.method) payload.method = clampText(input.method, 40);
      if (input.notes) payload.notes = clampText(input.notes, 300);

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'payments', payId), payload);
        if (input.status === 'lunas') {
          const txId = generateSafeId('tx');
          batch.set(doc(db, 'financeTransactions', txId), {
            ownerId: uid,
            type: 'pemasukan',
            category: 'Iuran Bulanan',
            description: clampText(`Iuran SPP ${input.monthKey} - ${input.studentName}`, 240),
            amount: Math.max(0, Number(input.amount) || 0),
            date: input.paidAt || getTodayISO(),
            paymentId: payId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        const [payList, txList] = await Promise.all([
          fetchCollection<Payment>('payments', 150),
          fetchCollection<FinanceTransaction>('financeTransactions', 150),
        ]);
        setPayments(payList.sort((a, b) => b.monthKey.localeCompare(a.monthKey)));
        setTransactions(txList.sort((a, b) => b.date.localeCompare(a.date)));
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `payments/${payId}`);
      }
    },
    [uid, fetchCollection],
  );

  const markPaymentPaid = useCallback(
    async (payment: Payment, method: string) => {
      if (!uid) return;
      const today = getTodayISO();
      const txId = generateSafeId('tx');
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'payments', payment.id), {
          status: 'lunas',
          paidAt: today,
          method: clampText(method, 40),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'financeTransactions', txId), {
          ownerId: uid,
          type: 'pemasukan',
          category: 'Iuran Bulanan',
          description: clampText(`Iuran SPP ${payment.monthKey} - ${payment.studentName}`, 240),
          amount: Math.max(0, Number(payment.amount) || 0),
          date: today,
          paymentId: payment.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        const [payList, txList] = await Promise.all([
          fetchCollection<Payment>('payments', 150),
          fetchCollection<FinanceTransaction>('financeTransactions', 150),
        ]);
        setPayments(payList.sort((a, b) => b.monthKey.localeCompare(a.monthKey)));
        setTransactions(txList.sort((a, b) => b.date.localeCompare(a.date)));
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `payments/${payment.id}`);
      }
    },
    [uid, fetchCollection],
  );

  const addFinanceTransaction = useCallback(
    async (input: Omit<FinanceTransaction, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) return;
      const txId = generateSafeId('tx');
      try {
        await setDoc(doc(db, 'financeTransactions', txId), {
          ownerId: uid,
          type: input.type,
          category: clampText(input.category, 60),
          description: clampText(input.description, 240),
          amount: Math.max(0, Number(input.amount) || 0),
          date: clampText(input.date, 20),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const txList = await fetchCollection<FinanceTransaction>('financeTransactions', 150);
        setTransactions(txList.sort((a, b) => b.date.localeCompare(a.date)));
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `financeTransactions/${txId}`);
      }
    },
    [uid, fetchCollection],
  );

  const deleteFinanceTransaction = useCallback(
    async (id: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'financeTransactions', id));
        setTransactions((prev) => prev.filter((t) => t.id !== id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `financeTransactions/${id}`);
      }
    },
    [uid],
  );

  const addSchedule = useCallback(
    async (input: Omit<Schedule, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) return;
      const id = generateSafeId('sch');
      const payload: Record<string, unknown> = {
        ownerId: uid,
        dayOfWeek: input.dayOfWeek,
        startTime: clampText(input.startTime, 10),
        endTime: clampText(input.endTime, 10),
        sessionName: clampText(input.sessionName, 120),
        category: clampText(input.category, 60),
        coachName: clampText(input.coachName, 100),
        active: input.active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.matArea) payload.matArea = clampText(input.matArea, 60);
      try {
        await setDoc(doc(db, 'schedules', id), payload);
        const list = await fetchCollection<Schedule>('schedules', 40);
        setSchedules(list);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `schedules/${id}`);
      }
    },
    [uid, fetchCollection],
  );

  const updateSchedule = useCallback(
    async (id: string, updates: Partial<Omit<Schedule, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>) => {
      if (!uid) return;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.dayOfWeek !== undefined) payload.dayOfWeek = updates.dayOfWeek;
      if (updates.startTime !== undefined) payload.startTime = clampText(updates.startTime, 10);
      if (updates.endTime !== undefined) payload.endTime = clampText(updates.endTime, 10);
      if (updates.sessionName !== undefined) payload.sessionName = clampText(updates.sessionName, 120);
      if (updates.category !== undefined) payload.category = clampText(updates.category, 60);
      if (updates.coachName !== undefined) payload.coachName = clampText(updates.coachName, 100);
      if (updates.matArea !== undefined) payload.matArea = clampText(updates.matArea, 60);
      if (updates.active !== undefined) payload.active = updates.active;
      try {
        await updateDoc(doc(db, 'schedules', id), payload);
        const list = await fetchCollection<Schedule>('schedules', 40);
        setSchedules(list);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `schedules/${id}`);
      }
    },
    [uid, fetchCollection],
  );

  const deleteSchedule = useCallback(
    async (id: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'schedules', id));
        setSchedules((prev) => prev.filter((s) => s.id !== id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `schedules/${id}`);
      }
    },
    [uid],
  );

  const recordAttendance = useCallback(
    async (input: {
      date: string;
      scheduleId: string;
      sessionName: string;
      studentId: string;
      studentName: string;
      status: 'Hadir' | 'Izin' | 'Sakit' | 'Alpha';
      note?: string;
    }) => {
      if (!uid) return;
      const existingRec = attendance.find(
        (a) =>
          a.date === input.date &&
          a.scheduleId === input.scheduleId &&
          a.studentId === input.studentId,
      );
      try {
        if (existingRec) {
          await updateDoc(doc(db, 'attendance', existingRec.id), {
            status: input.status,
            note: clampText(input.note || '', 240),
            updatedAt: serverTimestamp(),
          });
        } else {
          const attId = generateSafeId('att');
          await setDoc(doc(db, 'attendance', attId), {
            ownerId: uid,
            date: clampText(input.date, 20),
            scheduleId: input.scheduleId,
            sessionName: clampText(input.sessionName, 120),
            studentId: input.studentId,
            studentName: clampText(input.studentName, 120),
            status: input.status,
            note: clampText(input.note || '', 240),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        const attList = await fetchCollection<AttendanceRecord>('attendance', 200);
        setAttendance(attList.sort((a, b) => b.date.localeCompare(a.date)));
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'attendance');
      }
    },
    [uid, attendance, fetchCollection],
  );

  const addTrainingMaterial = useCallback(
    async (input: Omit<TrainingMaterial, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) return;
      const id = generateSafeId('mat');
      try {
        await setDoc(doc(db, 'trainingMaterials', id), {
          ownerId: uid,
          date: clampText(input.date, 20),
          title: clampText(input.title, 160),
          focus: input.focus,
          targetCategory: clampText(input.targetCategory, 60),
          coachName: clampText(input.coachName, 100),
          durationMinutes: Math.max(5, Math.min(600, Number(input.durationMinutes) || 90)),
          drills: clampList(input.drills, 20, 280),
          notes: clampText(input.notes || '', 1000),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const list = await fetchCollection<TrainingMaterial>('trainingMaterials', 80);
        setMaterials(list.sort((a, b) => b.date.localeCompare(a.date)));
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `trainingMaterials/${id}`);
      }
    },
    [uid, fetchCollection],
  );

  const updateTrainingMaterial = useCallback(
    async (
      id: string,
      updates: Partial<Omit<TrainingMaterial, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
    ) => {
      if (!uid) return;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.date !== undefined) payload.date = clampText(updates.date, 20);
      if (updates.title !== undefined) payload.title = clampText(updates.title, 160);
      if (updates.focus !== undefined) payload.focus = updates.focus;
      if (updates.targetCategory !== undefined) payload.targetCategory = clampText(updates.targetCategory, 60);
      if (updates.coachName !== undefined) payload.coachName = clampText(updates.coachName, 100);
      if (updates.durationMinutes !== undefined) {
        payload.durationMinutes = Math.max(5, Math.min(600, Number(updates.durationMinutes) || 90));
      }
      if (updates.drills !== undefined) payload.drills = clampList(updates.drills, 20, 280);
      if (updates.notes !== undefined) payload.notes = clampText(updates.notes, 1000);
      try {
        await updateDoc(doc(db, 'trainingMaterials', id), payload);
        const list = await fetchCollection<TrainingMaterial>('trainingMaterials', 80);
        setMaterials(list.sort((a, b) => b.date.localeCompare(a.date)));
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `trainingMaterials/${id}`);
      }
    },
    [uid, fetchCollection],
  );

  const deleteTrainingMaterial = useCallback(
    async (id: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'trainingMaterials', id));
        setMaterials((prev) => prev.filter((m) => m.id !== id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `trainingMaterials/${id}`);
      }
    },
    [uid],
  );

  const addTrainingLog = useCallback(
    async (input: Omit<TrainingLog, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) return;
      const id = generateSafeId('log');
      try {
        await setDoc(doc(db, 'trainingLogs', id), {
          ownerId: uid,
          studentId: input.studentId,
          studentName: clampText(input.studentName, 120),
          date: clampText(input.date, 20),
          sessionTitle: clampText(input.sessionTitle, 160),
          techniqueScore: Math.max(0, Math.min(100, Number(input.techniqueScore) || 0)),
          staminaScore: Math.max(0, Math.min(100, Number(input.staminaScore) || 0)),
          speedScore: Math.max(0, Math.min(100, Number(input.speedScore) || 0)),
          disciplineScore: Math.max(0, Math.min(100, Number(input.disciplineScore) || 0)),
          coachNotes: clampText(input.coachNotes || '', 1000),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const list = await fetchCollection<TrainingLog>('trainingLogs', 120);
        setTrainingLogs(list.sort((a, b) => b.date.localeCompare(a.date)));
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `trainingLogs/${id}`);
      }
    },
    [uid, fetchCollection],
  );

  const addPhysicalTest = useCallback(
    async (input: Omit<PhysicalTest, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) return;
      const id = generateSafeId('phys');
      const clampScore = (v: number) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
      const payload: Record<string, unknown> = {
        ownerId: uid,
        studentId: input.studentId,
        studentName: clampText(input.studentName, 120),
        date: clampText(input.date, 20),
        testTitle: clampText(input.testTitle, 160),
        enduranceScore: clampScore(input.enduranceScore),
        speedScore: clampScore(input.speedScore),
        strengthScore: clampScore(input.strengthScore),
        agilityScore: clampScore(input.agilityScore),
        flexibilityScore: clampScore(input.flexibilityScore),
        powerScore: clampScore(input.powerScore),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.evaluatorName?.trim()) {
        payload.evaluatorName = clampText(input.evaluatorName, 100);
      }
      if (input.coachNotes?.trim()) {
        payload.coachNotes = clampText(input.coachNotes, 1000);
      }
      try {
        await setDoc(doc(db, 'physicalTests', id), payload);
        const list = await fetchCollection<PhysicalTest>('physicalTests', 150);
        setPhysicalTests(list.sort((a, b) => b.date.localeCompare(a.date)));
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `physicalTests/${id}`);
      }
    },
    [uid, fetchCollection],
  );

  const updatePhysicalTest = useCallback(
    async (
      id: string,
      updates: Partial<
        Omit<PhysicalTest, 'id' | 'ownerId' | 'studentId' | 'studentName' | 'createdAt' | 'updatedAt'>
      >,
    ) => {
      if (!uid) return;
      const clampScore = (v: number) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.date !== undefined) payload.date = clampText(updates.date, 20);
      if (updates.testTitle !== undefined) payload.testTitle = clampText(updates.testTitle, 160);
      if (updates.evaluatorName !== undefined) payload.evaluatorName = clampText(updates.evaluatorName, 100);
      if (updates.enduranceScore !== undefined) payload.enduranceScore = clampScore(updates.enduranceScore);
      if (updates.speedScore !== undefined) payload.speedScore = clampScore(updates.speedScore);
      if (updates.strengthScore !== undefined) payload.strengthScore = clampScore(updates.strengthScore);
      if (updates.agilityScore !== undefined) payload.agilityScore = clampScore(updates.agilityScore);
      if (updates.flexibilityScore !== undefined) payload.flexibilityScore = clampScore(updates.flexibilityScore);
      if (updates.powerScore !== undefined) payload.powerScore = clampScore(updates.powerScore);
      if (updates.coachNotes !== undefined) payload.coachNotes = clampText(updates.coachNotes, 1000);
      try {
        await updateDoc(doc(db, 'physicalTests', id), payload);
        const list = await fetchCollection<PhysicalTest>('physicalTests', 150);
        setPhysicalTests(list.sort((a, b) => b.date.localeCompare(a.date)));
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `physicalTests/${id}`);
      }
    },
    [uid, fetchCollection],
  );

  const deletePhysicalTest = useCallback(
    async (id: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'physicalTests', id));
        setPhysicalTests((prev) => prev.filter((item) => item.id !== id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `physicalTests/${id}`);
      }
    },
    [uid],
  );

  const saveAthleteSwot = useCallback(
    async (input: Omit<AthleteSwot, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) return;
      const existingSwot = athleteSwots.find((s) => s.studentId === input.studentId);
      try {
        if (existingSwot) {
          await updateDoc(doc(db, 'athleteSwots', existingSwot.id), {
            strengths: clampList(input.strengths, 12, 280),
            weaknesses: clampList(input.weaknesses, 12, 280),
            opportunities: clampList(input.opportunities, 12, 280),
            threats: clampList(input.threats, 12, 280),
            actionPlan: clampText(input.actionPlan || '', 1500),
            source: input.source,
            updatedAt: serverTimestamp(),
          });
        } else {
          const id = generateSafeId('swot');
          await setDoc(doc(db, 'athleteSwots', id), {
            ownerId: uid,
            studentId: input.studentId,
            studentName: clampText(input.studentName, 120),
            strengths: clampList(input.strengths, 12, 280),
            weaknesses: clampList(input.weaknesses, 12, 280),
            opportunities: clampList(input.opportunities, 12, 280),
            threats: clampList(input.threats, 12, 280),
            actionPlan: clampText(input.actionPlan || '', 1500),
            source: input.source,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        const list = await fetchCollection<AthleteSwot>('athleteSwots', 80);
        setAthleteSwots(list);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'athleteSwots');
      }
    },
    [uid, athleteSwots, fetchCollection],
  );

  const addRival = useCallback(
    async (input: Omit<Rival, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) return;
      const id = generateSafeId('riv');
      const payload: Record<string, unknown> = {
        ownerId: uid,
        name: clampText(input.name, 120),
        clubOrRegion: clampText(input.clubOrRegion, 120),
        weightClass: clampText(input.weightClass, 40),
        stance: input.stance,
        fightingStyle: clampText(input.fightingStyle, 120),
        threatLevel: input.threatLevel,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.matchedStudentId) payload.matchedStudentId = input.matchedStudentId;
      if (input.matchedStudentName) payload.matchedStudentName = clampText(input.matchedStudentName, 120);
      if (input.youtubeUrl) payload.youtubeUrl = clampText(input.youtubeUrl, 300);
      if (input.secondaryYoutubeUrl) payload.secondaryYoutubeUrl = clampText(input.secondaryYoutubeUrl, 300);
      if (input.scoutingNotes) payload.scoutingNotes = clampText(input.scoutingNotes, 2000);

      try {
        await setDoc(doc(db, 'rivals', id), payload);
        const list = await fetchCollection<Rival>('rivals', 60);
        setRivals(list);
        return id;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `rivals/${id}`);
      }
    },
    [uid, fetchCollection],
  );

  const updateRival = useCallback(
    async (id: string, updates: Partial<Omit<Rival, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>) => {
      if (!uid) return;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.name !== undefined) payload.name = clampText(updates.name, 120);
      if (updates.clubOrRegion !== undefined) payload.clubOrRegion = clampText(updates.clubOrRegion, 120);
      if (updates.weightClass !== undefined) payload.weightClass = clampText(updates.weightClass, 40);
      if (updates.stance !== undefined) payload.stance = updates.stance;
      if (updates.fightingStyle !== undefined) payload.fightingStyle = clampText(updates.fightingStyle, 120);
      if (updates.matchedStudentId !== undefined) payload.matchedStudentId = updates.matchedStudentId;
      if (updates.matchedStudentName !== undefined) payload.matchedStudentName = clampText(updates.matchedStudentName, 120);
      if (updates.youtubeUrl !== undefined) payload.youtubeUrl = clampText(updates.youtubeUrl, 300);
      if (updates.secondaryYoutubeUrl !== undefined) payload.secondaryYoutubeUrl = clampText(updates.secondaryYoutubeUrl, 300);
      if (updates.scoutingNotes !== undefined) payload.scoutingNotes = clampText(updates.scoutingNotes, 2000);
      if (updates.threatLevel !== undefined) payload.threatLevel = updates.threatLevel;
      if (updates.aiSwotStrengths !== undefined) payload.aiSwotStrengths = clampList(updates.aiSwotStrengths, 12, 280);
      if (updates.aiSwotWeaknesses !== undefined) payload.aiSwotWeaknesses = clampList(updates.aiSwotWeaknesses, 12, 280);
      if (updates.aiSwotOpportunities !== undefined) payload.aiSwotOpportunities = clampList(updates.aiSwotOpportunities, 12, 280);
      if (updates.aiSwotThreats !== undefined) payload.aiSwotThreats = clampList(updates.aiSwotThreats, 12, 280);
      if (updates.aiGameplan !== undefined) payload.aiGameplan = clampText(updates.aiGameplan, 2500);
      if (updates.aiRecommendedDrills !== undefined) payload.aiRecommendedDrills = clampList(updates.aiRecommendedDrills, 12, 280);

      try {
        await updateDoc(doc(db, 'rivals', id), payload);
        const list = await fetchCollection<Rival>('rivals', 60);
        setRivals(list);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `rivals/${id}`);
      }
    },
    [uid, fetchCollection],
  );

  const deleteRival = useCallback(
    async (id: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'rivals', id));
        setRivals((prev) => prev.filter((r) => r.id !== id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `rivals/${id}`);
      }
    },
    [uid],
  );

  const createLiveMatch = useCallback(
    async (input: {
      tournamentName: string;
      studentId?: string;
      chungName: string;
      hongName: string;
      weightClass: string;
    }) => {
      if (!uid) return '';
      const id = generateSafeId('live');
      const payload: Record<string, unknown> = {
        ownerId: uid,
        tournamentName: clampText(input.tournamentName, 160),
        chungName: clampText(input.chungName, 120),
        hongName: clampText(input.hongName, 120),
        weightClass: clampText(input.weightClass, 40),
        round: 1,
        status: 'active',
        chungScore: 0,
        hongScore: 0,
        chungGamJeom: 0,
        hongGamJeom: 0,
        chungHeadKicks: 0,
        hongHeadKicks: 0,
        chungBodyKicks: 0,
        hongBodyKicks: 0,
        chungPunches: 0,
        hongPunches: 0,
        chungAttempts: 0,
        hongAttempts: 0,
        chungRoundsWon: 0,
        hongRoundsWon: 0,
        eventLog: [`R1 02:00 — Pertandingan dimulai`],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.studentId) payload.studentId = input.studentId;
      try {
        await setDoc(doc(db, 'liveMatches', id), payload);
        return id;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `liveMatches/${id}`);
      }
    },
    [uid],
  );

  const updateLiveMatch = useCallback(
    async (id: string, updates: Partial<Omit<LiveMatch, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>) => {
      if (!uid) return;
      const payload: Record<string, unknown> = { ...updates, updatedAt: serverTimestamp() };
      if (updates.eventLog) {
        payload.eventLog = clampList(updates.eventLog, 60, 280);
      }
      try {
        await updateDoc(doc(db, 'liveMatches', id), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `liveMatches/${id}`);
      }
    },
    [uid],
  );

  const deleteLiveMatch = useCallback(
    async (id: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'liveMatches', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `liveMatches/${id}`);
      }
    },
    [uid],
  );

  const addMatchHistory = useCallback(
    async (input: Omit<MatchHistoryRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) return;
      const id = generateSafeId('mh');
      const payload: Record<string, unknown> = {
        ownerId: uid,
        studentId: input.studentId,
        studentName: clampText(input.studentName, 120),
        tournamentName: clampText(input.tournamentName, 160),
        date: clampText(input.date, 20),
        opponentName: clampText(input.opponentName, 120),
        scoreSummary: clampText(input.scoreSummary, 40),
        result: input.result,
        achievement: input.achievement,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.location) payload.location = clampText(input.location, 120);
      if (input.division) payload.division = clampText(input.division, 60);
      if (input.opponentClub) payload.opponentClub = clampText(input.opponentClub, 120);
      if (input.youtubeUrl) payload.youtubeUrl = clampText(input.youtubeUrl, 300);
      if (input.notes) payload.notes = clampText(input.notes, 1000);

      try {
        await setDoc(doc(db, 'matchHistory', id), payload);
        const list = await fetchCollection<MatchHistoryRecord>('matchHistory', 120);
        setMatchHistory(list.sort((a, b) => b.date.localeCompare(a.date)));
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `matchHistory/${id}`);
      }
    },
    [uid, fetchCollection],
  );

  const updateMatchHistory = useCallback(
    async (
      id: string,
      updates: Partial<Omit<MatchHistoryRecord, 'id' | 'ownerId' | 'studentId' | 'studentName' | 'createdAt' | 'updatedAt'>>,
    ) => {
      if (!uid) return;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.tournamentName !== undefined) payload.tournamentName = clampText(updates.tournamentName, 160);
      if (updates.date !== undefined) payload.date = clampText(updates.date, 20);
      if (updates.location !== undefined) payload.location = clampText(updates.location, 120);
      if (updates.division !== undefined) payload.division = clampText(updates.division, 60);
      if (updates.opponentName !== undefined) payload.opponentName = clampText(updates.opponentName, 120);
      if (updates.opponentClub !== undefined) payload.opponentClub = clampText(updates.opponentClub, 120);
      if (updates.scoreSummary !== undefined) payload.scoreSummary = clampText(updates.scoreSummary, 40);
      if (updates.result !== undefined) payload.result = updates.result;
      if (updates.achievement !== undefined) payload.achievement = updates.achievement;
      if (updates.youtubeUrl !== undefined) payload.youtubeUrl = clampText(updates.youtubeUrl, 300);
      if (updates.notes !== undefined) payload.notes = clampText(updates.notes, 1000);
      try {
        await updateDoc(doc(db, 'matchHistory', id), payload);
        const list = await fetchCollection<MatchHistoryRecord>('matchHistory', 120);
        setMatchHistory(list.sort((a, b) => b.date.localeCompare(a.date)));
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `matchHistory/${id}`);
      }
    },
    [uid, fetchCollection],
  );

  const deleteMatchHistory = useCallback(
    async (id: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'matchHistory', id));
        setMatchHistory((prev) => prev.filter((m) => m.id !== id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `matchHistory/${id}`);
      }
    },
    [uid],
  );

  const addWhatsAppLog = useCallback(
    async (input: Omit<WhatsAppLog, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      if (!uid) return;
      const id = generateSafeId('wa');
      try {
        await setDoc(doc(db, 'whatsappLogs', id), {
          ownerId: uid,
          recipientName: clampText(input.recipientName, 120),
          phone: clampText(input.phone, 24),
          category: input.category,
          messagePreview: clampText(input.messagePreview, 1000),
          sentDate: clampText(input.sentDate, 30),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const list = await fetchCollection<WhatsAppLog>('whatsappLogs', 80);
        setWhatsappLogs(list.sort((a, b) => b.sentDate.localeCompare(a.sentDate)));
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `whatsappLogs/${id}`);
      }
    },
    [uid, fetchCollection],
  );

  return {
    user,
    authReady,
    loading,
    seeding,
    settings,
    students,
    payments,
    transactions,
    schedules,
    attendance,
    materials,
    trainingLogs,
    physicalTests,
    athleteSwots,
    rivals,
    liveMatches,
    matchHistory,
    whatsappLogs,
    handleLoadSampleData,
    saveDojangSettings,
    addStudent,
    updateStudent,
    deleteStudent,
    addPayment,
    markPaymentPaid,
    addFinanceTransaction,
    deleteFinanceTransaction,
    addSchedule,
    updateSchedule,
    deleteSchedule,
    recordAttendance,
    addTrainingMaterial,
    updateTrainingMaterial,
    deleteTrainingMaterial,
    addTrainingLog,
    addPhysicalTest,
    updatePhysicalTest,
    deletePhysicalTest,
    saveAthleteSwot,
    addRival,
    updateRival,
    deleteRival,
    createLiveMatch,
    updateLiveMatch,
    deleteLiveMatch,
    addMatchHistory,
    updateMatchHistory,
    deleteMatchHistory,
    addWhatsAppLog,
  };
}
