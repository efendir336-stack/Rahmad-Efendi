import {
  AGAMA_LIST,
  AgamaOption,
  CapaianKompetensiTemplate,
  DEFAULT_CP_FASE_C_AGAMA,
  DeepLearningObservasi,
  EkstrakurikulerSiswaRecord,
  MataPelajaran,
  NilaiRecord,
  ProgramKurikulum,
  SekolahProfile,
  SemesterNumber,
  Siswa,
  TemaTampilan,
  formatDeskripsiCapaian,
  hitungNilaiAkhir,
  isMapelAgama,
  normalizeAgamaKey,
} from '../types/raport';

export const DEFAULT_TEMA: Omit<TemaTampilan, 'id'>[] = [
  {
    nama: 'Klasik Merdeka (Polos)',
    kategori: 'Kurikulum Merdeka',
    deskripsi: 'Tampilan bersih minimalis dengan aksen hijau teal akademik dan latar polos fokus tinggi.',
    aksenUtama: '#0F766E',
    aksenGelap: '#115E59',
    aksenLembut: '#F0FDFA',
    bgTipe: 'solid',
    bgNilai: '#F8FAFC',
    bgOpasitas: 100,
    bgBlur: 0,
    isBawaan: true,
    isAktif: true,
  },
  {
    nama: 'Ruang Kelas Merdeka',
    kategori: 'Lingkungan Belajar',
    deskripsi: 'Suasana perpustakaan kelas SD modern yang hangat dan cerah dengan aksen zamrud pendidikan.',
    aksenUtama: '#047857',
    aksenGelap: '#065F46',
    aksenLembut: '#ECFDF5',
    bgTipe: 'preset',
    bgNilai: '/src/assets/images/theme_edu_merdeka_1795829384028.jpg',
    bgOpasitas: 28,
    bgBlur: 1,
    isBawaan: true,
    isAktif: false,
  },
  {
    nama: 'Eksplorasi IPAS & Sains',
    kategori: 'Sains & Numerasi',
    deskripsi: 'Ilustrasi botani dan garis rasi bintang lembut dengan aksen biru samudra yang tenang.',
    aksenUtama: '#0369A1',
    aksenGelap: '#075985',
    aksenLembut: '#F0F9FF',
    bgTipe: 'preset',
    bgNilai: '/src/assets/images/theme_edu_sains_1795829385505.jpg',
    bgOpasitas: 38,
    bgBlur: 0,
    isBawaan: true,
    isAktif: false,
  },
  {
    nama: 'Sudut Literasi & Bahasa',
    kategori: 'Literasi Sekolah',
    deskripsi: 'Nuansa meja baca dan buku catatan linen yang rapi dipadukan aksen biru indigo cendekia.',
    aksenUtama: '#4338CA',
    aksenGelap: '#3730A3',
    aksenLembut: '#EEF2FF',
    bgTipe: 'preset',
    bgNilai: '/src/assets/images/theme_edu_literasi_1795829386992.jpg',
    bgOpasitas: 36,
    bgBlur: 0,
    isBawaan: true,
    isAktif: false,
  },
  {
    nama: 'Budaya Batik Nusantara',
    kategori: 'Kearifan Lokal',
    deskripsi: 'Tekstur kertas motif kawung halus bernuansa kelembagaan dengan aksen cokelat soga hangat.',
    aksenUtama: '#B45309',
    aksenGelap: '#92400E',
    aksenLembut: '#FFFBEB',
    bgTipe: 'preset',
    bgNilai: '/src/assets/images/theme_edu_nusantara_1795829386132.jpg',
    bgOpasitas: 45,
    bgBlur: 0,
    isBawaan: true,
    isAktif: false,
  },
];

export const DEFAULT_SEKOLAH: Omit<SekolahProfile, 'id'> = {
  kopInstansi: 'PEMERINTAH KABUPATEN BERAU',
  kopDinas: 'DINAS PENDIDIKAN',
  namaSekolah: 'SD NEGERI 001 GUNUNG SARI',
  npsn: '30404492',
  nss: '101160307003',
  emailSekolah: 'sdn001segah@yahoo.com',
  akreditasi: 'A',
  alamat: 'Jalan Utama RT. III Gunung Sari Kec. Segah, Kab. Berau Provinsi Kaltim, Kode Pos 77361',
  kelas: 'V (Lima)',
  fase: 'Fase C',
  semester: 'Semester 1 (Ganjil)',
  semesterAktif: 1,
  tahunAjaran: '2025/2026',
  namaWaliKelas: 'Siti Rahmawati, S.Pd., Gr.',
  nipWaliKelas: '19890412 201503 2 004',
  namaKepalaSekolah: 'Drs. Hendra Wijaya, M.Pd.',
  nipKepalaSekolah: '19710819 199802 1 001',
  tempatTanggalRaport: 'Gunung Sari, 19 Desember 2025',
  tempatTanggalRaportSem2: 'Gunung Sari, 19 Juni 2026',
  logoAplikasi: '/assets/kop-berau-kiri.png',
  logoKopKanan: '/assets/kop-tutwuri-kanan.png',
  ukuranKertas: 'A4',
  orientasiKertas: 'portrait',
  marginAtas: 15,
  marginBawah: 15,
  marginKiri: 15,
  marginKanan: 15,
  warnaKolomRaport: '#0F766E',
  watermarkAktif: true,
  watermarkTipe: 'logo_dan_teks',
  watermarkTeks: '',
  watermarkOpasitas: 8,
};

export const DEFAULT_MAPEL: Omit<MataPelajaran, 'id'>[] = [
  {
    kode: 'PAIBP',
    nama: 'Pendidikan Agama & Budi Pekerti',
    kelompok: 'Wajib',
    kktp: 75,
    urutan: 1,
    cpFaseA:
      'Mengenal nilai kasih sayang, doa harian, kisah keteladanan dasar, serta membiasakan perilaku jujur, santun, dan berbakti kepada orang tua dalam keseharian.',
    cpFaseB:
      'Memahami ajaran pokok agama, tata cara ibadah wajib, serta menerapkan sikap saling menghargai, amanah, dan peduli terhadap sesama di lingkungan rumah dan sekolah.',
    cpFaseC: DEFAULT_CP_FASE_C_AGAMA.Islam.sem1,
    cpFaseCSem1: DEFAULT_CP_FASE_C_AGAMA.Islam.sem1,
    cpFaseCSem2: DEFAULT_CP_FASE_C_AGAMA.Islam.sem2,
    cpFaseCAgama: DEFAULT_CP_FASE_C_AGAMA,
    tujuanPembelajaran: [
      'Menjelaskan pesan pokok nilai toleransi dan saling menghargai dalam kehidupan sehari-hari',
      'Mempraktikkan perilaku jujur, amanah, dan peduli lingkungan sekolah secara konsisten',
    ],
  },
  {
    kode: 'PPKN',
    nama: 'Pendidikan Pancasila',
    kelompok: 'Wajib',
    kktp: 75,
    urutan: 2,
    cpFaseA:
      'Mengenal simbol sila Pancasila, aturan sederhana di rumah dan sekolah, serta menunjukkan sikap rukun dalam keberagaman identitas teman sebaya.',
    cpFaseB:
      'Mengidentifikasi makna sila Pancasila, melaksanakan hak dan kewajiban sebagai anggota keluarga dan warga sekolah, serta menghargai keragaman budaya daerah sekitar.',
    cpFaseC:
      'Memahami kronologi sejarah kelahiran Pancasila, meneladani sikap para perumus Pancasila, serta menganalisis penerapan nilai-nilai Pancasila, norma, hak, dan kewajiban sebagai anggota keluarga dan warga sekolah secara bertanggung jawab.',
    cpFaseCSem1:
      'Memahami kronologi sejarah kelahiran Pancasila, meneladani sikap para perumus Pancasila, serta menganalisis penerapan nilai-nilai Pancasila, norma, hak, dan kewajiban sebagai anggota keluarga dan warga sekolah secara bertanggung jawab.',
    cpFaseCSem2:
      'Mengidentifikasi keragaman sosial budaya daerah di Indonesia sebagai kekayaan bangsa, mempraktikkan musyawarah mufakat dalam mengambil keputusan bersama, serta berperan aktif menjaga persatuan dan gotong royong di lingkungan sekitar dalam bingkai NKRI.',
    tujuanPembelajaran: [
      'Menganalisis penerapan norma, hak, dan kewajiban sebagai anggota keluarga dan warga sekolah',
      'Menunjukkan sikap musyawarah mufakat dan gotong royong dalam keberagaman budaya',
    ],
  },
  {
    kode: 'BIND',
    nama: 'Bahasa Indonesia',
    kelompok: 'Wajib',
    kktp: 75,
    urutan: 3,
    cpFaseA:
      'Memiliki kemampuan berbahasa dasar untuk menyimak cerita pendek, membaca kata dan kalimat sederhana dengan lancar, serta menulis kalimat pendek tentang pengalaman diri.',
    cpFaseB:
      'Memahami ide pokok dari teks narasi dan informasi, berbicara dengan santun dalam diskusi, serta menulis paragraf deskripsi dan prosedur sederhana sesuai kaidah ejaan.',
    cpFaseC:
      'Menganalisis unsur intrinsik teks narasi dan sifat tokoh, menyusun teks deskripsi dan teks prosedur sederhana sesuai kaidah ejaan serta kalimat efektif, dan membedakan kalimat langsung maupun tidak langsung dalam teks bacaan.',
    cpFaseCSem1:
      'Menganalisis unsur intrinsik teks narasi dan sifat tokoh, menyusun teks deskripsi dan teks prosedur sederhana sesuai kaidah ejaan serta kalimat efektif, dan membedakan kalimat langsung maupun tidak langsung dalam teks bacaan.',
    cpFaseCSem2:
      'Menelaah informasi tersurat dan tersirat dari teks eksplanasi, pengumuman, surat resmi, dan teks eksposisi ringkas dengan teknik membaca memindai, serta menyajikan gagasan tertulis dan lisan secara logis, santun, dan komunikatif.',
    tujuanPembelajaran: [
      'Menganalisis informasi tersurat dan tersirat dari teks eksplanasi dan cerita fiksi anak',
      'Menulis teks deskripsi dan laporan pengamatan sederhana dengan struktur kalimat efektif',
    ],
  },
  {
    kode: 'MTK',
    nama: 'Matematika',
    kelompok: 'Wajib',
    kktp: 72,
    urutan: 4,
    cpFaseA:
      'Memahami bilangan cacah sampai 100, penjumlahan dan pengurangan sederhana, mengenal bentuk bangun datar dasar, serta membandingkan panjang dan berat benda secara langsung.',
    cpFaseB:
      'Menguasai operasi hitung bilangan cacah sampai 10.000, pecahan sederhana, pengukuran satuan baku panjang dan luas, serta menyajikan data dalam piktogram dan diagram batang.',
    cpFaseC:
      'Menyelesaikan masalah kontekstual bilangan cacah sampai 100.000, menentukan kelipatan persekutuan terkecil (KPK) dan faktor persekutuan terbesar (FPB), melakukan operasi penjumlahan dan pengurangan pecahan, serta menghitung keliling bangun datar.',
    cpFaseCSem1:
      'Menyelesaikan masalah kontekstual bilangan cacah sampai 100.000, menentukan kelipatan persekutuan terkecil (KPK) dan faktor persekutuan terbesar (FPB), melakukan operasi penjumlahan dan pengurangan pecahan, serta menghitung keliling bangun datar.',
    cpFaseCSem2:
      'Mengukur dan membandingkan besar sudut menggunakan busur derajat, menganalisis ciri bangun datar dan luas daerah gabungan, mengolah bilangan cacah sampai 1.000.000, serta menafsirkan data pada piktogram dan diagram batang.',
    tujuanPembelajaran: [
      'Menyelesaikan masalah kontekstual operasi bilangan cacah sampai 100.000, KPK, dan FPB',
      'Menghitung keliling dan luas bangun datar gabungan serta menginterpretasi data tabel sederhana',
    ],
  },
  {
    kode: 'IPAS',
    nama: 'Ilmu Pengetahuan Alam & Sosial (IPAS)',
    kelompok: 'Wajib',
    kktp: 75,
    urutan: 5,
    cpFaseA:
      'Mengamati bagian tubuh makhluk hidup, perubahan benda di lingkungan rumah, serta mengenal peran anggota keluarga dan lingkungan sekitar secara kontekstual (terintegrasi).',
    cpFaseB:
      'Menyelidiki siklus hidup makhluk hidup, wujud zat, gaya dan energi sederhana, serta mengenal kenampakan alam, peta daerah, dan kegiatan ekonomi masyarakat lokal.',
    cpFaseC:
      'Melakukan penyelidikan ilmiah tentang sifat-sifat cahaya dan bunyi, menganalisis hubungan antarmakhluk hidup dalam jaring makanan ekosistem, mengenal pemanfaatan magnet, listrik, dan teknologi sederhana, serta memahami perubahan permukaan bumi.',
    cpFaseCSem1:
      'Melakukan penyelidikan ilmiah tentang sifat-sifat cahaya dan bunyi, menganalisis hubungan antarmakhluk hidup dalam jaring makanan ekosistem, mengenal pemanfaatan magnet, listrik, dan teknologi sederhana, serta memahami perubahan permukaan bumi.',
    cpFaseCSem2:
      'Menjelaskan cara kerja sistem pernapasan dan pencernaan manusia serta cara memelihara kesehatannya, menganalisis letak dan kondisi geografis Indonesia sebagai negara maritim dan agraris, serta mengapresiasi warisan budaya daerah.',
    tujuanPembelajaran: [
      'Menyelidiki sifat cahaya, bunyi, serta hubungan antar komponen ekosistem dan jaring makanan',
      'Mengidentifikasi kondisi geografis dan warisan budaya daerah dalam aktivitas ekonomi masyarakat',
    ],
  },
  {
    kode: 'PJOK',
    nama: 'Pendidikan Jasmani, Olahraga & Kesehatan',
    kelompok: 'Wajib',
    kktp: 75,
    urutan: 6,
    cpFaseA:
      'Mempraktikkan gerak dasar lokomotor, nonlokomotor, dan manipulatif sederhana melalui permainan aktif serta membiasakan kebersihan diri dan jajanan sehat.',
    cpFaseB:
      'Menerapkan variasi pola gerak dasar dalam permainan tradisional dan olahraga beregu, menjaga kebugaran jasmani, serta menunjukkan sikap sportif dan kerja sama.',
    cpFaseC:
      'Mempraktikkan variasi dan kombinasi pola gerak dasar lokomotor, nonlokomotor, dan manipulatif dalam permainan invasi, net, lapangan, bela diri dasar, serta rangkaian gerak berirama dengan menjunjung tinggi sportivitas dan kerja sama tim.',
    cpFaseCSem1:
      'Mempraktikkan variasi dan kombinasi pola gerak dasar lokomotor, nonlokomotor, dan manipulatif dalam permainan invasi, net, lapangan, bela diri dasar, serta rangkaian gerak berirama dengan menjunjung tinggi sportivitas dan kerja sama tim.',
    cpFaseCSem2:
      'Mempraktikkan gerak dasar senam lantai, aktivitas kebugaran jasmani dan pengenalan aktivitas air secara aman, serta memahami cara pencegahan cedera olahraga dan bahaya rokok maupun zat adiktif bagi kesehatan tubuh.',
    tujuanPembelajaran: [
      'Mempraktikkan variasi gerak dasar lokomotor, nonlokomotor, dan manipulatif permainan bola besar',
      'Menerapkan pola hidup sehat, kebugaran jasmani, dan keselamatan diri saat beraktivitas',
    ],
  },
  {
    kode: 'SENI',
    nama: 'Seni Rupa & Budaya',
    kelompok: 'Wajib',
    kktp: 75,
    urutan: 7,
    cpFaseA:
      'Mengenal unsur garis, bentuk, dan warna dasar melalui kegiatan menggambar bebas, mewarnai, dan membentuk karya sederhana dari bahan sekitar dengan gembira.',
    cpFaseB:
      'Mengeksplorasi komposisi warna, tekstur, dan pola dekoratif daerah serta menciptakan karya dua dan tiga dimensi dengan memperhatikan kerapian dan ekspresi diri.',
    cpFaseC:
      'Mengidentifikasi dan menerapkan unsur serta prinsip ritme dalam karya seni rupa dua dimensi ekspresif, serta mengeksplorasi teknik ikatan dan simpul untuk menciptakan karya makrame sederhana yang rapi dan estetis.',
    cpFaseCSem1:
      'Mengidentifikasi dan menerapkan unsur serta prinsip ritme dalam karya seni rupa dua dimensi ekspresif, serta mengeksplorasi teknik ikatan dan simpul untuk menciptakan karya makrame sederhana yang rapi dan estetis.',
    cpFaseCSem2:
      'Mengeksplorasi teknik anyaman tradisional Nusantara dan menciptakan karya kriya fungsional dari bahan daur ulang ramah lingkungan dengan memperhatikan prinsip keseimbangan, proporsi, dan apresiasi budaya lokal.',
    tujuanPembelajaran: [
      'Mengeksplorasi unsur ritme, tekstur, dan prinsip keseimbangan dalam karya gambar ekspresif',
      'Menciptakan karya kriya anyaman atau makrame sederhana memanfaatkan bahan ramah lingkungan',
    ],
  },
  {
    kode: 'BING',
    nama: 'Bahasa Inggris',
    kelompok: 'Wajib',
    kktp: 72,
    urutan: 8,
    cpFaseA:
      'Mengenali kosakata dasar sapaan, angka, warna, dan benda di kelas melalui lagu, gerak, serta merespons instruksi lisan singkat secara menyenangkan.',
    cpFaseB:
      'Menggunakan ungkapan sederhana untuk memperkenalkan diri, hobi, waktu, dan aktivitas harian secara lisan maupun membaca kalimat pendek bergambar.',
    cpFaseC:
      'Memahami dan menggunakan kosakata serta ungkapan sederhana secara lisan dan tulis tentang rasa makanan dan minuman (tastes), satuan harga barang (how much is it?), serta keluhan kesehatan sehari-hari (health complaints).',
    cpFaseCSem1:
      'Memahami dan menggunakan kosakata serta ungkapan sederhana secara lisan dan tulis tentang rasa makanan dan minuman (tastes), satuan harga barang (how much is it?), serta keluhan kesehatan sehari-hari (health complaints).',
    cpFaseCSem2:
      'Mendeskripsikan bagian-bagian tubuh dan fungsinya (parts of the body), menyusun kalimat perbandingan kata sifat (comparative adjectives), serta menyebutkan dan menuliskan tanggal dan bulan (dates and months) dalam konteks komunikasi harian.',
    tujuanPembelajaran: [
      'Mengidentifikasi kosakata rasa makanan, harga sederhana, dan anggota tubuh dalam percakapan harian',
      'Menyusun kalimat sederhana untuk mendeskripsikan kebiasaan dan kegiatan sehari-hari',
    ],
  },
  {
    kode: 'MULOK',
    nama: 'Bahasa Daerah & Koding Dasar',
    kelompok: 'Muatan Lokal',
    kktp: 75,
    urutan: 9,
    cpFaseA:
      'Mengenal kosakata sopan santun bahasa daerah, permainan tradisional setempat, serta mengenali pola urutan langkah sederhana dalam kegiatan sehari-hari.',
    cpFaseB:
      'Menggunakan percakapan bahasa daerah secara santun, mengenal aksara/cerita rakyat setempat, serta menyusun instruksi logika berurutan secara unplug maupun visual.',
    cpFaseC:
      'Berkomunikasi menggunakan unggah-ungguh bahasa daerah secara santun sesuai lawan bicara, memahami isi cerita rakyat atau dongeng lokal, serta menyusun urutan langkah logis dalam aktivitas sehari-hari.',
    cpFaseCSem1:
      'Berkomunikasi menggunakan unggah-ungguh bahasa daerah secara santun sesuai lawan bicara, memahami isi cerita rakyat atau dongeng lokal, serta menyusun urutan langkah logis dalam aktivitas sehari-hari.',
    cpFaseCSem2:
      'Membaca dan menulis kalimat sederhana menggunakan aksara daerah, berpartisipasi melestarikan seni sastra dan kearifan lokal setempat, serta merancang algoritma sederhana dan pemecahan masalah berbasis logika komputasional.',
    tujuanPembelajaran: [
      'Berkomunikasi menggunakan unggah-ungguh bahasa daerah dalam dialog keseharian',
      'Menyusun pola algoritma sederhana melalui aktivitas permainan logika terstruktur',
    ],
  },
];

export const DEFAULT_PROGRAM_KURIKULUM: Omit<ProgramKurikulum, 'id'>[] = [
  // B. KOKURIKULER (Pembelajaran Mendalam, Lintas Disiplin & 7 Kebiasaan Anak Indonesia Hebat)
  {
    jenis: 'Kokurikuler',
    kode: 'KOK-01',
    nama: 'Projek Lintas Disiplin: Peduli Ekosistem & Sampah Sekolah',
    dimensiUtama: 'Penalaran Kritis, Kolaborasi & Kewargaan',
    cpFaseA:
      'Mengenal jenis sampah organik dan anorganik di sekitar kelas serta membiasakan membuang sampah pada tempatnya bersama teman.',
    cpFaseB:
      'Melakukan pemilahan sampah sekolah, mengolah barang bekas menjadi benda berguna, dan mempresentasikan poster ajakan kebersihan.',
    cpFaseC:
      'Mengobservasi alur pemilahan sampah organik dan anorganik sekolah, merancang peta aksi kebersihan kelas, serta memulai pembuatan kompos sederhana secara kolaboratif.',
    cpFaseCSem1:
      'Mengobservasi alur pemilahan sampah organik dan anorganik sekolah, merancang peta aksi kebersihan kelas, serta memulai pembuatan kompos sederhana secara kolaboratif.',
    cpFaseCSem2:
      'Mengevaluasi dampak pengurangan sampah dan hasil kompos sekolah secara berkelanjutan, menyusun laporan refleksi proyek, serta mengampanyekan gaya hidup hijau kepada warga sekolah.',
    urutan: 1,
  },
  {
    jenis: 'Kokurikuler',
    kode: 'KOK-02',
    nama: 'Gerakan 7 Kebiasaan Anak Indonesia Hebat',
    dimensiUtama: 'Keimanan, Kemandirian & Kesehatan',
    cpFaseA:
      'Membiasakan bangun pagi, beribadah, makan sehat bergizi, dan tidur tepat waktu dengan bimbingan orang tua dan guru.',
    cpFaseB:
      'Menjalankan 7 kebiasaan secara konsisten melalui jurnal harian, berolahraga teratur, gemar membaca, dan peduli teman di sekolah.',
    cpFaseC:
      'Menerapkan 7 kebiasaan anak Indonesia hebat secara teratur melalui catatan refleksi pribadi dan pembiasaan disiplin positif di rumah maupun kelas.',
    cpFaseCSem1:
      'Menerapkan 7 kebiasaan anak Indonesia hebat secara teratur melalui catatan refleksi pribadi dan pembiasaan disiplin positif di rumah maupun kelas.',
    cpFaseCSem2:
      'Merefleksikan manfaat jangka panjang 7 kebiasaan secara mandiri (mindful), menjadi teladan kedisiplinan bagi adik kelas, dan berkontribusi dalam aksi sosial lingkungan.',
    urutan: 2,
  },
  {
    jenis: 'Kokurikuler',
    kode: 'KOK-03',
    nama: 'Gelar Karya Kearifan Lokal & Kewirausahaan Cilik',
    dimensiUtama: 'Kreativitas, Komunikasi & Kewargaan',
    cpFaseA:
      'Mengenal makanan tradisional dan permainan rakyat daerah setempat melalui kegiatan bermain dan bercerita bersama.',
    cpFaseB:
      'Bekerja sama membuat produk sederhana bertema budaya lokal dan belajar menghitung nilai tukar secara jujur.',
    cpFaseC:
      'Mengidentifikasi potensi produk budaya lokal daerah, merancang sketsa karya kreatif, dan menyusun estimasi bahan serta modal sederhana secara berkelompok.',
    cpFaseCSem1:
      'Mengidentifikasi potensi produk budaya lokal daerah, merancang sketsa karya kreatif, dan menyusun estimasi bahan serta modal sederhana secara berkelompok.',
    cpFaseCSem2:
      'Memproduksi karya kearifan lokal Nusantara secara kolaboratif, mempresentasikannya pada Gelar Karya sekolah dengan perhitungan modal jujur, serta merefleksikan pengalaman belajar bermakna.',
    urutan: 3,
  },
  // C. EKSTRAKURIKULER (Pengembangan Minat, Bakat & Karakter)
  {
    jenis: 'Ekstrakurikuler',
    kode: 'EKS-01',
    nama: 'Pramuka (Praja Muda Karana)',
    dimensiUtama: 'Kemandirian, Kolaborasi & Kewargaan',
    cpFaseA:
      'Mengenal Dwi Satya dan Dwi Darma Siaga melalui permainan baris-berbaris sederhana, bernyanyi, dan kerja sama barung.',
    cpFaseB:
      'Mempraktikkan simpul dasar, yel-yel kreatif, kepedulian alam, dan kedisiplinan dalam kegiatan Siaga menuju Penggalang.',
    cpFaseC:
      'Memahami dan mengamalkan Tri Satya serta Dasa Darma Penggalang, menguasai teknik tali-temali dasar hingga lanjutan, serta melatih kedisiplinan dan kerja sama regu.',
    cpFaseCSem1:
      'Memahami dan mengamalkan Tri Satya serta Dasa Darma Penggalang, menguasai teknik tali-temali dasar hingga lanjutan, serta melatih kedisiplinan dan kerja sama regu.',
    cpFaseCSem2:
      'Menerapkan kepemimpinan regu dalam penjelajahan, membaca sandi dan kompas dasar secara tepat, serta melaksanakan kegiatan bakti lingkungan dan perkemahan sekolah.',
    urutan: 1,
  },
  {
    jenis: 'Ekstrakurikuler',
    kode: 'EKS-02',
    nama: 'Klub Sains & Robotika Koding',
    dimensiUtama: 'Penalaran Kritis & Kreativitas',
    cpFaseA:
      'Melakukan eksperimen sains sederhana yang aman dan permainan urutan logika visual untuk menumbuhkan rasa ingin tahu.',
    cpFaseB:
      'Mengamati fenomena sains harian secara sistematis dan menyusun proyek blok logika koding sederhana secara berpasangan.',
    cpFaseC:
      'Melakukan eksperimen pengamatan fenomena alam secara terstruktur serta menyusun rangkaian logika pemrograman blok visual dasar dengan teliti.',
    cpFaseCSem1:
      'Melakukan eksperimen pengamatan fenomena alam secara terstruktur serta menyusun rangkaian logika pemrograman blok visual dasar dengan teliti.',
    cpFaseCSem2:
      'Merancang eksperimen ilmiah mandiri, membangun prototipe sederhana atau proyek koding interaktif, dan mempresentasikan hasil temuan secara komunikatif.',
    urutan: 2,
  },
  {
    jenis: 'Ekstrakurikuler',
    kode: 'EKS-03',
    nama: 'Olahraga & Futsal',
    dimensiUtama: 'Kesehatan & Kolaborasi',
    cpFaseA:
      'Mengembangkan koordinasi gerak lari, keseimbangan, dan kegembiraan bermain bola secara sportif bersama teman.',
    cpFaseB:
      'Menguasai teknik dasar mengumpan, menggiring bola, serta mematuhi aturan permainan tim dengan menjunjung sportivitas.',
    cpFaseC:
      'Menguasai teknik kontrol, mengumpan, dan menggiring bola secara terukur serta membangun kekompakan posisi dan sportivitas dalam latihan tim.',
    cpFaseCSem1:
      'Menguasai teknik kontrol, mengumpan, dan menggiring bola secara terukur serta membangun kekompakan posisi dan sportivitas dalam latihan tim.',
    cpFaseCSem2:
      'Menerapkan strategi kerja sama tim dalam pertandingan persahabatan, menjaga daya tahan fisik secara konsisten, dan menunjukkan kepemimpinan positif di lapangan.',
    urutan: 3,
  },
  {
    jenis: 'Ekstrakurikuler',
    kode: 'EKS-04',
    nama: 'Seni Budaya, Paduan Suara & Tari Nusantara',
    dimensiUtama: 'Kreativitas, Komunikasi & Kewargaan',
    cpFaseA:
      'Mengekspresikan irama lagu anak, gerak tari sederhana, dan gambar kreatif dengan percaya diri.',
    cpFaseB:
      'Menampilkan vokal harmonis, gerak tari kreasi daerah, atau karya seni rupa secara serempak dalam kelompok.',
    cpFaseC:
      'Melatih teknik pernapasan vokal, keselarasan gerak dasar tari Nusantara, serta kepekaan irama dalam latihan kelompok seni secara disiplin.',
    cpFaseCSem1:
      'Melatih teknik pernapasan vokal, keselarasan gerak dasar tari Nusantara, serta kepekaan irama dalam latihan kelompok seni secara disiplin.',
    cpFaseCSem2:
      'Menghayati dinamika musikal atau koreografi Nusantara, mengkreasikan penampilan seni orisinal, dan tampil percaya diri pada pentas apresiasi sekolah.',
    urutan: 4,
  },
  {
    jenis: 'Ekstrakurikuler',
    kode: 'EKS-05',
    nama: 'Literasi & Jurnalistik Cilik',
    dimensiUtama: 'Komunikasi & Penalaran Kritis',
    cpFaseA:
      'Menumbuhkan kegemaran membaca buku cerita bergambar dan menceritakan kembali isi bacaan secara lisan.',
    cpFaseB:
      'Menulis ringkasan buku, puisi anak, dan berita mading sekolah sederhana dengan bahasa yang santun.',
    cpFaseC:
      'Menyusun pertanyaan wawancara sederhana, mencatat fakta kegiatan sekolah secara akurat, serta menulis berita singkat mading dengan ejaan yang tepat.',
    cpFaseCSem1:
      'Menyusun pertanyaan wawancara sederhana, mencatat fakta kegiatan sekolah secara akurat, serta menulis berita singkat mading dengan ejaan yang tepat.',
    cpFaseCSem2:
      'Mengembangkan artikel fitur atau buletin sekolah secara kreatif, melakukan penyuntingan naskah secara kolaboratif, dan memublikasikan karya literasi kelas.',
    urutan: 5,
  },
];

export const DEFAULT_SISWA: Omit<Siswa, 'id'>[] = [
  {
    nis: '212205001',
    nisn: '0145829101',
    namaLengkap: 'Aisyah Putri Azzahra',
    jenisKelamin: 'P',
    tempatLahir: 'Bandung',
    tanggalLahir: '2014-05-14',
    agama: 'Islam',
    namaOrangTua: 'Budi Santoso',
    alamat: 'Jl. Melati Indah No. 12, Bandung',
    sakit: 1,
    izin: 0,
    alpha: 0,
    ekstrakurikuler: 'Pramuka (Sangat Baik), Klub Sains & Robotika Koding (Sangat Baik)',
    catatanWaliKelas:
      'Aisyah menunjukkan rasa ingin tahu yang tinggi dalam proyek eksplorasi IPAS dan konsisten membantu teman saat diskusi kelompok.',
    statusKenaikan: 'Naik ke Kelas VI (Enam)',
  },
  {
    nis: '212205002',
    nisn: '0145829102',
    namaLengkap: 'Bagas Pratama Kusuma',
    jenisKelamin: 'L',
    tempatLahir: 'Cimahi',
    tanggalLahir: '2014-08-22',
    agama: 'Islam',
    namaOrangTua: 'Agus Kusuma',
    alamat: 'Komplek Bumi Asri Blok C4, Bandung',
    sakit: 2,
    izin: 1,
    alpha: 0,
    ekstrakurikuler: 'Olahraga & Futsal (Sangat Baik), Pramuka (Baik)',
    catatanWaliKelas:
      'Bagas aktif berkolaborasi dalam kegiatan olahraga dan proyek kelompok. Perlu latihan rutin pada soal cerita Matematika bertahap.',
    statusKenaikan: 'Naik ke Kelas VI (Enam)',
  },
  {
    nis: '212205003',
    nisn: '0145829103',
    namaLengkap: 'Clara Nadia Gunawan',
    jenisKelamin: 'P',
    tempatLahir: 'Bandung',
    tanggalLahir: '2014-03-09',
    agama: 'Kristen',
    namaOrangTua: 'Daniel Gunawan',
    alamat: 'Jl. Surya Sumantri No. 88, Bandung',
    sakit: 0,
    izin: 1,
    alpha: 0,
    ekstrakurikuler: 'Seni Budaya, Paduan Suara & Tari Nusantara (Sangat Baik), Literasi & Jurnalistik Cilik (Sangat Baik)',
    catatanWaliKelas:
      'Clara memiliki kemampuan komunikasi lisan dan tulisan yang sangat terstruktur serta antusias mengaitkan bacaan dengan pengalaman sehari-hari.',
    statusKenaikan: 'Naik ke Kelas VI (Enam)',
  },
  {
    nis: '212205004',
    nisn: '0145829104',
    namaLengkap: 'Dimas Arya Saputra',
    jenisKelamin: 'L',
    tempatLahir: 'Garut',
    tanggalLahir: '2014-11-02',
    agama: 'Islam',
    namaOrangTua: 'Hendra Saputra',
    alamat: 'Jl. Cikutra Barat No. 27, Bandung',
    sakit: 3,
    izin: 2,
    alpha: 1,
    ekstrakurikuler: 'Pramuka (Baik), Seni Budaya, Paduan Suara & Tari Nusantara (Baik)',
    catatanWaliKelas:
      'Dimas menunjukkan kreativitas tinggi di Seni Rupa. Kehadiran yang lebih konsisten dan bimbingan bertahap di literasi membaca akan sangat membantu perkembangannya.',
    statusKenaikan: 'Naik ke Kelas VI (Enam)',
  },
  {
    nis: '212205005',
    nisn: '0145829105',
    namaLengkap: 'Nayla Khairunnisa',
    jenisKelamin: 'P',
    tempatLahir: 'Sumedang',
    tanggalLahir: '2014-07-19',
    agama: 'Islam',
    namaOrangTua: 'Rina Marlina',
    alamat: 'Jl. Antapani Lama No. 9, Bandung',
    sakit: 0,
    izin: 0,
    alpha: 0,
    ekstrakurikuler: 'Klub Sains & Robotika Koding (Sangat Baik), Pramuka (Sangat Baik)',
    catatanWaliKelas:
      'Nayla sangat mandiri dan teliti dalam memecahkan persoalan numerasi serta mampu mempresentasikan hasil percobaan dengan percaya diri.',
    statusKenaikan: 'Naik ke Kelas VI (Enam)',
  },
  {
    nis: '212205006',
    nisn: '0145829106',
    namaLengkap: 'Raka Mahendra Putra',
    jenisKelamin: 'L',
    tempatLahir: 'Bandung',
    tanggalLahir: '2014-01-28',
    agama: 'Hindu',
    namaOrangTua: 'Made Mahendra',
    alamat: 'Jl. Buah Batu No. 104, Bandung',
    sakit: 1,
    izin: 1,
    alpha: 0,
    ekstrakurikuler: 'Seni Budaya, Paduan Suara & Tari Nusantara (Sangat Baik), Olahraga & Futsal (Baik)',
    catatanWaliKelas:
      'Raka sopan, penuh empati terhadap teman, dan sangat menonjol pada kegiatan praktik IPAS serta pelestarian seni budaya daerah.',
    statusKenaikan: 'Naik ke Kelas VI (Enam)',
  },
];

// Preset score profiles per student index (0..5) across 9 subjects
const SCORE_MATRIX: number[][] = [
  [92, 90, 91, 88, 94, 86, 89, 87, 90], // Aisyah
  [84, 82, 78, 71, 80, 93, 82, 74, 81], // Bagas
  [91, 93, 95, 86, 89, 84, 92, 94, 88], // Clara
  [78, 76, 68, 66, 72, 82, 91, 69, 77], // Dimas
  [90, 88, 89, 95, 92, 85, 86, 88, 94], // Nayla
  [88, 90, 84, 80, 88, 89, 93, 82, 91], // Raka
];

const SCORE_MATRIX_SEM2: number[][] = [
  [94, 92, 93, 91, 96, 88, 91, 90, 93], // Aisyah
  [86, 85, 82, 77, 84, 94, 85, 79, 84], // Bagas
  [93, 94, 96, 89, 92, 87, 94, 96, 91], // Clara
  [82, 80, 75, 73, 78, 85, 93, 75, 81], // Dimas
  [92, 90, 91, 97, 94, 88, 89, 91, 96], // Nayla
  [90, 92, 87, 84, 91, 91, 95, 86, 93], // Raka
];

export function buildSeedNilai(
  siswaIds: number[],
  mapelList: MataPelajaran[],
  semester: SemesterNumber = 1,
  siswaAgamaMap?: Map<number, string>
): Omit<NilaiRecord, 'id'>[] {
  const now = new Date().toISOString();
  const records: Omit<NilaiRecord, 'id'>[] = [];
  const matrix = semester === 2 ? SCORE_MATRIX_SEM2 : SCORE_MATRIX;

  siswaIds.forEach((siswaId, sIdx) => {
    const profile = matrix[sIdx % matrix.length];
    const siswaAgama = siswaAgamaMap?.get(siswaId);

    mapelList.forEach((mapel, mIdx) => {
      const base = profile[mIdx % profile.length];
      const sas = Math.min(100, Math.max(55, base));
      const nilaiAkhir = hitungNilaiAkhir(sas);

      const tpUtama = mapel.tujuanPembelajaran[0] || `materi inti ${mapel.nama}`;
      const tpKedua = mapel.tujuanPembelajaran[1] || `penerapan konsep ${mapel.nama}`;

      let deskripsi = '';
      if (isMapelAgama(mapel) && siswaAgama) {
        const agamaPreset = DEFAULT_CAPAIAN_AGAMA_KELAS5[normalizeAgamaKey(siswaAgama)]?.[semester];
        if (agamaPreset) {
          deskripsi = formatDeskripsiCapaian(agamaPreset, nilaiAkhir, mapel.kktp, mapel.nama);
        }
      } else {
        const mapelPreset = DEFAULT_CAPAIAN_KELAS5[mapel.kode.toUpperCase()]?.[semester];
        if (mapelPreset) {
          deskripsi = formatDeskripsiCapaian(mapelPreset, nilaiAkhir, mapel.kktp, mapel.nama);
        }
      }

      if (!deskripsi) {
        if (semester === 2) {
          if (nilaiAkhir >= 88) {
            deskripsi = `Menunjukkan peningkatan capaian yang sangat baik di semester genap pada ${tpKedua.toLowerCase()} serta konsisten menguasai ${tpUtama.toLowerCase()}.`;
          } else if (nilaiAkhir >= mapel.kktp) {
            deskripsi = `Menunjukkan kemajuan baik di semester genap dalam ${tpKedua.toLowerCase()} dan mampu menerapkan ${tpUtama.toLowerCase()} secara kontekstual.`;
          } else {
            deskripsi = `Menunjukkan perkembangan awal pada ${tpUtama.toLowerCase()}, dan perlu penguatan berkelanjutan pada ${tpKedua.toLowerCase()} menjelang kelas VI.`;
          }
        } else if (nilaiAkhir >= 88) {
          deskripsi = `Menunjukkan penguasaan sangat baik dalam ${tpUtama.toLowerCase()}, serta mampu merefleksikan pemahaman secara mendalam pada ${tpKedua.toLowerCase()}.`;
        } else if (nilaiAkhir >= mapel.kktp) {
          deskripsi = `Menunjukkan penguasaan baik dalam ${tpUtama.toLowerCase()}, namun perlu penguatan bertahap dalam ${tpKedua.toLowerCase()}.`;
        } else {
          deskripsi = `Mulai memahami konsep dasar ${tpUtama.toLowerCase()}, dan memerlukan pendampingan kontekstual lebih lanjut pada ${tpKedua.toLowerCase()}.`;
        }
      }

      records.push({
        siswaId,
        mapelId: mapel.id,
        semester,
        formatif1: sas,
        formatif2: sas,
        formatif3: sas,
        sumatifLingkup: sas,
        sumatifAkhir: sas,
        nilaiAkhir,
        deskripsiCapaian: deskripsi,
        updatedAt: now,
      });
    });
  });

  return records;
}

export function buildSeedDeepLearning(
  siswaIds: number[],
  semester: SemesterNumber = 1
): Omit<DeepLearningObservasi, 'id'>[] {
  const now = new Date().toISOString();
  const programDefault =
    semester === 2
      ? 'Gelar Karya Kearifan Lokal & Kewirausahaan Cilik · Gerakan 7 Kebiasaan Anak Indonesia Hebat'
      : 'Projek Lintas Disiplin: Peduli Ekosistem & Sampah Sekolah · Gerakan 7 Kebiasaan Anak Indonesia Hebat';

  const presets = [
    { bks: 4, bmk: 4, mgb: 4, imn: 4, kwg: 4, pkr: 4, krt: 3, klb: 4, kmd: 4, ksh: 3, kmk: 4, note: 'Sangat reflektif saat menyimpulkan pembelajaran dan mampu menghubungkan konsep IPAS dengan kehidupan nyata.' },
    { bks: 3, bmk: 3, mgb: 4, imn: 3, kwg: 3, pkr: 2, krt: 3, klb: 4, kmd: 3, ksh: 4, kmk: 3, note: 'Antusias saat pembelajaran berbasis proyek kolaboratif; perlu dorongan strategi metakognitif pada soal pemecahan masalah.' },
    { bks: 4, bmk: 4, mgb: 4, imn: 4, kwg: 4, pkr: 4, krt: 4, klb: 3, kmd: 4, ksh: 3, kmk: 4, note: 'Mampu mengajukan pertanyaan kritis dan mengekspresikan ide dengan bahasa yang runtut serta empatik.' },
    { bks: 2, bmk: 3, mgb: 3, imn: 3, kwg: 3, pkr: 2, krt: 4, klb: 3, kmd: 2, ksh: 3, kmk: 2, note: 'Menonjol pada ekspresi visual dan seni; perlu pembiasaan refleksi belajar harian dan pendampingan literasi.' },
    { bks: 4, bmk: 4, mgb: 3, imn: 4, kwg: 3, pkr: 4, krt: 4, klb: 3, kmd: 4, ksh: 3, kmk: 3, note: 'Sangat sistematis dalam penalaran logis dan pemecahan soal numerasi; mulai aktif memimpin diskusi teman sebaya.' },
    { bks: 3, bmk: 4, mgb: 4, imn: 4, kwg: 4, pkr: 3, krt: 4, klb: 4, kmd: 3, ksh: 4, kmk: 3, note: 'Menunjukkan kepedulian sosial yang kuat dan sangat menikmati pembelajaran berbasis praktik budaya dan eksperimen.' },
  ];

  const boost = (val: number) => (semester === 2 ? Math.min(4, val + (val < 3 ? 1 : 0)) : val);

  return siswaIds.map((siswaId, idx) => {
    const p = presets[idx % presets.length];
    return {
      siswaId,
      semester,
      programKokurikuler: programDefault,
      berkesadaran: boost(p.bks),
      bermakna: boost(p.bmk),
      menggembirakan: boost(p.mgb),
      keimanan: boost(p.imn),
      kewargaan: boost(p.kwg),
      penalaranKritis: boost(p.pkr),
      kreativitas: boost(p.krt),
      kolaborasi: boost(p.klb),
      kemandirian: boost(p.kmd),
      kesehatan: boost(p.ksh),
      komunikasi: boost(p.kmk),
      catatanObservasi:
        semester === 2
          ? `Perkembangan Semester 2: ${p.note}`
          : p.note,
      updatedAt: now,
    };
  });
}

export function parseEkskulStringToRecords(
  siswaId: number,
  semester: SemesterNumber,
  raw: string
): Omit<EkstrakurikulerSiswaRecord, 'id'>[] {
  const now = new Date().toISOString();
  const entries = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (entries.length === 0) {
    return [
      {
        siswaId,
        semester,
        namaKegiatan: 'Pramuka (Praja Muda Karana)',
        predikat: 'Baik',
        keterangan:
          'Aktif mengikuti kegiatan latihan kepramukaan, disiplin dalam regu, dan menunjukkan kerja sama yang baik.',
        updatedAt: now,
      },
    ];
  }

  return entries.map((entry) => {
    const match = entry.match(/^(.*?)\s*\((Sangat Baik|Baik|Cukup|Perlu Bimbingan)\)$/i);
    const namaKegiatan = match ? match[1].trim() : entry;
    const rawPred = match ? match[2].toLowerCase() : 'baik';
    let predikat: EkstrakurikulerSiswaRecord['predikat'] = 'Baik';
    if (rawPred === 'sangat baik') predikat = 'Sangat Baik';
    else if (rawPred === 'cukup') predikat = 'Cukup';
    else if (rawPred === 'perlu bimbingan') predikat = 'Perlu Bimbingan';

    const keterangan =
      predikat === 'Sangat Baik'
        ? `Menunjukkan partisipasi sangat aktif, keterampilan menonjol, serta sikap kepemimpinan dan kerja sama yang teladan dalam kegiatan ${namaKegiatan}.`
        : predikat === 'Baik'
        ? `Aktif mengikuti latihan rutin ${namaKegiatan}, mampu bekerja sama dalam tim, dan menunjukkan perkembangan keterampilan yang positif.`
        : `Mulai mengikuti kegiatan ${namaKegiatan} dengan baik dan perlu dorongan kepercayaan diri saat praktik kelompok.`;

    return {
      siswaId,
      semester,
      namaKegiatan,
      predikat,
      keterangan,
      updatedAt: now,
    };
  });
}

interface CapaianPreset {
  materiPokok: string;
  capaianTuntas: string;
  capaianPenguatan: string;
}

export const DEFAULT_CAPAIAN_AGAMA_KELAS5: Record<
  AgamaOption,
  { 1: CapaianPreset; 2: CapaianPreset }
> = {
  Islam: {
    1: {
      materiPokok: 'Surah Al-Ma’un, Asmaulhusna, Saling Menghargai & Hidup Lapang dengan Berbagi',
      capaianTuntas:
        'Menunjukkan penguasaan sangat baik dalam memahami pesan pokok Surah Al-Ma’un, meneladani Asmaulhusna, serta menerapkan sikap saling menghargai dan peduli berbagi di sekolah.',
      capaianPenguatan:
        'Perlu penguatan bertahap dalam menghafal ayat beserta maknanya dan membiasakan perilaku peduli serta amanah dalam kegiatan sehari-hari.',
    },
    2: {
      materiPokok:
        'Surah Ali Imran/64 & Al-Baqarah/256, Iman kepada Hari Akhir, Persaudaraan & Ibadah Haji/Kurban',
      capaianTuntas:
        'Menunjukkan penguasaan sangat baik pada pemahaman toleransi beragama, hikmah beriman kepada Hari Akhir, serta mempraktikkan sikap persaudaraan dan ibadah secara tertib.',
      capaianPenguatan:
        'Perlu pendampingan lebih lanjut dalam mengaitkan makna toleransi antarumat beragama dengan keteladanan akhlak mulia sehari-hari.',
    },
  },
  Kristen: {
    1: {
      materiPokok:
        'Kasih Allah dalam Keluarga & Sekolah, Teladan Pelayanan Yesus Kristus, serta Hidup Rukun & Saling Mengampuni',
      capaianTuntas:
        'Menunjukkan pemahaman sangat baik mengenai kasih Allah dalam keluarga dan sekolah serta mempraktikkan sikap saling mengampuni, melayani dengan tulus, dan hidup rukun bersama sesama.',
      capaianPenguatan:
        'Perlu penguatan bertahap dalam mengaitkan pesan kasih dan pengampunan Alkitab dengan sikap sabar serta tanggung jawab di kelas.',
    },
    2: {
      materiPokok:
        'Buah Roh (Kasih, Sukacita, Damai Sejahtera), Menjaga Alam Ciptaan Tuhan & Kepedulian Sosial',
      capaianTuntas:
        'Menunjukkan penguasaan sangat baik dalam menerapkan nilai Buah Roh, menjaga kelestarian alam ciptaan Tuhan, serta melayani teman dengan rendah hati dalam keberagaman.',
      capaianPenguatan:
        'Perlu pendampingan berkelanjutan dalam membiasakan sikap peduli lingkungan dan menghormati teman yang berbeda latar belakang.',
    },
  },
  Katolik: {
    1: {
      materiPokok:
        'Pribadi Laki-laki dan Perempuan sebagai Citra Allah yang Sederajat, Mengembangkan Talenta & Teladan Iman Tokoh Perjanjian Lama',
      capaianTuntas:
        'Menunjukkan pemahaman sangat baik mengenai martabat diri sebagai citra Allah yang sederajat, mampu mengembangkan talenta secara bertanggung jawab, serta meneladani tokoh iman.',
      capaianPenguatan:
        'Perlu penguatan dalam merefleksikan cara mengembangkan bakat pribadi untuk kebaikan bersama di keluarga dan sekolah.',
    },
    2: {
      materiPokok:
        'Yesus Mewartakan Kerajaan Allah, Karya Roh Kudus dalam Hidup Menggereja serta Kejujuran & Keadilan',
      capaianTuntas:
        'Menunjukkan penguasaan sangat baik dalam memahami pewartaan Kerajaan Allah melalui sikap jujur, adil, penuh belas kasih, serta berperan aktif menjaga kerukunan hidup.',
      capaianPenguatan:
        'Perlu pendampingan bertahap dalam membiasakan doa harian dan menerapkan nilai kejujuran serta kepedulian sosial secara konsisten.',
    },
  },
  Hindu: {
    1: {
      materiPokok:
        'Kitab Suci Weda sebagai Sumber Ajaran, Panca Sradha (Karma Phala & Moksha) & Penerapan Tri Hita Karana',
      capaianTuntas:
        'Menunjukkan penguasaan sangat baik dalam memahami ajaran Karma Phala serta mempraktikkan Tri Hita Karana melalui bakti kepada Hyang Widhi, kerukunan antarsesama, dan cinta lingkungan.',
      capaianPenguatan:
        'Perlu penguatan bertahap dalam menghubungkan hukum sebab-akibat (Karma Phala) dengan kebiasaan berpikir dan bertindak bijaksana setiap hari.',
    },
    2: {
      materiPokok:
        'Catur Guru (Bakti kepada Orang Tua, Guru, Pemerintah & Hyang Widhi), Catur Asrama & Tri Kaya Parisudha',
      capaianTuntas:
        'Menunjukkan pemahaman sangat baik terhadap ajaran Catur Guru serta konsisten menerapkan Tri Kaya Parisudha (berpikir, berkata, dan berbuat baik) dalam pergaulan.',
      capaianPenguatan:
        'Perlu pendampingan lebih lanjut dalam membiasakan ucapan santun (Wacika Parisudha) dan sikap hormat terhadap orang tua serta guru.',
    },
  },
  Buddha: {
    1: {
      materiPokok:
        'Riwayat Agung & Sifat Luhur Buddha, Hukum Karma serta Pengembangan Brahmavihara (Metta, Karuna, Mudita, Upekkha)',
      capaianTuntas:
        'Menunjukkan penguasaan sangat baik dalam meneladani sifat luhur Buddha serta mempraktikkan cinta kasih (Metta) dan belas kasih (Karuna) terhadap teman dan makhluk hidup.',
      capaianPenguatan:
        'Perlu penguatan bertahap dalam memahami hubungan perbuatan baik (Karma) dengan ketenangan batin serta sikap ramah di kelas.',
    },
    2: {
      materiPokok:
        'Pancasila Buddhis dalam Keseharian, Kemurahan Hati (Dana), Kesadaran Penuh (Sati) & Kerukunan Bermasyarakat',
      capaianTuntas:
        'Menunjukkan kemampuan sangat baik dalam menerapkan Pancasila Buddhis, membiasakan berdana dengan tulus, serta menjaga kesadaran penuh dan harmoni dalam keberagaman.',
      capaianPenguatan:
        'Perlu pendampingan berkelanjutan dalam melatih ketenangan diri (Sati) dan menjaga ucapan benar serta jujur saat berdiskusi.',
    },
  },
  Konghucu: {
    1: {
      materiPokok:
        'Lima Sifat Mulia (Wu Chang: Ren, Yi, Li, Zhi, Xin) & Bakti kepada Orang Tua serta Guru (Xiao)',
      capaianTuntas:
        'Menunjukkan penguasaan sangat baik dalam memahami Lima Sifat Mulia (Wu Chang) serta mempraktikkan sikap bakti (Xiao), kesusilaan, dan dapat dipercaya di rumah maupun sekolah.',
      capaianPenguatan:
        'Perlu penguatan bertahap dalam membiasakan tata krama santun (Li) serta ketepatan janji (Xin) dalam pergaulan sehari-hari.',
    },
    2: {
      materiPokok:
        'Ajaran Satya dan Tepasalira (Zhong Shu), Kitab Suci Si Shu & Menjaga Harmoni Keluarga dan Sekolah',
      capaianTuntas:
        'Menunjukkan pemahaman sangat baik terhadap ajaran Zhong Shu (satya dan tepasalira) serta mampu menerapkan tenggang rasa dan kerukunan di lingkungan majemuk.',
      capaianPenguatan:
        'Perlu pendampingan lebih lanjut dalam menerapkan sikap tepasalira dan saling menghormati perbedaan dengan teman sebaya.',
    },
  },
};

export const DEFAULT_CAPAIAN_KELAS5: Record<string, { 1: CapaianPreset; 2: CapaianPreset }> = {
  PAIBP: DEFAULT_CAPAIAN_AGAMA_KELAS5.Islam,
  PPKN: {
    1: {
      materiPokok: 'Pancasila dalam Kehidupanku & Norma dalam Kehidupanku (Hak dan Kewajiban)',
      capaianTuntas:
        'Menunjukkan pemahaman sangat baik dalam mengidentifikasi sejarah dan nilai Pancasila serta menerapkan norma, hak, dan kewajiban secara bertanggung jawab di rumah maupun sekolah.',
      capaianPenguatan:
        'Perlu pembiasaan konsisten dalam melaksanakan kesepakatan aturan kelas serta membedakan hak dan kewajiban dalam diskusi kelompok.',
    },
    2: {
      materiPokok: 'Keragaman Budaya Indonesiaku & Aku dan Lingkungan Sekitarku (NKRI & Gotong Royong)',
      capaianTuntas:
        'Menunjukkan capaian sangat baik dalam menghargai keragaman budaya Nusantara serta mempraktikkan musyawarah mufakat dan gotong royong menjaga persatuan dalam bingkai NKRI.',
      capaianPenguatan:
        'Perlu penguatan dalam menyampaikan pendapat secara santun saat musyawarah dan mengenali kekayaan budaya daerah lain di Indonesia.',
    },
  },
  BIND: {
    1: {
      materiPokok: 'Teks Deskripsi, Unsur Intrinsik Cerita, Teks Prosedur & Kalimat Langsung/Tidak Langsung',
      capaianTuntas:
        'Menunjukkan kemampuan sangat baik dalam menganalisis unsur cerita, menyusun teks deskripsi dan prosedur sesuai kaidah ejaan, serta aktif berdiskusi dengan kalimat santun.',
      capaianPenguatan:
        'Perlu latihan terarah dalam menemukan ide pokok paragraf, menggunakan tanda baca yang tepat, serta menyusun kalimat efektif saat menulis.',
    },
    2: {
      materiPokok: 'Teks Eksplanasi, Pengumuman & Surat Resmi, Membaca Memindai & Teks Eksposisi Ringkas',
      capaianTuntas:
        'Menunjukkan penguasaan sangat baik dalam menelaah informasi tersirat pada teks eksplanasi dan eksposisi serta menyajikan gagasan tertulis secara runtut dan komunikatif.',
      capaianPenguatan:
        'Perlu pendampingan membaca pemahaman untuk menyimpulkan isi teks eksplanasi dan menyunting ejaan serta kosa kata baku.',
    },
  },
  MTK: {
    1: {
      materiPokok: 'Bilangan Cacah s.d. 100.000, KPK & FPB, Pecahan serta Keliling Bangun Datar',
      capaianTuntas:
        'Menunjukkan penguasaan sangat baik dalam menyelesaikan soal kontekstual bilangan cacah sampai 100.000, menentukan KPK/FPB, operasi pecahan, serta menghitung keliling bangun datar.',
      capaianPenguatan:
        'Perlu latihan bertahap pada soal cerita KPK/FPB, penyamaan penyebut pecahan, dan ketelitian dalam langkah penyelesaian berhitung.',
    },
    2: {
      materiPokok: 'Sudut, Ciri Bangun Datar, Bilangan Cacah s.d. 1.000.000, Luas Daerah & Pengolahan Data',
      capaianTuntas:
        'Menunjukkan kemampuan sangat baik dalam mengukur sudut, menghitung luas bangun datar gabungan, mengolah bilangan cacah sampai 1.000.000, serta menafsirkan diagram data.',
      capaianPenguatan:
        'Perlu penguatan menggunakan busur derajat secara teliti, menghitung luas bangun gabungan, serta membaca data tabel dan piktogram.',
    },
  },
  IPAS: {
    1: {
      materiPokok: 'Cahaya & Bunyi, Harmoni dalam Ekosistem, Magnet/Listrik/Teknologi & Permukaan Bumi',
      capaianTuntas:
        'Menunjukkan kemampuan penyelidikan ilmiah sangat baik mengenai sifat cahaya, bunyi, rantai makanan ekosistem, energi listrik sederhana, serta dinamika bentuk permukaan bumi.',
      capaianPenguatan:
        'Perlu pendampingan dalam merumuskan kesimpulan percobaan sederhana serta menjelaskan keterkaitan antarkomponen ekosistem.',
    },
    2: {
      materiPokok: 'Sistem Pernapasan & Pencernaan Manusia, Kondisi Geografis Indonesia & Warisan Budaya',
      capaianTuntas:
        'Menunjukkan penguasaan sangat baik dalam menjelaskan cara kerja organ pernapasan dan pencernaan, membaca peta geografis maritim/agraris, serta melestarikan warisan budaya daerah.',
      capaianPenguatan:
        'Perlu penguatan mengidentifikasi fungsi organ tubuh manusia serta menghubungkan kondisi geografis Indonesia dengan kegiatan ekonomi masyarakat.',
    },
  },
  PJOK: {
    1: {
      materiPokok: 'Kombinasi Gerak Permainan Invasi/Net/Lapangan, Bela Diri & Gerak Berirama',
      capaianTuntas:
        'Menunjukkan koordinasi gerak sangat baik dalam variasi permainan bola besar dan kecil, menjaga sportivitas tim, serta mengikuti rangkaian gerak berirama dengan antusias.',
      capaianPenguatan:
        'Perlu latihan keseimbangan, ketepatan teknik dasar mengoper bola, dan kekompakan gerak saat bermain bersama kelompok.',
    },
    2: {
      materiPokok: 'Senam Lantai Dasar, Aktivitas Air/Kebugaran Jasmani & Pencegahan Bahaya Rokok/Cedera',
      capaianTuntas:
        'Menunjukkan penguasaan sangat baik pada aktivitas kebugaran jasmani, kelenturan gerak senam dasar, serta memahami cara menjaga kesehatan diri dan pencegahan cedera.',
      capaianPenguatan:
        'Perlu pembiasaan latihan daya tahan fisik secara teratur serta menjaga keselamatan diri saat mempraktikkan aktivitas ketangkasan.',
    },
  },
  SENI: {
    1: {
      materiPokok: 'Unsur & Prinsip Ritme Seni Rupa, Ikatan/Simpul & Karya Makrame Sederhana',
      capaianTuntas:
        'Menunjukkan kreativitas sangat baik dalam menerapkan prinsip ritme gambar ekspresif serta merangkai simpul ikatan menjadi karya makrame yang rapi dan estetis.',
      capaianPenguatan:
        'Perlu ketelitian lebih lanjut dalam menjaga proporsi komposisi warna dan kerapian teknik ikatan simpul pada karya kriya.',
    },
    2: {
      materiPokok: 'Anyaman Nusantara, Karya Daur Ulang Ramah Lingkungan & Prinsip Keseimbangan Karya',
      capaianTuntas:
        'Menunjukkan daya cipta sangat baik dalam membuat anyaman tradisional dan karya daur ulang ramah lingkungan dengan menerapkan prinsip keseimbangan serta proporsi.',
      capaianPenguatan:
        'Perlu bimbingan bertahap dalam merancang pola anyaman yang konsisten dan menyelesaikan detail akhir karya secara mandiri.',
    },
  },
  BING: {
    1: {
      materiPokok: 'Food & Drink Tastes, Prices (How Much Is It?) & Health Complaints (Stomachache/Fever)',
      capaianTuntas:
        'Menunjukkan penguasaan kosakata dan ungkapan komunikatif sangat baik terkait rasa makanan, harga barang, serta keluhan kesehatan dalam dialog lisan maupun tulisan pendek.',
      capaianPenguatan:
        'Perlu latihan pengucapan dan penyusunan kalimat sederhana untuk menyebutkan angka harga serta keluhan kesehatan sehari-hari.',
    },
    2: {
      materiPokok: 'Parts of the Body, Comparative Adjectives (Taller/Faster) & Dates/Months',
      capaianTuntas:
        'Menunjukkan kemampuan sangat baik dalam mendeskripsikan bagian tubuh, membandingkan ciri benda/orang (comparative), serta menyebutkan tanggal dan bulan secara tepat.',
      capaianPenguatan:
        'Perlu pembiasaan menulis dan melafalkan kalimat perbandingan sederhana serta kosakata urutan tanggal dengan percaya diri.',
    },
  },
  MULOK: {
    1: {
      materiPokok: 'Unggah-Ungguh Basa Daerah, Carita Pondok/Dongeng Lokal & Pola Urutan Logika',
      capaianTuntas:
        'Menunjukkan kemampuan sangat baik dalam bertutur menggunakan unggah-ungguh bahasa daerah secara santun, memahami cerita rakyat lokal, serta menyusun urutan langkah logis.',
      capaianPenguatan:
        'Perlu pembiasaan menggunakan kosakata krama/halus bahasa daerah dalam percakapan harian dan merangkai alur instruksi sederhana.',
    },
    2: {
      materiPokok: 'Aksara/Sastra Daerah, Pelestarian Kearifan Lokal & Pemecahan Masalah Komputasional',
      capaianTuntas:
        'Menunjukkan capaian sangat baik dalam membaca/menulis aksara daerah sederhana, mengapresiasi kearifan lokal, serta merancang algoritma pemecahan masalah secara terstruktur.',
      capaianPenguatan:
        'Perlu latihan membaca teks aksara daerah secara bertahap dan menguji urutan langkah algoritma agar lebih tepat.',
    },
  },
};

export function buildSeedCapaianKelas5(
  mapelList: MataPelajaran[]
): Omit<CapaianKompetensiTemplate, 'id'>[] {
  const now = new Date().toISOString();
  const rows: Omit<CapaianKompetensiTemplate, 'id'>[] = [];

  mapelList.forEach((m) => {
    if (isMapelAgama(m)) {
      AGAMA_LIST.forEach((agama) => {
        const presetAgama = DEFAULT_CAPAIAN_AGAMA_KELAS5[agama];
        ([1, 2] as SemesterNumber[]).forEach((sem) => {
          const preset = presetAgama[sem];
          rows.push({
            mapelId: m.id,
            semester: sem,
            agama,
            materiPokok: preset.materiPokok,
            capaianTuntas: preset.capaianTuntas,
            capaianPenguatan: preset.capaianPenguatan,
            updatedAt: now,
          });
        });
      });
      return;
    }

    const presetByKode = DEFAULT_CAPAIAN_KELAS5[m.kode.toUpperCase()];
    const tp1 = m.tujuanPembelajaran[0] || `kompetensi inti ${m.nama}`;
    const tp2 = m.tujuanPembelajaran[1] || `penerapan konsep ${m.nama}`;

    ([1, 2] as SemesterNumber[]).forEach((sem) => {
      const preset = presetByKode?.[sem];
      if (preset) {
        rows.push({
          mapelId: m.id,
          semester: sem,
          agama: '',
          materiPokok: preset.materiPokok,
          capaianTuntas: preset.capaianTuntas,
          capaianPenguatan: preset.capaianPenguatan,
          updatedAt: now,
        });
      } else {
        rows.push({
          mapelId: m.id,
          semester: sem,
          agama: '',
          materiPokok:
            sem === 1
              ? `Lingkup Materi Semester 1 ${m.nama}`
              : `Lingkup Materi Semester 2 ${m.nama}`,
          capaianTuntas:
            sem === 1
              ? `Menunjukkan penguasaan sangat baik pada ${tp1.toLowerCase()} di Semester 1 Kelas V.`
              : `Menunjukkan peningkatan capaian sangat baik pada ${tp2.toLowerCase()} di Semester 2 Kelas V.`,
          capaianPenguatan:
            sem === 1
              ? `Perlu penguatan berkelanjutan dalam memahami ${tp1.toLowerCase()} pada Semester 1.`
              : `Perlu pendampingan lebih lanjut dalam menerapkan ${tp2.toLowerCase()} pada Semester 2.`,
          updatedAt: now,
        });
      }
    });
  });

  return rows;
}
