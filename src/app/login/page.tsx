import { YuupzBrand } from "@/components/brand/yuupz-brand";
import { SignInForm } from "@/features/auth/components/sign-in-form";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import styles from "./login.module.css";

export default function LoginPage() {
  return (
    <main className={styles.page}>
      <div className={styles.layout}>
        <aside className={styles.brandPanel}>
          <Link href="/" className={styles.backLink}>
            <ArrowLeft aria-hidden="true" className="size-4" />
            Kembali ke beranda
          </Link>

          <div className={styles.brandBlock}>
            <YuupzBrand />
            <p className={styles.mobileCaption}>Ruang belajar sekolah</p>
            <div className={styles.welcomeCopy}>
              <p className={styles.welcomeEyebrow}>Ruang belajar sekolah</p>
              <h2 className={styles.welcomeHeading}>Belajar lebih terarah</h2>
              <p className={styles.welcomeDescription}>
                Materi, tugas, dan kuis latihan dalam satu ruang.
              </p>
            </div>
          </div>
        </aside>

        <section aria-labelledby="login-title" className={styles.formCard}>
          <p className={styles.eyebrow}>Akses sekolah</p>
          <div>
            <h1 className={styles.heading} id="login-title">
              Masuk ke Yuupz LMS
            </h1>
            <p className={styles.description}>
              Gunakan ID sekolah yang diberikan administrator.
            </p>
          </div>

          <SignInForm />
        </section>
      </div>
    </main>
  );
}
