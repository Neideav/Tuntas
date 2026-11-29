import React from 'react';

export default function AuthRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="w-full h-full min-h-screen lg:h-screen overflow-x-hidden lg:overflow-hidden bg-background text-foreground">
      {children}
    </main>
  );
}
