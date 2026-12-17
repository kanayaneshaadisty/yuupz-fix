"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardCheck,
  GraduationCap,
  Layers3,
  Menu,
  MessageSquareText,
  Send,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";

import { YuupzBrand } from "@/components/brand/yuupz-brand";
import styles from "./public-home.module.css";

const learningTools = [
  {
    icon: BookOpen,
    title: "Materi kelas",
    description: "Baca materi dan buka lampiran dari guru.",
  },
  {
    icon: ClipboardCheck,
    title: "Tugas",
    description: "Lihat tenggat, kirim jawaban, dan baca umpan balik.",
  },
  {
    icon: Layers3,
    title: "Kuis latihan",
    description: "Kerjakan kuis latihan untuk menguatkan pemahaman.",
  },
  {
    icon: CalendarDays,
    title: "Kalender belajar",
    description: "Periksa agenda kelas dan jadwal penting.",
  },
];

const roleProfiles: {
  icon: LucideIcon;
  label: string;
  title: string;
  description: string;
  actions: string[];
}[] = [
  {
    icon: UsersRound,
    label: "Admin",
    title: "Menata ruang belajar sekolah",
    description: "Kelola akun dan struktur akademik, lalu baca rekap nilai lintas kelas.",
    actions: [
      "Kelola akun guru dan siswa",
      "Atur kelas, mata pelajaran, course, dan anggotanya",
      "Impor atau ekspor isi course lewat workbook",
    ],
  },
  {
    icon: GraduationCap,
    label: "Guru",
    title: "Menyiapkan kegiatan kelas",
    description:
      "Bagikan materi, tugas, kuis latihan, dan pengumuman kepada course yang diampu.",
    actions: [
      "Susun dan publikasikan materi serta tugas",
      "Tinjau kiriman, beri nilai, dan tulis umpan balik",
      "Siapkan kuis latihan untuk course",
    ],
  },
  {
    icon: BookOpen,
    label: "Siswa",
    title: "Melanjutkan belajar dari course",
    description:
      "Buka materi, kirim tugas, kerjakan kuis latihan, dan lihat hasil serta catatan guru.",
    actions: [
      "Baca materi dan lampiran kelas",
      "Kumpulkan tugas dan lihat umpan balik",
      "Kerjakan kuis latihan",
    ],
  },
];

const learningPreview = learningTools.slice(0, 3);

const closingTools = [
  { icon: BookOpen, label: "Materi" },
  { icon: ClipboardCheck, label: "Tugas" },
  { icon: Layers3, label: "Kuis" },
];

const learningSteps = [
  {
    icon: UsersRound,
    actor: "Admin",
    title: "Siapkan kelas dan akun",
    description:
      "Admin menyiapkan kelas dan mata pelajaran, lalu menempatkan Guru serta Siswa.",
    detail: "Admin menyiapkan kelas",
    note: "Kelas dan penempatan akun menjadi dasar kegiatan belajar.",
  },
  {
    icon: BookOpen,
    actor: "Guru",
    title: "Bagikan materi atau tugas",
    description: "Guru membagikan materi atau tugas di course yang diampu.",
    detail: "Guru membagikan kegiatan",
    note: "Materi dan tugas mengikuti akses Siswa di course tersebut.",
  },
  {
    icon: Send,
    actor: "Siswa",
    title: "Kerjakan dan kirim tugas",
    description:
      "Siswa membuka tugas di course yang diikuti lalu mengirim jawaban untuk diperiksa.",
    detail: "Siswa mengirim tugas",
    note: "Kiriman tersedia bagi Guru pengampu untuk ditinjau.",
  },
  {
    icon: MessageSquareText,
    actor: "Guru",
    title: "Nilai dan beri umpan balik",
    description: "Guru meninjau kiriman, memberi nilai, dan menyampaikan umpan balik.",
    detail: "Guru menilai kiriman",
    note: "Siswa melihat nilai dan umpan balik setelah hasil disimpan.",
  },
  {
    icon: ClipboardCheck,
    actor: "Kurikulum",
    title: "Tinjau rekap nilai",
    description:
      "Kurikulum menyusun rekap baca-saja berdasarkan mata pelajaran, kelas, dan siswa.",
    detail: "Kurikulum meninjau rekap",
    note: "Rekap tidak mengubah nilai sumber.",
  },
  {
    icon: GraduationCap,
    actor: "Kepala Sekolah",
    title: "Baca ringkasan nilai",
    description: "Kepala Sekolah melihat nilai tugas secara agregat tanpa identitas siswa.",
    detail: "Kepala Sekolah membaca ringkasan",
    note: "Ringkasan menampilkan agregat nilai tugas tanpa nama siswa.",
  },
];

const accessSteps = [
  {
    title: "Akun disiapkan sekolah",
    description: "Administrator sekolah memberikan data masuk untuk akunmu.",
  },
  { title: "Masuk ke Yuupz", description: "Gunakan NIS, NIP, atau username yang kamu terima." },
  {
    title: "Buka kegiatan belajar",
    description: "Aktivitas yang tersedia mengikuti akses akun sekolahmu.",
  },
];

export function PublicHome() {
  const pageRef = useRef<HTMLDivElement>(null);
  const navToggleRef = useRef<HTMLButtonElement>(null);
  const stepRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const roleTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [activeRole, setActiveRole] = useState(0);

  useEffect(() => {
    const root = pageRef.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const revealItems = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (!revealItems.length || !("IntersectionObserver" in window)) return;

    revealItems[0].dataset.visible = "true";
    root.dataset.motion = "ready";
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.visible = "true";
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px" },
    );
    revealItems.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, []);

  function handleSectionLink(event: ReactMouseEvent<HTMLAnchorElement>) {
    setMenuOpen(false);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;

    const href = event.currentTarget.getAttribute("href");
    if (!href?.startsWith("#") || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const target = document.getElementById(href.slice(1));
    if (!target) return;
    event.preventDefault();
    window.history.pushState(null, "", href);
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function handleRoleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex = index;
    if (event.key === "ArrowRight" || event.key === "ArrowDown")
      nextIndex = (index + 1) % roleProfiles.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp")
      nextIndex = (index - 1 + roleProfiles.length) % roleProfiles.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = roleProfiles.length - 1;
    else return;

    event.preventDefault();
    setActiveRole(nextIndex);
    roleTabRefs.current[nextIndex]?.focus();
  }

  function handleStepKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex = index;
    if (event.key === "ArrowRight" || event.key === "ArrowDown")
      nextIndex = (index + 1) % learningSteps.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp")
      nextIndex = (index - 1 + learningSteps.length) % learningSteps.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = learningSteps.length - 1;
    else return;

    event.preventDefault();
    setActiveStep(nextIndex);
    stepRefs.current[nextIndex]?.focus();
  }

  const currentStep = learningSteps[activeStep];
  const CurrentStepIcon = currentStep.icon;
  const currentRole = roleProfiles[activeRole];
  const CurrentRoleIcon = currentRole.icon;

  return (
    <div className={styles.page} ref={pageRef}>
      <a className={styles.skipLink} href="#main-content">
        Lewati ke konten
      </a>

      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href="/" aria-label="Yuupz LMS, beranda" className={styles.brandLink}>
            <YuupzBrand />
          </Link>
          <nav
            aria-label="Navigasi utama"
            className={styles.navigation + " " + (menuOpen ? styles.navigationOpen : "")}
            id="main-navigation"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setMenuOpen(false);
                navToggleRef.current?.focus();
              }
            }}
          >
            <a href="#fitur" onClick={handleSectionLink}>
              Tentang Yuupz
            </a>
            <a href="#alur" onClick={handleSectionLink}>
              Alur belajar
            </a>
            <a href="#akses" onClick={handleSectionLink}>
              Akun sekolah
            </a>
          </nav>
          <div className={styles.headerActions}>
            <Link className={styles.headerLogin} href="/login">
              Masuk <ArrowUpRight aria-hidden="true" size={16} />
            </Link>
            <button
              aria-controls="main-navigation"
              aria-expanded={menuOpen}
              aria-label={menuOpen ? "Tutup navigasi" : "Buka navigasi"}
              className={styles.menuToggle}
              onClick={() => setMenuOpen((open) => !open)}
              ref={navToggleRef}
              type="button"
            >
              {menuOpen ? (
                <X aria-hidden="true" size={19} />
              ) : (
                <Menu aria-hidden="true" size={19} />
              )}
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" className={styles.main}>
        <section aria-labelledby="hero-title" className={styles.hero} id="home">
          <div className={styles.container + " " + styles.heroGrid}>
            <div className={styles.heroCopy} data-reveal>
              <p className={styles.eyebrow}>
                <span aria-hidden="true" className={styles.eyebrowMark} />
                Yuupz LMS <span className={styles.eyebrowDivider}>/</span> Ruang belajar sekolah
              </p>
              <h1 className={styles.heroTitle} id="hero-title">
                Belajar <span>lebih terarah</span>
              </h1>
              <p className={styles.heroIntro}>
                Materi, tugas, kuis latihan, dan agenda kelas tersusun dalam satu ruang yang
                mengikuti akses akun sekolahmu.
              </p>
              <div className={styles.heroActions}>
                <Link className={styles.primaryButton} href="/login">
                  Masuk ke ruang belajar <ArrowRight aria-hidden="true" size={18} />
                </Link>
                <a className={styles.textButton} href="#alur" onClick={handleSectionLink}>
                  Lihat alur tugas <ArrowRight aria-hidden="true" size={16} />
                </a>
              </div>
              <p className={styles.accountNote}>
                Masuk dengan NIS, NIP, atau username yang diberikan administrator sekolah.
              </p>
            </div>

            <div
              aria-label="Ringkasan aktivitas Yuupz"
              className={styles.heroBoard}
              data-reveal
              role="group"
            >
              <div className={styles.boardTopline}>
                <span>
                  YUUPZ <span aria-hidden="true">/</span> RUANG BELAJAR
                </span>
                <span>01—03</span>
              </div>
              <div className={styles.boardTitleRow}>
                <div>
                  <p className={styles.boardKicker}>Ruang belajar sekolah</p>
                  <h2>Kegiatan kelas saling terhubung</h2>
                </div>
                <span aria-hidden="true" className={styles.boardSeal}>
                  <Layers3 size={20} />
                </span>
              </div>
              <ol className={styles.boardList}>
                {learningPreview.map(({ icon: Icon, title }, index) => (
                  <li className={styles.boardItem} key={title}>
                    <span className={styles.boardNumber}>0{index + 1}</span>
                    <span aria-hidden="true" className={styles.boardIcon}>
                      <Icon size={17} />
                    </span>
                    <span className={styles.boardItemTitle}>{title}</span>
                    <Check aria-hidden="true" className={styles.boardCheck} size={16} />
                  </li>
                ))}
              </ol>
              <div className={styles.boardFoot}>
                <span aria-hidden="true" className={styles.boardFootDot} />
                <span>Semua aktivitas mengikuti akun sekolahmu.</span>
              </div>
              <span aria-hidden="true" className={styles.boardCornerMark}>
                Y.
              </span>
            </div>
          </div>
          <a className={styles.heroIndex} href="#fitur" onClick={handleSectionLink}>
            <span>01 / LIHAT ISI RUANG BELAJAR</span>
            <span aria-hidden="true" className={styles.indexLine} />
            <ArrowRight aria-hidden="true" size={17} />
          </a>
        </section>

        <section aria-labelledby="features-title" className={styles.featuresSection} id="fitur">
          <div className={styles.container + " " + styles.featuresGrid}>
            <div className={styles.sectionIntro} data-reveal>
              <p className={styles.sectionKicker}>
                <span>01</span> / DI DALAM YUUPZ
              </p>
              <h2 className={styles.sectionTitle} id="features-title">
                Tiga peran, satu alur kelas
              </h2>
              <p className={styles.sectionDescription}>
                Pilih peran untuk melihat kegiatan yang tersedia di ruang belajar sekolah.
              </p>
            </div>
            <div className={styles.roleExplorer} data-reveal id="role-explorer">
              <div
                aria-label="Jelajahi peran di Yuupz"
                className={styles.roleTabs}
                role="tablist"
              >
                {roleProfiles.map(({ label }, index) => (
                  <button
                    aria-controls="role-panel"
                    aria-selected={activeRole === index}
                    className={styles.roleTab}
                    id={"role-tab-" + index}
                    key={label}
                    onClick={() => setActiveRole(index)}
                    onKeyDown={(event) => handleRoleKeyDown(event, index)}
                    ref={(node) => {
                      roleTabRefs.current[index] = node;
                    }}
                    role="tab"
                    tabIndex={activeRole === index ? 0 : -1}
                    type="button"
                  >
                    <span className={styles.roleTabNumber}>0{index + 1}</span>
                    <span>{label}</span>
                    <ArrowRight aria-hidden="true" size={15} />
                  </button>
                ))}
              </div>
              <div
                aria-labelledby={"role-tab-" + activeRole}
                className={styles.rolePanel}
                id="role-panel"
                role="tabpanel"
                tabIndex={0}
              >
                <div className={styles.rolePanelHead}>
                  <span aria-hidden="true" className={styles.roleIcon}>
                    <CurrentRoleIcon size={21} />
                  </span>
                  <div className={styles.rolePanelHeading}>
                    <p className={styles.rolePanelMeta}>
                      RUANG {currentRole.label.toUpperCase()}
                    </p>
                    <h3 className={styles.rolePanelTitle}>{currentRole.title}</h3>
                  </div>
                  <span aria-hidden="true" className={styles.rolePanelIndex}>
                    0{activeRole + 1}
                  </span>
                </div>
                <p className={styles.rolePanelCopy}>{currentRole.description}</p>
                <ul className={styles.roleActionList}>
                  {currentRole.actions.map((action) => (
                    <li className={styles.roleActionItem} key={action}>
                      <Check aria-hidden="true" size={16} />
                      <span>{action}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className={styles.roleToolRail}>
                <span className={styles.roleToolLabel}>Kegiatan belajar</span>
                <div className={styles.roleToolList}>
                  {learningTools.map(({ icon: Icon, title }) => (
                    <span className={styles.roleToolItem} key={title}>
                      <Icon aria-hidden="true" size={15} />
                      {title}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="path-title" className={styles.pathSection} id="alur">
          <div className={styles.container}>
            <div className={styles.pathHeading} data-reveal>
              <p className={styles.sectionKicker}>
                <span>02</span> / ALUR BELAJAR
              </p>
              <h2 className={styles.sectionTitle} id="path-title">
                Lima Peran, Satu Alur
              </h2>
              <p className={styles.sectionDescription}>
                Ikuti alur Admin, Guru, Siswa, Kurikulum, dan Kepala Sekolah. Ini ilustrasi
                alur, bukan data akun.
              </p>
            </div>
            <div className={styles.pathExperience}>
              <div
                aria-label="Tahapan alur belajar"
                aria-orientation="vertical"
                className={styles.stepList}
                role="tablist"
              >
                {learningSteps.map(({ title, actor }, index) => (
                  <button
                    aria-controls="learning-step-panel"
                    aria-selected={activeStep === index}
                    className={styles.stepTab}
                    id={"learning-step-tab-" + index}
                    key={title}
                    onClick={() => setActiveStep(index)}
                    onKeyDown={(event) => handleStepKeyDown(event, index)}
                    ref={(node) => {
                      stepRefs.current[index] = node;
                    }}
                    role="tab"
                    tabIndex={activeStep === index ? 0 : -1}
                    type="button"
                  >
                    <span className={styles.stepTabNumber}>
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className={styles.stepTabText}>
                      <strong>{title}</strong>
                      <span>{actor}</span>
                    </span>
                    <ArrowRight aria-hidden="true" className={styles.stepTabArrow} size={17} />
                  </button>
                ))}
              </div>
              <div
                aria-labelledby={"learning-step-tab-" + activeStep}
                className={styles.stepPanel}
                id="learning-step-panel"
                role="tabpanel"
                tabIndex={0}
              >
                <div className={styles.stepPanelTopline}>
                  <span>
                    LANGKAH {String(activeStep + 1).padStart(2, "0")} /{" "}
                    {String(learningSteps.length).padStart(2, "0")}
                  </span>
                  <span>{currentStep.actor.toUpperCase()}</span>
                </div>
                <div className={styles.stepPanelBody}>
                  <div aria-hidden="true" className={styles.stepIllustration}>
                    <span className={styles.illustrationRing} />
                    <span className={styles.illustrationIcon}>
                      <CurrentStepIcon size={26} />
                    </span>
                    <span className={styles.illustrationIndex}>
                      {String(activeStep + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <p className={styles.stepPanelEyebrow}>ALUR SEKOLAH</p>
                  <h3 className={styles.stepPanelTitle}>{currentStep.detail}</h3>
                  <p className={styles.stepPanelDescription}>{currentStep.description}</p>
                  <div aria-hidden="true" className={styles.stepProgress}>
                    <span
                      style={{ width: ((activeStep + 1) / learningSteps.length) * 100 + "%" }}
                    />
                  </div>
                  <p className={styles.stepPanelFoot}>{currentStep.note}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="access-title" className={styles.accessSection} id="akses">
          <div className={styles.container + " " + styles.accessGrid}>
            <div className={styles.accessIntro} data-reveal>
              <p className={styles.sectionKicker}>
                <span>03</span> / AKUN SEKOLAH
              </p>
              <h2 className={styles.accessTitle} id="access-title">
                Akses Ruang Belajarmu
              </h2>
              <p className={styles.accessDescription}>
                Siswa dan guru menggunakan akun yang disediakan sekolah. Aktivitas yang tersedia
                mengikuti akses masing-masing akun.
              </p>
              <details className={styles.accessHelp}>
                <summary>
                  Belum punya data masuk?
                  <span aria-hidden="true" className={styles.helpChevron}>
                    <ChevronDown size={18} />
                  </span>
                </summary>
                <p>Hubungi administrator sekolah untuk mendapatkan akses Yuupz.</p>
              </details>
            </div>
            <ol className={styles.accessSteps}>
              {accessSteps.map(({ title, description }, index) => (
                <li className={styles.accessStep} data-reveal key={title}>
                  <span className={styles.accessStepNumber}>0{index + 1}</span>
                  <div>
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </div>
                  {index < accessSteps.length - 1 ? (
                    <span aria-hidden="true" className={styles.accessConnector} />
                  ) : null}
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="closing-title" className={styles.closingSection} id="masuk">
          <div className={styles.container + " " + styles.closingInner} data-reveal>
            <div className={styles.closingContent}>
              <p className={styles.sectionKicker}>
                <span>04</span> / MULAI DARI SINI
              </p>
              <h2 className={styles.closingTitle} id="closing-title">
                Saatnya Mulai Belajar
              </h2>
              <p>Masuk menggunakan akun sekolah yang diberikan administrator.</p>
              <Link className={styles.primaryButton} href="/login">
                Masuk ke Yuupz <ArrowRight aria-hidden="true" size={18} />
              </Link>
            </div>
            <figure className={styles.closingLearningMap}>
              <figcaption className={styles.closingLearningCaption}>
                <span aria-hidden="true" className={styles.closingLearningMark}>
                  <Layers3 size={18} />
                </span>
                Aktivitas belajar
              </figcaption>
              <div className={styles.closingLearningItems}>
                {closingTools.map(({ icon: Icon, label }) => (
                  <div className={styles.closingLearningItem} key={label}>
                    <span aria-hidden="true" className={styles.closingLearningItemIcon}>
                      <Icon size={18} />
                    </span>
                    <span className={styles.closingLearningItemLabel}>{label}</span>
                  </div>
                ))}
              </div>
            </figure>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.container}>
          <Link href="/" aria-label="Yuupz LMS, beranda" className={styles.footerBrand}>
            <YuupzBrand />
          </Link>
          <p>Belum punya akses? Hubungi administrator sekolah.</p>
          <Link className={styles.footerLogin} href="/login">
            Masuk <ArrowRight aria-hidden="true" size={15} />
          </Link>
        </div>
      </footer>
    </div>
  );
}
