import type { Metadata } from 'next';
import './globals.css';
import Nav from '@/components/Nav';
import { AuthProvider } from '@/lib/auth-context';

export const metadata: Metadata = {
  title: 'TournamentHub',
  description: 'Учёт спортивного турнира',
};

const themeScript = `try{var t=localStorage.getItem('theme');if(t==='dark'||t==='light'){document.documentElement.dataset.theme=t}}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a className="skip-link" href="#content">
          Перейти к содержимому
        </a>
        <AuthProvider>
          <Nav />
          <main className="container" id="content">
            {children}
          </main>
        </AuthProvider>
      </body>
    </html>
  );
}
