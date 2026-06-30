import './globals.css';

export const metadata = {
  title: 'BanglaGuard AI Detector',
  description: 'Bangla AI-generated text likelihood detector powered by Gemini.',
  manifest: '/manifest.json'
};

export default function RootLayout({ children }) {
  return (
    <html lang="bn">
      <body>{children}</body>
    </html>
  );
}
