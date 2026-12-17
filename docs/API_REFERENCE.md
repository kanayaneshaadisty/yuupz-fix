# Referensi API

Request yang mengubah data memeriksa asal request dan membutuhkan sesi dengan peran yang sesuai. Response JSON memakai envelope standar.

## Identitas dan ringkasan

| Metode | Rute                                         | Fungsi                                      |
| ------ | -------------------------------------------- | ------------------------------------------- |
| POST   | `/api/auth/sign-in/username`                 | Masuk dengan NIS/NIP/username               |
| POST   | `/api/auth/sign-out`                         | Keluar dari sesi                            |
| GET    | `/api/analytics/dashboard`                   | Dashboard sesuai peran                      |
| GET    | `/api/analytics/courses/{courseId}/learning` | Ringkasan course untuk Guru yang ditugaskan |

## Pengguna dan akademik

| Metode    | Rute                                   | Fungsi                                                |
| --------- | -------------------------------------- | ----------------------------------------------------- |
| GET, POST | `/api/users`                           | Admin melihat atau membuat akun Guru/Siswa            |
| PUT       | `/api/users/{userId}`                  | Admin memperbarui identitas/status akun yang dikelola |
| POST      | `/api/users/{userId}/reset-credential` | Admin membuat kata sandi sementara baru               |
| GET, POST | `/api/academic-years`                  | Tahun ajaran                                          |
| GET, POST | `/api/class-groups`                    | Kelas                                                 |
| GET, POST | `/api/subjects`                        | Mata pelajaran                                        |
| GET, POST | `/api/courses`                         | Course                                                |
| PUT       | `/api/courses/{courseId}/teachers`     | Tetapkan Guru                                         |
| PUT       | `/api/courses/{courseId}/students`     | Tetapkan Siswa                                        |

## Kegiatan belajar

| Metode    | Rute                                                | Fungsi                               |
| --------- | --------------------------------------------------- | ------------------------------------ |
| GET, POST | `/api/materials`                                    | Baca atau buat materi sesuai course  |
| POST      | `/api/materials/{materialId}/publish`               | Guru menerbitkan materi              |
| GET, POST | `/api/assignments`                                  | Daftar tugas atau Guru membuat tugas |
| POST      | `/api/assignments/{assignmentId}/publish`           | Guru menerbitkan tugas               |
| POST      | `/api/assignments/{assignmentId}/submit`            | Siswa mengumpulkan jawaban sendiri   |
| GET       | `/api/assignments/{assignmentId}/submissions`       | Guru membaca kiriman course-nya      |
| POST      | `/api/assignments/submissions/{submissionId}/grade` | Guru menyimpan nilai dan umpan balik |
| GET, POST | `/api/practice-quizzes`                             | Daftar atau buat kuis latihan        |
| POST      | `/api/practice-quizzes/{quizId}/attempts`           | Siswa memulai kuis latihan           |
| POST      | `/api/practice-quizzes/attempts/{attemptId}/submit` | Siswa mengirim jawaban kuis          |
| GET, POST | `/api/learning/announcements`                       | Baca atau buat pengumuman course     |
| GET       | `/api/learning/calendar`                            | Agenda tenggat tugas dan pengumuman  |
| GET       | `/api/learning/workbooks/template`                  | Unduh workbook Guru                  |

Route yang tidak lagi dipakai tidak terdaftar dalam aplikasi.
