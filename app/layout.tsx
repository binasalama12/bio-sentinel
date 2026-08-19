import "./globals.css";
export const metadata = { title: "PredicTrader AI — DreamDEX Event Contracts", description: "AI Oracle Sentinel + Social Copy-Trading for Somnia" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0a0a14] text-slate-100 antialiased">{children}</body>
    </html>
  );
}
