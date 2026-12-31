import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { GENERATED_ASSETS, getCurrentMonthKey, getTodayISO } from './formatters';

export async function seedSampleDojangData(ownerId: string): Promise<void> {
  const today = getTodayISO();
  const monthKey = getCurrentMonthKey();

  const shiftDaysISO = (daysBack: number): string => {
    const d = new Date();
    d.setDate(d.getDate() - daysBack);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  const dateMinus21 = shiftDaysISO(21);
  const dateMinus14 = shiftDaysISO(14);
  const dateMinus7 = shiftDaysISO(7);

  const stu1 = `stu_demo_rafa_${ownerId.slice(0, 6)}`;
  const stu2 = `stu_demo_nadia_${ownerId.slice(0, 6)}`;
  const stu3 = `stu_demo_bima_${ownerId.slice(0, 6)}`;
  const stu4 = `stu_demo_keisha_${ownerId.slice(0, 6)}`;
  const stu5 = `stu_demo_fajar_${ownerId.slice(0, 6)}`;

  const sch1 = `sch_demo_senin_${ownerId.slice(0, 6)}`;
  const sch2 = `sch_demo_rabu_${ownerId.slice(0, 6)}`;
  const sch3 = `sch_demo_jumat_${ownerId.slice(0, 6)}`;
  const sch4 = `sch_demo_sabtu_${ownerId.slice(0, 6)}`;

  const batch = writeBatch(db);
  const ts = serverTimestamp();

  // Settings sentinel
  batch.set(doc(db, 'dojangSettings', ownerId), {
    ownerId,
    dojangName: 'Dojang Koryo Nusantara',
    headCoach: 'Sabeum Nim Hendra Wijaya, Dan V',
    address: 'Jl. Pajajaran No. 48, Cicendo, Bandung',
    city: 'Bandung, Jawa Barat',
    defaultMonthlyFee: 300000,
    sampleSeeded: true,
    createdAt: ts,
    updatedAt: ts,
  });

  // 5 Students
  const students = [
    {
      id: stu1,
      registrationNumber: 'TKD-2022-0001',
      fullName: 'Rafa Pratama Putra',
      gender: 'Laki-laki',
      birthDate: '2007-04-12',
      whatsapp: '081234567801',
      guardianName: 'Budi Pratama',
      beltRank: 'Hitam Dan 1 / Poom 1',
      category: 'Kyorugi Prestasi',
      weightClass: 'Under 58kg',
      weightKg: 57.4,
      heightCm: 174,
      monthlyFee: 350000,
      status: 'Aktif',
      joinDate: '2022-03-10',
      avatarUrl: GENERATED_ASSETS.athleteMale,
    },
    {
      id: stu2,
      registrationNumber: 'TKD-2022-0002',
      fullName: 'Nadia Kusuma Dewi',
      gender: 'Perempuan',
      birthDate: '2008-08-21',
      whatsapp: '081234567802',
      guardianName: 'Siti Rahmawati',
      beltRank: 'Hitam Dan 1 / Poom 1',
      category: 'Kyorugi Prestasi',
      weightClass: 'Under 49kg',
      weightKg: 48.2,
      heightCm: 164,
      monthlyFee: 350000,
      status: 'Aktif',
      joinDate: '2022-07-05',
      avatarUrl: GENERATED_ASSETS.athleteFemale,
    },
    {
      id: stu3,
      registrationNumber: 'TKD-2023-0003',
      fullName: 'Bima Satria Nugraha',
      gender: 'Laki-laki',
      birthDate: '2006-11-03',
      whatsapp: '081234567803',
      guardianName: 'Agus Nugraha',
      beltRank: 'Merah Strip Hitam 2 (Geup 1)',
      category: 'Kyorugi Prestasi',
      weightClass: 'Under 68kg',
      weightKg: 67.1,
      heightCm: 178,
      monthlyFee: 350000,
      status: 'Aktif',
      joinDate: '2023-01-14',
      avatarUrl: GENERATED_ASSETS.athleteMale,
    },
    {
      id: stu4,
      registrationNumber: 'TKD-2023-0004',
      fullName: 'Keisha Azzahra',
      gender: 'Perempuan',
      birthDate: '2010-02-19',
      whatsapp: '081234567804',
      guardianName: 'Rina Permata',
      beltRank: 'Biru Strip Merah (Geup 4)',
      category: 'Poomsae Prestasi',
      weightClass: 'Poomsae Individu',
      weightKg: 44.5,
      heightCm: 157,
      monthlyFee: 300000,
      status: 'Aktif',
      joinDate: '2023-09-01',
      avatarUrl: GENERATED_ASSETS.athleteFemale,
    },
    {
      id: stu5,
      registrationNumber: 'TKD-2024-0005',
      fullName: 'Fajar Ramadhan',
      gender: 'Laki-laki',
      birthDate: '2012-06-27',
      whatsapp: '081234567805',
      guardianName: 'Dedi Setiawan',
      beltRank: 'Hijau (Geup 7)',
      category: 'Reguler Remaja',
      weightClass: 'Under 45kg',
      weightKg: 42.0,
      heightCm: 152,
      monthlyFee: 250000,
      status: 'Aktif',
      joinDate: '2024-05-18',
      avatarUrl: GENERATED_ASSETS.athleteMale,
    },
  ];

  for (const s of students) {
    const { id, ...rest } = s;
    batch.set(doc(db, 'students', id), { ownerId, ...rest, createdAt: ts, updatedAt: ts });
  }

  // 4 Schedules
  const schedules = [
    {
      id: sch1,
      dayOfWeek: 'Senin',
      startTime: '16:30',
      endTime: '18:30',
      sessionName: 'Kyorugi Taktik & Sparring Elektronik',
      category: 'Kyorugi Prestasi',
      coachName: 'Sabeum Nim Hendra Wijaya',
      matArea: 'Matras Utama A',
      active: true,
    },
    {
      id: sch2,
      dayOfWeek: 'Rabu',
      startTime: '16:30',
      endTime: '18:30',
      sessionName: 'Kecepatan Tendangan & Footwork',
      category: 'Kyorugi Prestasi',
      coachName: 'Sabeum Reza Mahendra',
      matArea: 'Matras Utama A',
      active: true,
    },
    {
      id: sch3,
      dayOfWeek: 'Jumat',
      startTime: '15:30',
      endTime: '17:30',
      sessionName: 'Poomsae Presisi & Keseimbangan',
      category: 'Poomsae Prestasi',
      coachName: 'Sabeum Ratna Sari',
      matArea: 'Matras B',
      active: true,
    },
    {
      id: sch4,
      dayOfWeek: 'Sabtu',
      startTime: '08:00',
      endTime: '10:30',
      sessionName: 'Latihan Gabungan, Fisik & Simulasi Tanding',
      category: 'Semua Kelas',
      coachName: 'Sabeum Nim Hendra Wijaya',
      matArea: 'Matras Utama A & B',
      active: true,
    },
  ];

  for (const sc of schedules) {
    const { id, ...rest } = sc;
    batch.set(doc(db, 'schedules', id), { ownerId, ...rest, createdAt: ts, updatedAt: ts });
  }

  // 5 Payments
  const payments = [
    {
      id: `pay_demo_1_${ownerId.slice(0, 6)}`,
      studentId: stu1,
      studentName: 'Rafa Pratama Putra',
      monthKey,
      amount: 350000,
      dueDate: `${monthKey}-10`,
      status: 'lunas',
      paidAt: `${monthKey}-05`,
      method: 'Transfer BCA',
      notes: 'Lunas tepat waktu',
    },
    {
      id: `pay_demo_2_${ownerId.slice(0, 6)}`,
      studentId: stu2,
      studentName: 'Nadia Kusuma Dewi',
      monthKey,
      amount: 350000,
      dueDate: `${monthKey}-10`,
      status: 'lunas',
      paidAt: `${monthKey}-07`,
      method: 'QRIS Dojang',
      notes: 'Lunas via QRIS',
    },
    {
      id: `pay_demo_3_${ownerId.slice(0, 6)}`,
      studentId: stu3,
      studentName: 'Bima Satria Nugraha',
      monthKey,
      amount: 350000,
      dueDate: `${monthKey}-10`,
      status: 'menunggak',
      notes: 'Belum konfirmasi pembayaran bulan ini',
    },
    {
      id: `pay_demo_4_${ownerId.slice(0, 6)}`,
      studentId: stu4,
      studentName: 'Keisha Azzahra',
      monthKey,
      amount: 300000,
      dueDate: `${monthKey}-15`,
      status: 'belum_lunas',
      notes: 'Jatuh tempo minggu ini',
    },
    {
      id: `pay_demo_5_${ownerId.slice(0, 6)}`,
      studentId: stu5,
      studentName: 'Fajar Ramadhan',
      monthKey,
      amount: 250000,
      dueDate: `${monthKey}-10`,
      status: 'lunas',
      paidAt: `${monthKey}-08`,
      method: 'Tunai',
      notes: 'Dibayar langsung ke bendahara',
    },
  ];

  for (const p of payments) {
    const { id, ...rest } = p;
    batch.set(doc(db, 'payments', id), { ownerId, ...rest, createdAt: ts, updatedAt: ts });
  }

  // 5 Finance Transactions
  const txs = [
    {
      id: `tx_demo_1_${ownerId.slice(0, 6)}`,
      type: 'pemasukan',
      category: 'Iuran Bulanan',
      description: 'SPP Bulanan Rafa Pratama Putra & Nadia Kusuma Dewi',
      amount: 700000,
      date: `${monthKey}-07`,
    },
    {
      id: `tx_demo_2_${ownerId.slice(0, 6)}`,
      type: 'pemasukan',
      category: 'Iuran Bulanan',
      description: 'SPP Bulanan Fajar Ramadhan + 4 Siswa Reguler',
      amount: 1250000,
      date: `${monthKey}-09`,
    },
    {
      id: `tx_demo_3_${ownerId.slice(0, 6)}`,
      type: 'pemasukan',
      category: 'Pendaftaran & Dobok',
      description: 'Paket Pendaftaran Baru & Dobok Adidas Club (3 set)',
      amount: 1650000,
      date: `${monthKey}-12`,
    },
    {
      id: `tx_demo_4_${ownerId.slice(0, 6)}`,
      type: 'pengeluaran',
      category: 'Sewa & Utilitas Dojang',
      description: 'Sewa Hall & Kebersihan Matras Bulanan',
      amount: 1400000,
      date: `${monthKey}-03`,
    },
    {
      id: `tx_demo_5_${ownerId.slice(0, 6)}`,
      type: 'pengeluaran',
      category: 'Perlengkapan Latihan',
      description: 'Pembelian 4 Target Pad Ganda & E-Sock Sensor Cadangan',
      amount: 850000,
      date: `${monthKey}-14`,
    },
  ];

  for (const tx of txs) {
    const { id, ...rest } = tx;
    batch.set(doc(db, 'financeTransactions', id), { ownerId, ...rest, createdAt: ts, updatedAt: ts });
  }

  // 3 Attendance records for today
  const att = [
    { id: `att_demo_1_${ownerId.slice(0, 6)}`, date: today, scheduleId: sch1, sessionName: 'Kyorugi Taktik & Sparring Elektronik', studentId: stu1, studentName: 'Rafa Pratama Putra', status: 'Hadir', note: 'Datang tepat waktu, pemanasan maksimal' },
    { id: `att_demo_2_${ownerId.slice(0, 6)}`, date: today, scheduleId: sch1, sessionName: 'Kyorugi Taktik & Sparring Elektronik', studentId: stu2, studentName: 'Nadia Kusuma Dewi', status: 'Hadir', note: 'Fokus counter head kick' },
    { id: `att_demo_3_${ownerId.slice(0, 6)}`, date: today, scheduleId: sch1, sessionName: 'Kyorugi Taktik & Sparring Elektronik', studentId: stu3, studentName: 'Bima Satria Nugraha', status: 'Izin', note: 'Izin ujian sekolah' },
  ];

  for (const a of att) {
    const { id, ...rest } = a;
    batch.set(doc(db, 'attendance', id), { ownerId, ...rest, createdAt: ts, updatedAt: ts });
  }

  // 2 Daily Training Materials
  const materials = [
    {
      id: `mat_demo_1_${ownerId.slice(0, 6)}`,
      date: today,
      title: 'Counter Front-Leg Cut Kick & Transisi Head Shot',
      focus: 'Kyorugi Taktik',
      targetCategory: 'Kyorugi Prestasi',
      coachName: 'Sabeum Nim Hendra Wijaya',
      durationMinutes: 120,
      drills: [
        '15 mnt — Dynamic Mobility, Hip Opener & Agility Ladder',
        '25 mnt — Cancel Cut Kick ke Double Bandal Chagi (3 set x 20 rep)',
        '30 mnt — Clinch Exit ke Crescent / Axe Kick Kepala (berpasangan)',
        '35 mnt — Situational Sparring 3x2 mnt (fokus 30 detik akhir ronde)',
        '15 mnt — Core Conditioning & Pendinginan PNF',
      ],
      notes: 'Tekankan keseimbangan kaki tumpu saat cancel dan hindari gam-jeom keluar garis.',
    },
    {
      id: `mat_demo_2_${ownerId.slice(0, 6)}`,
      date: today,
      title: 'Taegeuk 6–8 & Koryo: Stance Stability & Tempo',
      focus: 'Poomsae Presisi',
      targetCategory: 'Poomsae Prestasi',
      coachName: 'Sabeum Ratna Sari',
      durationMinutes: 90,
      drills: [
        '15 mnt — Pemanasan Sendi Lutut & Keseimbangan Satu Kaki',
        '30 mnt — Drill Yeop Chagi Tinggi dengan Hold 3 Detik (5 set)',
        '30 mnt — Eksekusi Penuh Taegeuk Pal Jang & Koryo dengan Video Review',
        '15 mnt — Latihan Pernapasan & Power Snap Akhir Jurus',
      ],
      notes: 'Perhatikan transisi Ap Kubi ke Dwit Kubi agar sudut kaki konsisten 90 derajat.',
    },
  ];

  for (const m of materials) {
    const { id, ...rest } = m;
    batch.set(doc(db, 'trainingMaterials', id), { ownerId, ...rest, createdAt: ts, updatedAt: ts });
  }

  // 7 Training Logs (multi-session chronological trend data)
  const logs = [
    {
      id: `log_demo_1a_${ownerId.slice(0, 6)}`,
      studentId: stu1,
      studentName: 'Rafa Pratama Putra',
      date: dateMinus21,
      sessionTitle: 'Fondasi Footwork & Cut Kick Jarak Menengah',
      techniqueScore: 81,
      staminaScore: 76,
      speedScore: 84,
      disciplineScore: 90,
      coachNotes: 'Timing kaki depan mulai terbentuk, masih butuh peningkatan kapasitas kardio ronde 3.',
    },
    {
      id: `log_demo_1b_${ownerId.slice(0, 6)}`,
      studentId: stu1,
      studentName: 'Rafa Pratama Putra',
      date: dateMinus14,
      sessionTitle: 'Interval HIIT & Counter Dwit Chagi',
      techniqueScore: 85,
      staminaScore: 80,
      speedScore: 87,
      disciplineScore: 92,
      coachNotes: 'Stamina naik stabil pada simulasi 3x2 menit, recovery napas antar ronde lebih cepat.',
    },
    {
      id: `log_demo_1c_${ownerId.slice(0, 6)}`,
      studentId: stu1,
      studentName: 'Rafa Pratama Putra',
      date: dateMinus7,
      sessionTitle: 'Simulasi Tanding Southpaw & Kontrol Pinggir Matras',
      techniqueScore: 87,
      staminaScore: 82,
      speedScore: 89,
      disciplineScore: 93,
      coachNotes: 'Angle-step melawan southpaw efektif mengurangi pelanggaran keluar garis.',
    },
    {
      id: `log_demo_1_${ownerId.slice(0, 6)}`,
      studentId: stu1,
      studentName: 'Rafa Pratama Putra',
      date: today,
      sessionTitle: 'Counter Front-Leg Cut Kick & Transisi Head Shot',
      techniqueScore: 89,
      staminaScore: 84,
      speedScore: 91,
      disciplineScore: 94,
      coachNotes: 'Kecepatan reaksi counter sangat tajam. Perlu menjaga tempo napas di ronde ke-3.',
    },
    {
      id: `log_demo_2a_${ownerId.slice(0, 6)}`,
      studentId: stu2,
      studentName: 'Nadia Kusuma Dewi',
      date: dateMinus14,
      sessionTitle: 'Kontrol Jarak & Variasi Bandal Chagi',
      techniqueScore: 82,
      staminaScore: 83,
      speedScore: 81,
      disciplineScore: 93,
      coachNotes: 'Disiplin latihan sangat baik, akurasi tendangan atas masih perlu ditambah.',
    },
    {
      id: `log_demo_2_${ownerId.slice(0, 6)}`,
      studentId: stu2,
      studentName: 'Nadia Kusuma Dewi',
      date: today,
      sessionTitle: 'Counter Front-Leg Cut Kick & Transisi Head Shot',
      techniqueScore: 87,
      staminaScore: 88,
      speedScore: 86,
      disciplineScore: 95,
      coachNotes: 'Kontrol jarak sangat rapi, akurasi tendangan kepala dari clinch meningkat signifikan.',
    },
    {
      id: `log_demo_3_${ownerId.slice(0, 6)}`,
      studentId: stu4,
      studentName: 'Keisha Azzahra',
      date: today,
      sessionTitle: 'Taegeuk 6–8 & Koryo: Stance Stability & Tempo',
      techniqueScore: 92,
      staminaScore: 85,
      speedScore: 83,
      disciplineScore: 96,
      coachNotes: 'Power snap dan sudut kuda-kuda sangat presisi, siap seleksi Popda.',
    },
  ];

  for (const l of logs) {
    const { id, ...rest } = l;
    batch.set(doc(db, 'trainingLogs', id), { ownerId, ...rest, createdAt: ts, updatedAt: ts });
  }

  // 2 Athlete SWOTs
  batch.set(doc(db, 'athleteSwots', `swot_demo_1_${ownerId.slice(0, 6)}`), {
    ownerId,
    studentId: stu1,
    studentName: 'Rafa Pratama Putra',
    strengths: [
      'Kecepatan kaki depan (front-leg cut kick) di atas rata-rata kelas Under 58kg',
      'Refleks counter dwit chagi sangat akurat saat lawan menekan',
      'Disiplin taktik tinggi saat unggul poin di 20 detik terakhir',
    ],
    weaknesses: [
      'Penurunan output tendangan di menit kedua Ronde 3 saat tempo tinggi',
      'Terkadang menerima gam-jeom jatuh saat memaksakan clinch',
    ],
    opportunities: [
      'Kans besar medali emas Kejurnas Junior & seleksi Pelatda Jawa Barat',
      'Jangkauan tungkai unggul terhadap mayoritas lawan Under 58kg',
    ],
    threats: [
      'Lawan bertipe pressure fighter jarak rapat yang menutup ruang cut kick',
      'Risiko kelelahan otot hamstring jika recovery pra-tanding kurang',
    ],
    actionPlan: 'Minggu 1–2: Interval HIIT 3x2 menit + latihan keluar clinch cepat. Minggu 3–4: Simulasi tanding melawan sparring partner southpaw dengan target maksimal 1 gam-jeom per laga.',
    source: 'manual',
    createdAt: ts,
    updatedAt: ts,
  });

  // 4 Physical Fitness Tests (for spider-web radar chart & progress comparison)
  const samplePhysicalTests = [
    {
      id: `phys_demo_1_${ownerId.slice(0, 6)}`,
      studentId: stu1,
      studentName: 'Rafa Pratama Putra',
      date: '2026-09-10',
      testTitle: 'Tes Fisik Pra-Musim Triwulan III',
      evaluatorName: 'Sabeumnim Hendra Wijaya',
      enduranceScore: 78,
      speedScore: 84,
      strengthScore: 76,
      agilityScore: 82,
      flexibilityScore: 80,
      powerScore: 81,
      coachNotes: 'Kecepatan kaki depan dan kelincahan sangat baik, stamina ronde 3 dan core strength perlu ditingkatkan menjelang Kejurnas.',
    },
    {
      id: `phys_demo_2_${ownerId.slice(0, 6)}`,
      studentId: stu1,
      studentName: 'Rafa Pratama Putra',
      date: today,
      testTitle: 'Tes Fisik Berkala Pra-Kejurnas',
      evaluatorName: 'Sabeumnim Hendra Wijaya',
      enduranceScore: 86,
      speedScore: 91,
      strengthScore: 83,
      agilityScore: 89,
      flexibilityScore: 85,
      powerScore: 88,
      coachNotes: 'Peningkatan merata pada 6 komponen fisik setelah blok HIIT dan pliometrik 6 minggu. Siap turun di kelas Under 58kg.',
    },
    {
      id: `phys_demo_3_${ownerId.slice(0, 6)}`,
      studentId: stu2,
      studentName: 'Nadia Kusuma Dewi',
      date: today,
      testTitle: 'Tes Fisik Berkala Pra-Kejurnas',
      evaluatorName: 'Sabeum Rina Kartika',
      enduranceScore: 84,
      speedScore: 88,
      strengthScore: 74,
      agilityScore: 90,
      flexibilityScore: 93,
      powerScore: 79,
      coachNotes: 'Kelenturan split dan footwork kelincahan unggulan di kategori putri; tambah latihan kekuatan otot tungkai & daya ledak.',
    },
    {
      id: `phys_demo_4_${ownerId.slice(0, 6)}`,
      studentId: stu3,
      studentName: 'Bima Satria Nugraha',
      date: today,
      testTitle: 'Tes Fisik Berkala Dojang',
      evaluatorName: 'Sabeumnim Hendra Wijaya',
      enduranceScore: 75,
      speedScore: 79,
      strengthScore: 87,
      agilityScore: 74,
      flexibilityScore: 70,
      powerScore: 89,
      coachNotes: 'Power tendangan dan kekuatan core sangat menonjol. Fokus 4 minggu ke depan pada mobilitas pinggul dan kelincahan shuttle.',
    },
  ];

  for (const pt of samplePhysicalTests) {
    const { id, ...rest } = pt;
    batch.set(doc(db, 'physicalTests', id), { ownerId, ...rest, createdAt: ts, updatedAt: ts });
  }

  // 2 Rivals with real World Taekwondo YouTube highlight URLs
  batch.set(doc(db, 'rivals', `riv_demo_1_${ownerId.slice(0, 6)}`), {
    ownerId,
    name: 'Dimas Ardiansyah',
    clubOrRegion: 'Pelatda DKI Jakarta',
    weightClass: 'Under 58kg',
    stance: 'Southpaw (Kanan Depan)',
    fightingStyle: 'Aggressive Front-Leg Cut Kick & Clinch Head Hunter',
    matchedStudentId: stu1,
    matchedStudentName: 'Rafa Pratama Putra',
    youtubeUrl: 'https://www.youtube.com/watch?v=M9G-T4lN69A',
    secondaryYoutubeUrl: 'https://www.youtube.com/watch?v=k7Y5tM0V1sQ',
    scoutingNotes: 'Sangat dominan menggunakan kaki kanan depan untuk mendorong lawan ke pinggir matras. Sering melepaskan crescent kick ke kepala langsung dari clinch. Cenderung menurunkan tangan kiri setelah gagal cut kick pertama.',
    threatLevel: 'Kritis',
    aiSwotStrengths: [
      'Tekanan front-leg kanan depan agresif memaksa lawan mundur ke batas matras',
      'Konversi poin tinggi dari tendangan kepala jarak dekat (clinch crescent kick)',
    ],
    aiSwotWeaknesses: [
      'Guard sisi kiri terbuka 0.4 detik setelah cancel cut kick meleset',
      'Stamina menurun jika dipaksa bertukar tendangan sudut samping secara beruntun',
    ],
    aiSwotOpportunities: [
      'Eksploitasi sisi luar kaki depannya dengan step-angle kiri + body counter 2 poin',
      'Pancing keluar garis saat ia over-commit di ronde kedua',
    ],
    aiSwotThreats: [
      'Bisa membalikkan skor cepat lewat head kick 3 poin saat terjadi clinch pasif',
    ],
    aiGameplan: 'Ronde 1: Jaga pusat matras, gunakan feint kaki depan untuk membaca timing cut kick lawan, hindari mundur lurus. Ronde 2: Eksekusi angle-step keluar dari garis lurus kaki kanan depan lalu balas back-kick atau double body kick. Ronde 3: Kelola keunggulan poin tanpa menahan clinch terlalu lama.',
    aiRecommendedDrills: [
      'Drill Cancel Cut Kick Southpaw + Counter Body Side Step (4x15 rep)',
      'Clinch Jam & Immediate Exit tanpa jatuh untuk cegah head shot',
      'Simulasi 30 Detik Akhir dengan tekanan pinggir matras',
    ],
    createdAt: ts,
    updatedAt: ts,
  });

  batch.set(doc(db, 'rivals', `riv_demo_2_${ownerId.slice(0, 6)}`), {
    ownerId,
    name: 'Aulia Putri Maharani',
    clubOrRegion: 'Dojang Garuda Surabaya',
    weightClass: 'Under 49kg',
    stance: 'Orthodox (Kiri Depan)',
    fightingStyle: 'Patient Counter-Fighter & Turning Back Kick Specialist',
    matchedStudentId: stu2,
    matchedStudentName: 'Nadia Kusuma Dewi',
    youtubeUrl: 'https://www.youtube.com/watch?v=k7Y5tM0V1sQ',
    scoutingNotes: 'Menunggu serangan pertama lawan lalu langsung membalas dengan dwit chagi (turning body kick 4 poin). Sangat tenang di ronde pertama, namun agak kesulitan saat diserang dengan kombinasi fake + punch badan.',
    threatLevel: 'Tinggi',
    createdAt: ts,
    updatedAt: ts,
  });

  // 1 Active Real-Time Match
  batch.set(doc(db, 'liveMatches', `live_demo_1_${ownerId.slice(0, 6)}`), {
    ownerId,
    tournamentName: 'Kejurnas Taekwondo Open 2026 — Semifinal U-58kg',
    studentId: stu1,
    chungName: 'Rafa Pratama Putra (Dojang Koryo)',
    hongName: 'Dimas Ardiansyah (DKI Jakarta)',
    weightClass: 'Under 58kg',
    round: 2,
    status: 'active',
    chungScore: 11,
    hongScore: 9,
    chungGamJeom: 1,
    hongGamJeom: 2,
    chungHeadKicks: 1,
    hongHeadKicks: 1,
    chungBodyKicks: 3,
    hongBodyKicks: 2,
    chungPunches: 1,
    hongPunches: 1,
    chungAttempts: 16,
    hongAttempts: 15,
    chungRoundsWon: 1,
    hongRoundsWon: 0,
    eventLog: [
      'R1 01:42 — Chung (Rafa): Body Kick (+2)',
      'R1 01:15 — Hong (Dimas): Head Kick (+3)',
      'R1 00:38 — Chung (Rafa): Turning Body Kick (+4)',
      'R2 01:20 — Chung (Rafa): Head Kick (+3)',
      'R2 00:54 — Hong (Dimas): Gam-jeom keluar batas (+1 Chung)',
    ],
    createdAt: ts,
    updatedAt: ts,
  });

  // 3 Match History Records
  const histories = [
    {
      id: `mh_demo_1_${ownerId.slice(0, 6)}`,
      studentId: stu1,
      studentName: 'Rafa Pratama Putra',
      tournamentName: 'Kejuaraan Provinsi Jawa Barat Open 2026',
      date: '2026-10-18',
      location: 'GOR Pajajaran, Bandung',
      division: 'Junior Putra Under 58kg',
      opponentName: 'Fikri Ramadhan',
      opponentClub: 'Dojang Tiger Bekasi',
      scoreSummary: '2-0 (14-8, 12-6)',
      result: 'Menang',
      achievement: 'Medali Emas',
      youtubeUrl: 'https://www.youtube.com/watch?v=M9G-T4lN69A',
      notes: 'Dominan mengontrol pusat matras dengan 2 kali turning body kick di ronde pertama.',
    },
    {
      id: `mh_demo_2_${ownerId.slice(0, 6)}`,
      studentId: stu2,
      studentName: 'Nadia Kusuma Dewi',
      tournamentName: 'Indonesia Taekwondo Challenge 2026',
      date: '2026-09-04',
      location: 'GOR Popki Cibubur',
      division: 'Junior Putri Under 49kg',
      opponentName: 'Aulia Putri Maharani',
      opponentClub: 'Dojang Garuda Surabaya',
      scoreSummary: '1-2 (10-7, 6-11, 8-9)',
      result: 'Kalah',
      achievement: 'Medali Perak',
      notes: 'Kalah tipis di ronde penentuan akibat counter dwit chagi di 10 detik terakhir.',
    },
    {
      id: `mh_demo_3_${ownerId.slice(0, 6)}`,
      studentId: stu4,
      studentName: 'Keisha Azzahra',
      tournamentName: 'Bandung Poomsae Championship 2026',
      date: '2026-11-11',
      location: 'Sabuga ITB, Bandung',
      division: 'Poomsae Individu Cadet Putri',
      opponentName: 'Final Pool (16 Peserta)',
      opponentClub: 'Se-Jawa Barat',
      scoreSummary: 'Skor 8.42',
      result: 'Menang',
      achievement: 'Medali Emas',
      notes: 'Skor presentasi terbaik di babak final Taegeuk 7 & Koryo.',
    },
    {
      id: `mh_demo_4_${ownerId.slice(0, 6)}`,
      studentId: stu1,
      studentName: 'Rafa Pratama Putra',
      tournamentName: 'Sirkuit Nasional Taekwondo Seri II 2026',
      date: '2026-08-22',
      location: 'GOR Ciracas, Jakarta',
      division: 'Junior Putra Under 58kg',
      opponentName: 'Dimas Ardiansyah',
      opponentClub: 'Pelatda DKI Jakarta',
      scoreSummary: '1-2 (11-9, 7-12, 9-10)',
      result: 'Kalah',
      achievement: 'Medali Perak',
      youtubeUrl: 'https://www.youtube.com/watch?v=M9G-T4lN69A',
      notes: 'Unggul di ronde 1 lewat body counter, namun kehilangan 3 poin head kick di clinch ronde 3.',
    },
  ];

  for (const h of histories) {
    const { id, ...rest } = h;
    batch.set(doc(db, 'matchHistory', id), { ownerId, ...rest, createdAt: ts, updatedAt: ts });
  }

  // 1 WhatsApp Log
  batch.set(doc(db, 'whatsappLogs', `wa_demo_1_${ownerId.slice(0, 6)}`), {
    ownerId,
    recipientName: 'Bima Satria Nugraha',
    phone: '081234567803',
    category: 'Pengingat Iuran',
    messagePreview: 'Halo Orang Tua/Wali Bima Satria Nugraha, pengingat ramah iuran SPP Dojang Koryo Nusantara sebesar Rp 350.000 telah melewati jatuh tempo.',
    sentDate: today,
    createdAt: ts,
    updatedAt: ts,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
  }
}
