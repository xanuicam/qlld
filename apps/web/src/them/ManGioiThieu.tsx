import { cauNoiAndroid } from '../giao-dien/android';

declare const __PHIEN_BAN_GIAO_DIEN__: string | undefined;

const phienBanGiaoDien =
  typeof __PHIEN_BAN_GIAO_DIEN__ === 'string' ? __PHIEN_BAN_GIAO_DIEN__ : 'dev';

function phienBanApp(): string | null {
  const a = cauNoiAndroid();
  if (!a) return null;
  try {
    return a.phienBan?.() ?? 'bản cũ (cần cập nhật)';
  } catch {
    return null;
  }
}

export function ManGioiThieu() {
  const app = phienBanApp();
  return (
    <section aria-labelledby="tieu-de-gt" className="man-chu">
      <h2 id="tieu-de-gt">Giới thiệu</h2>
      <div className="the gioi-thieu-app">
        <img src="/logo.png" alt="" width="64" height="64" />
        <div>
          <strong>Hệ thống quản lý lao động xã Núi Cấm</strong>
          <dl>
            {app && (
              <>
                <dt>Ứng dụng Android</dt>
                <dd>{app}</dd>
              </>
            )}
            <dt>Giao diện</dt>
            <dd>{phienBanGiaoDien}</dd>
            <dt>Đơn vị vận hành</dt>
            <dd>Ủy ban nhân dân xã Núi Cấm</dd>
          </dl>
        </div>
      </div>
    </section>
  );
}
