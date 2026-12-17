import type { Role } from "@/domain/identity/roles";

export const DEMO_PASSWORD = "12121212";

export interface DemoUserDefinition {
  suffix: number;
  identifier: string;
  fullName: string;
  role: Role;
  classIndex?: number;
  classNumber?: number;
}

export const DEMO_TEACHER_NAMES = [
  "Guru Demo",
  "Dina Rahmawati, S.Pd.",
  "Budi Santoso, S.Kom.",
  "Rizky Pratama, S.Pd.",
  "Siti Mahardika, S.Pd.",
];

export const DEMO_STUDENT_NAMES = [
  "Siswa Demo",
  "Ahmad Fauzan",
  "Nadia Putri",
  "Raka Pratama",
  "Intan Permata",
  "Dimas Saputra",
  "Aulia Rahma",
  "Fajar Nugraha",
  "Salsa Amalia",
  "Bagas Ramadhan",
  "Nabila Zahra",
  "Rizal Maulana",
  "Citra Lestari",
  "Arif Hidayat",
  "Maya Safitri",
  "Yoga Prakoso",
  "Tiara Anindya",
  "Farhan Akbar",
  "Dewi Anggraini",
  "Ilham Kurniawan",
  "Putri Maharani",
  "Rendi Firmansyah",
  "Vina Oktaviani",
  "Aditia Pranata",
  "Laras Wulandari",
];

export const DEMO_USERS: DemoUserDefinition[] = [
  { suffix: 1, identifier: "admin", fullName: "Admin Demo", role: "admin" },
  { suffix: 2, identifier: "guru", fullName: DEMO_TEACHER_NAMES[0]!, role: "teacher" },
  {
    suffix: 3,
    identifier: "siswa",
    fullName: DEMO_STUDENT_NAMES[0]!,
    role: "student",
    classIndex: 0,
    classNumber: 0,
  },
  {
    suffix: 9001,
    identifier: "kepsek",
    fullName: "Kepala Sekolah Demo",
    role: "headmaster",
  },
  {
    suffix: 9002,
    identifier: "kurikulum",
    fullName: "Kurikulum Demo",
    role: "curriculum_coordinator",
  },
  ...DEMO_TEACHER_NAMES.slice(1).map((fullName, index) => ({
    suffix: 20_001 + index,
    identifier: `guru${index + 2}`,
    fullName,
    role: "teacher" as const,
  })),
  ...DEMO_STUDENT_NAMES.slice(1).map((fullName, index) => {
    const studentNumber = index + 2;
    const classIndex = Math.floor((studentNumber - 1) / 5);
    return {
      suffix: 21_000 + studentNumber,
      identifier: `siswa${studentNumber}`,
      fullName,
      role: "student" as const,
      classIndex,
      classNumber: (studentNumber - 1) % 5,
    };
  }),
];

export interface DemoQuestionDefinition {
  stem: string;
  options: string[];
  correct: number;
}

export function practiceQuestionsForSubject(code: string): DemoQuestionDefinition[] {
  switch (code) {
    case "MTK":
      return [
        {
          stem: "Harga sebuah buku Rp150.000 mendapat diskon 20%. Berapa harga setelah diskon?",
          options: ["Rp120.000", "Rp125.000", "Rp130.000", "Rp135.000"],
          correct: 0,
        },
        {
          stem: "Nilai x yang memenuhi 3x + 7 = 25 adalah...",
          options: ["4", "5", "6", "7"],
          correct: 2,
        },
        {
          stem: "Rata-rata dari data 72, 80, 84, dan 88 adalah...",
          options: ["78", "80", "81", "82"],
          correct: 2,
        },
        {
          stem: "Sebuah kelas memiliki 18 siswa dari total 30 siswa. Pecahan paling sederhana yang menyatakan bagian tersebut adalah...",
          options: ["3/5", "2/3", "5/8", "3/4"],
          correct: 0,
        },
        {
          stem: "Luas persegi panjang dengan panjang 12 cm dan lebar 7 cm adalah...",
          options: ["72 cm²", "78 cm²", "84 cm²", "96 cm²"],
          correct: 2,
        },
      ];
    case "BIN":
      return [
        {
          stem: "Kalimat yang paling efektif untuk laporan kegiatan adalah...",
          options: [
            "Para siswa-siswa mengikuti kegiatan literasi.",
            "Siswa mengikuti kegiatan literasi di perpustakaan.",
            "Kegiatan literasi adalah merupakan kegiatan membaca.",
            "Banyak siswa-siswa sedang melakukan kegiatan.",
          ],
          correct: 1,
        },
        {
          stem: "Gagasan utama sebuah paragraf biasanya menjelaskan...",
          options: [
            "inti pembahasan paragraf",
            "contoh terkecil dalam bacaan",
            "identitas penulis",
            "daftar sumber bacaan",
          ],
          correct: 0,
        },
        {
          stem: "Penulisan kata baku yang tepat adalah...",
          options: ["resiko", "aktifitas", "analisis", "ijin"],
          correct: 2,
        },
        {
          stem: "Dalam teks prosedur, bagian yang memuat urutan tindakan disebut...",
          options: ["orientasi", "langkah-langkah", "resolusi", "interpretasi"],
          correct: 1,
        },
        {
          stem: "Kalimat yang menyatakan pendapat disertai alasan dan data termasuk...",
          options: [
            "kalimat definisi",
            "kalimat argumentatif",
            "kalimat perintah",
            "kalimat langsung",
          ],
          correct: 1,
        },
      ];
    case "BD":
      return [
        {
          stem: "Kolom yang nilainya membedakan setiap baris dalam tabel disebut...",
          options: ["foreign key", "primary key", "index gabungan", "view"],
          correct: 1,
        },
        {
          stem: "Tabel Peserta memiliki kolom id_kelas yang merujuk tabel Kelas. Kolom id_kelas pada Peserta berperan sebagai...",
          options: ["primary key", "foreign key", "candidate key", "composite key"],
          correct: 1,
        },
        {
          stem: "Tujuan utama normalisasi tabel adalah...",
          options: [
            "mengurangi duplikasi dan anomali data",
            "menambah jumlah kolom tanpa aturan",
            "menghapus seluruh relasi",
            "mengganti basis data dengan berkas teks",
          ],
          correct: 0,
        },
        {
          stem: "Perintah SQL untuk mengambil data dari tabel adalah...",
          options: ["INSERT", "UPDATE", "SELECT", "DELETE"],
          correct: 2,
        },
        {
          stem: "Relasi satu kelas yang memiliki banyak peserta paling tepat digambarkan sebagai...",
          options: ["one-to-one", "one-to-many", "many-to-many", "tanpa relasi"],
          correct: 1,
        },
      ];
    case "BING":
      return [
        {
          stem: 'Choose the correct past form: "Yesterday, our class ___ the science exhibition."',
          options: ["visit", "visits", "visited", "visiting"],
          correct: 2,
        },
        {
          stem: 'The word "carefully" is closest in meaning to...',
          options: ["in a cautious way", "without a plan", "very quickly", "in a loud voice"],
          correct: 0,
        },
        {
          stem: "Which sentence gives a clear instruction?",
          options: [
            "The room is bright.",
            "Please submit your work before Friday.",
            "I submitted the work yesterday.",
            "The students are in the library.",
          ],
          correct: 1,
        },
        {
          stem: 'Choose the correct connector: "We reviewed the draft ___ we sent it to the teacher."',
          options: ["before", "because", "although", "unless"],
          correct: 0,
        },
        {
          stem: "A short text that retells events in the order they happened is a...",
          options: ["procedure", "recount", "advertisement", "report"],
          correct: 1,
        },
      ];
    default:
      return [
        {
          stem: "Dalam alur request web, komponen yang mengirim permintaan ke server adalah...",
          options: ["client", "database", "migration", "worker"],
          correct: 0,
        },
        {
          stem: "Method HTTP yang lazim dipakai untuk membaca sebuah resource adalah...",
          options: ["POST", "GET", "PATCH", "DELETE"],
          correct: 1,
        },
        {
          stem: "Status HTTP yang sesuai ketika resource berhasil dibuat adalah...",
          options: ["200 OK", "201 Created", "304 Not Modified", "404 Not Found"],
          correct: 1,
        },
        {
          stem: "Validasi input penting dilakukan di server karena...",
          options: [
            "input dari client tidak boleh dianggap tepercaya",
            "browser selalu mengirim data yang benar",
            "database tidak memerlukan batasan",
            "validasi hanya berpengaruh pada warna UI",
          ],
          correct: 0,
        },
        {
          stem: "Format response API yang konsisten membantu client untuk...",
          options: [
            "menafsirkan hasil dan error dengan pola yang dapat diprediksi",
            "mengakses database tanpa server",
            "menghapus kebutuhan otorisasi",
            "menyimpan semua password pengguna",
          ],
          correct: 0,
        },
      ];
  }
}
