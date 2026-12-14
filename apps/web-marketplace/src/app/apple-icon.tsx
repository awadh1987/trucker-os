import { ImageResponse } from 'next/og';
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';
export default function AppleIcon() {
  return new ImageResponse(
    (<div style={{ width: '100%', height: '100%', background: 'linear-gradient(135deg, #090D16 0%, #1E293B 100%)', borderRadius: 40, border: '6px solid #F59E0B', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}><div style={{ color: '#FBBF24', fontSize: 96, fontWeight: 900, lineHeight: 1 }}>T</div><div style={{ color: '#38BDF8', fontSize: 18, fontWeight: 800, letterSpacing: 3, marginTop: 6 }}>TRUCKER</div></div>),
    { ...size }
  );
}