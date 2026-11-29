import type { Metadata } from 'next';
import './globals.css';
import { ThemeProvider } from '@/components/theme/ThemeProvider';

export const metadata: Metadata = {
  title: 'Tuntas — Integrated Productivity & Learning Platform',
  description: 'Enterprise task management, project execution, calendar, and dedicated examination platform.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var stored = localStorage.getItem('tuntas_theme');
                  // Default is strictly 'light' (putih)
                  var theme = 'light';
                  if (stored === 'dark' || stored === 'system') {
                    theme = stored;
                  }
                  var resolved = theme;
                  if (theme === 'system') {
                    resolved = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
                  }
                  var root = document.documentElement;
                  root.classList.remove('light', 'dark', 'cyber');
                  root.classList.add(resolved);
                  root.setAttribute('data-theme', resolved);
                  root.setAttribute('data-theme-preference', theme);
                  root.style.colorScheme = resolved === 'dark' ? 'dark' : 'light';
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="antialiased selection:bg-cyan-500 selection:text-black">
        <ThemeProvider>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}

