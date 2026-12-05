import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import RegisterSW from "./register-sw";
import "./globals.css";

const font = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "Study Log",
  applicationName: "Study Log",
  appleWebApp: { capable: true, title: "Study Log", statusBarStyle: "default" },
  icons: { apple: "/icon-192" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f5f3" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1412" },
  ],
};

const themeScript = `try{var t=localStorage.getItem("theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={font.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="bg-chalk text-ink antialiased">
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}