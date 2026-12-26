import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { Providers } from "./providers";
import { AppHeader } from "@/components/shell/AppHeader";
import { UploadPostDialog } from "@/components/upload/UploadPostDialog";

export const metadata: Metadata = {
  title: { default: "Snapmap", template: "%s · Snapmap" },
  description: "Find photo spots on a map and share your own.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="font-sans antialiased">
        <Providers>
          <AppHeader />
          <main id="main">{children}</main>
          {/* Mounted once. Opens whenever useUiStore().upload is non-null. */}
          <UploadPostDialog />
        </Providers>
      </body>
    </html>
  );
}
