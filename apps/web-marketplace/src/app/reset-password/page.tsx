import type { Metadata } from 'next';
import { ResetPasswordFlow } from '@/components/ResetPasswordFlow';

export const metadata: Metadata = {
  title: 'Reset Password — Verify OTP & Set New Password | Trucker OS',
  description: 'Verify your 6-digit WhatsApp OTP and set a new strong password with automatic session revocation.',
  alternates: { canonical: 'https://trucker-ye.online/reset-password' },
};

export default function ResetPasswordPage() {
  return <ResetPasswordFlow />;
}
