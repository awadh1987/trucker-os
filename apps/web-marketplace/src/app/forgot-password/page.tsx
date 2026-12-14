import type { Metadata } from 'next';
import { ForgotPasswordFlow } from '@/components/ForgotPasswordFlow';

export const metadata: Metadata = {
  title: 'Forgot Password — Self-Service Recovery | Trucker OS',
  description: 'Request a 6-digit WhatsApp verification code to securely reset your Trucker OS account password.',
  alternates: { canonical: 'https://trucker-ye.online/forgot-password' },
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordFlow />;
}
