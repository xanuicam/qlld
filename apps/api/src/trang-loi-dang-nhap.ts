// Trình duyệt tới callback bằng điều hướng: lỗi phải đọc được bằng tiếng Việt và có đường thử lại, không phải JSON thô.
// Trang không dùng style/script vì CSP của API là `default-src 'none'`; chỉ chèn mã lỗi thuộc tập cố định.

type LyDo = 'thieu_cookie' | 'state_sai' | 'thieu_ma' | 'token_loi' | 'claim_sai';

const HET_HAN = 'Lượt đăng nhập đã hết hạn hoặc được mở lại. Hãy đăng nhập lại.';
const GIAI_THICH: Record<LyDo, string> = {
  thieu_cookie: HET_HAN,
  state_sai: HET_HAN,
  thieu_ma: HET_HAN,
  token_loi:
    'Chưa nhận được xác nhận từ máy chủ đăng nhập. Thử lại sau ít phút; nếu vẫn lỗi, báo người quản trị.',
  claim_sai:
    'Tài khoản chưa được cấp quyền phù hợp cho phần mềm này. Liên hệ người quản trị để được cấp quyền.',
};

export const trangLoiDangNhap = (lyDo: LyDo): string => `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Chưa đăng nhập được</title>
</head>
<body>
<h1>Chưa đăng nhập được</h1>
<p>${GIAI_THICH[lyDo]}</p>
<p><a href="/api/dang-nhap">Đăng nhập lại</a></p>
<p><small>Mã lỗi: ${lyDo}</small></p>
</body>
</html>
`;
