import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'SupportAI · Customer support workspace', description: 'A calmer way to support every customer.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body suppressHydrationWarning>{children}</body></html>; }
