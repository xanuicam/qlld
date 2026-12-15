// Cầu nối do vỏ Android (MainActivity, addJavascriptInterface) gắn vào trang. Trình duyệt thường không có.
export interface CauNoiAndroid {
  xoaTepTai(): void;
  inTrang(): void;
  // Có từ versionCode 2; APK cũ không có.
  phienBan?(): string;
  thoat?(): void;
}

export const cauNoiAndroid = (): CauNoiAndroid | undefined =>
  (globalThis as { QlldAndroid?: CauNoiAndroid }).QlldAndroid;
