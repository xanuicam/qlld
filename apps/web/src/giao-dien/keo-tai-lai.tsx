import { useEffect, useRef, useState } from 'react';

const NGUONG = 64;

// Kéo xuống ở đầu danh sách để tải lại (chỉ dùng ở chế độ điện thoại). Trả về phần tử báo đang kéo/đang tải.
export function useKeoTaiLai(bat: boolean, taiLai: () => Promise<unknown>) {
  const [keo, setKeo] = useState(0);
  const [dang, setDang] = useState(false);
  const goc = useRef<number | null>(null);
  const keoRef = useRef(0);
  const taiRef = useRef(taiLai);
  taiRef.current = taiLai;

  useEffect(() => {
    if (!bat) return;
    const dat = (v: number) => {
      keoRef.current = v;
      setKeo(v);
    };
    const bd = (e: TouchEvent) => {
      goc.current = window.scrollY <= 0 && e.touches.length === 1 ? e.touches[0]!.clientY : null;
    };
    const di = (e: TouchEvent) => {
      if (goc.current === null) return;
      const dy = e.touches[0]!.clientY - goc.current;
      if (window.scrollY > 0 || dy <= 0) return dat(0);
      dat(Math.min(dy / 2, NGUONG * 1.4));
    };
    const ket = () => {
      const du = keoRef.current >= NGUONG;
      goc.current = null;
      dat(0);
      if (!du) return;
      setDang(true);
      void taiRef.current().finally(() => setDang(false));
    };
    window.addEventListener('touchstart', bd, { passive: true });
    window.addEventListener('touchmove', di, { passive: true });
    window.addEventListener('touchend', ket);
    window.addEventListener('touchcancel', ket);
    return () => {
      window.removeEventListener('touchstart', bd);
      window.removeEventListener('touchmove', di);
      window.removeEventListener('touchend', ket);
      window.removeEventListener('touchcancel', ket);
    };
  }, [bat]);

  if (!bat || (keo === 0 && !dang)) return null;
  return (
    <div className="keo-tai" style={{ height: dang ? NGUONG / 1.5 : keo }} role="status">
      {dang ? 'Đang tải lại…' : keo >= NGUONG ? 'Thả tay để tải lại' : 'Kéo xuống để tải lại'}
    </div>
  );
}
