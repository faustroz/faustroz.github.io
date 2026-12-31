import SharedAcademicPage from "@/components/hub/SharedAcademicPage";

const title = "Latihan Soal";
const description = "Materi belajar yang dibagikan.";

// Link previews (WhatsApp etc.) must not show the site owner, so every inherited portfolio field is overridden.
export const metadata = {
  title,
  description,
  keywords: null,
  authors: null,
  appleWebApp: { title },
  openGraph: { title, description, type: "website" },
  twitter: { card: "summary", title, description },
  icons: { icon: "/icons/share-icon.svg", apple: "/icons/share-icon.svg" },
  robots: "noindex, nofollow",
};

export default function SharePage() {
  return <SharedAcademicPage />;
}
