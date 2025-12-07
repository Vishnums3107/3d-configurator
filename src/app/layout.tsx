import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "3D Configurator | Customize Your 3D Models",
  description: "A powerful 3D model configurator with AI-powered generation, material customization, and export capabilities.",
  keywords: ["3D", "configurator", "Three.js", "WebGL", "customization", "3D models"],
  authors: [{ name: "3D Configurator" }],
  openGraph: {
    title: "3D Configurator",
    description: "Customize your 3D models with our powerful configurator",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`} suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
