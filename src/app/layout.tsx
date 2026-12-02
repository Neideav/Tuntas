import type { Metadata } from 'next';
import './globals.css';
import { ThemeProvider } from '@/components/theme/ThemeProvider';
import { I18nProvider } from '@/components/i18n/I18nProvider';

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
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var stored = localStorage.getItem('tuntas_theme');
                  // Only 'light' and 'dark' are supported; default is strictly 'light' (white)
                  var theme = stored === 'dark' ? 'dark' : 'light';
                  if (stored !== 'light' && stored !== 'dark') {
                    try { localStorage.setItem('tuntas_theme', 'light'); } catch(e) {}
                  }
                  var root = document.documentElement;
                  root.classList.remove('light', 'dark');
                  root.classList.add(theme);
                  root.setAttribute('data-theme', theme);
                  root.setAttribute('data-theme-preference', stored === 'dark' ? 'dark' : 'light');
                  root.style.colorScheme = theme === 'dark' ? 'dark' : 'light';

                  function normLang(raw) {
                    if (!raw || typeof raw !== 'string') return null;
                    var c = raw.trim().replace(/_/g, '-').toLowerCase();
                    if (!c) return null;
                    if (c === 'zh-cn' || c === 'zh-sg' || c.indexOf('zh-hans') === 0 || c === 'zh' || c.indexOf('zh-') === 0) return 'zh-CN';
                    var b = c.split('-')[0];
                    if (b === 'in') return 'id';
                    if (['en','id','ja','ko','es','fr','de','ar','pt'].indexOf(b) !== -1) return b;
                    return null;
                  }

                  var langMode = localStorage.getItem('tuntas_language_mode');
                  var manualLang = normLang(localStorage.getItem('tuntas_language_manual'));
                  var resolvedLang = null;
                  if (langMode === 'manual' && manualLang) {
                    resolvedLang = manualLang;
                  } else {
                    var list = Array.isArray(navigator.languages) ? navigator.languages.slice() : [];
                    if (navigator.language) list.push(navigator.language);
                    for (var i = 0; i < list.length; i++) {
                      var m = normLang(list[i]);
                      if (m) { resolvedLang = m; break; }
                    }
                  }
                  if (!resolvedLang) resolvedLang = 'en';
                  var dir = resolvedLang === 'ar' ? 'rtl' : 'ltr';
                  root.lang = resolvedLang;
                  root.dir = dir;
                  root.setAttribute('data-language', resolvedLang);
                  root.setAttribute('data-dir', dir);
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="antialiased selection:bg-neutral-800 selection:text-white dark:selection:bg-neutral-200 dark:selection:text-black">
        <ThemeProvider>
          <I18nProvider>
            {children}
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

