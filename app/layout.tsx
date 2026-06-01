import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'NIMbus API',
  description: 'NVIDIA NIM API backend',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
