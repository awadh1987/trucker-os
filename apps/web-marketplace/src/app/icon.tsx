import { ImageResponse } from 'next/og';
export const size = { width: 32, height: 32 };
export const contentType = 'image/png';
export default function Icon() {
  return new ImageResponse(
    (<div style={{ width: '100%', height: '100%', background: '#090D16', borderRadius: 8, border: '2px solid #F59E0B', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FBBF24', fontSize: 20, fontWeight: 900 }}>T</div>),
    { ...size }
  );
}