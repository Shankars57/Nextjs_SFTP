import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SFTP Web Client",
  description: "Secure browser-based file management for an SFTP server.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
