import { beforeAll, describe, expect, it } from 'vitest';
import type { Db } from '@qlld/db';
import { kiemTraLoi, LUAT_LOI, type DoiTuongDuLieu } from '@qlld/shared';
import { dungMoiTruong, hoMau, type Tieude } from './thu-nghiem';

let db: Db;
let goi: Awaited<ReturnType<typeof dungMoiTruong>>['goi'];
let hQL: Tieude, hNhap: Tieude, hXem: Tieude, hKhac: Tieude, hNhapT2: Tieude;
let hoT1 = '';

const json = async <T>(r: Response) => (await r.json()) as T;

beforeAll(async () => {
  const mt = await dungMoiTruong();
  db = mt.db;
  goi = mt.goi;
  hQL = await mt.dangNhapGia({ id: 'ql', vaiTro: 'quan_ly', diaBan: 'AG/TB/NC' });
  hNhap = await mt.dangNhapGia({ id: 'nhap1', vaiTro: 'nhap', diaBan: 'AG/TB/NC/T1' });
  hNhapT2 = await mt.dangNhapGia({ id: 'nhap2', vaiTro: 'nhap', diaBan: 'AG/TB/NC/T2' });
  hXem = await mt.dangNhapGia({ id: 'xem', vaiTro: 'xem', diaBan: 'AG/TB/NC/T1' });
  hKhac = await mt.dangNhapGia({ id: 'khac', vaiTro: 'quan_ly', diaBan: 'AG/TB/KH' });
  hoT1 = (await json<{ id: string }>(await goi(hQL, 'POST', '/api/ho', hoMau()))).id;
});

describe('CRUD đối tượng', () => {
  let id = '';
  it('tạo trong phạm vi hộ cha, ghi nhật ký; trạng thái xung đột bị chặn', async () => {
    const r = await goi(hNhap, 'POST', '/api/doi-tuong', {
      ho_id: hoT1,
      ho_ten: 'Nguyễn Văn A',
      gioi_tinh: 'nam',
      hoc_van: '417',
      co_viec_lam: true,
      nganh: 'NN',
    });
    expect(r.status).toBe(201);
    id = (await json<{ id: string }>(r)).id;
    const nk = await db.query<{ hanh_dong: string }>(
      "select hanh_dong from qlld.nhat_ky where bang='doi_tuong' and ban_ghi=$1",
      [id],
    );
    expect(nk.map((x) => x.hanh_dong)).toEqual(['them']);
    const xungDot = await goi(hNhap, 'POST', '/api/doi-tuong', {
      ho_id: hoT1,
      ho_ten: 'B',
      co_viec_lam: true,
      that_nghiep: true,
    });
    expect(xungDot.status).toBe(400);
  });

  it('phân quyền theo địa bàn của hộ cha, 404 khi ngoài phạm vi', async () => {
    expect((await goi(hKhac, 'GET', `/api/doi-tuong/${id}`)).status).toBe(404);
    expect((await goi(hNhapT2, 'PUT', `/api/doi-tuong/${id}`, { ho_ten: 'x' })).status).toBe(404);
    expect(
      (await goi(hNhapT2, 'POST', '/api/doi-tuong', { ho_id: hoT1, ho_ten: 'Z' })).status,
    ).toBe(404);
    expect((await goi(hXem, 'GET', `/api/doi-tuong/${id}`)).status).toBe(200);
    expect((await goi(hXem, 'POST', '/api/doi-tuong', { ho_id: hoT1, ho_ten: 'Z' })).status).toBe(
      404,
    );
    expect((await goi(hNhap, 'DELETE', `/api/doi-tuong/${id}`)).status).toBe(404);
  });

  it('sửa một phần: giữ trường khác, kiểm ràng buộc trên bản ghép, nhật ký trước/sau', async () => {
    const r = await goi(hNhap, 'PUT', `/api/doi-tuong/${id}`, { ho_ten: 'Nguyễn Văn B' });
    const sau = await json<{ ho_ten: string; hoc_van: string; nganh: string }>(r);
    expect([sau.ho_ten, sau.hoc_van, sau.nganh]).toEqual(['Nguyễn Văn B', '417', 'NN']);
    // Bật thất nghiệp khi đang có việc làm => xung đột trên bản ghép
    expect((await goi(hNhap, 'PUT', `/api/doi-tuong/${id}`, { that_nghiep: true })).status).toBe(
      400,
    );
    expect((await goi(hNhap, 'PUT', `/api/doi-tuong/${id}`, { hoc_van: '999' })).status).toBe(400);
    expect((await goi(hNhap, 'PUT', `/api/doi-tuong/${id}`, {})).status).toBe(400);
    // Chuyển trạng thái đúng cách trong một lần sửa
    const ok = await goi(hNhap, 'PUT', `/api/doi-tuong/${id}`, {
      co_viec_lam: false,
      that_nghiep: true,
      loai_that_nghiep: '01',
    });
    expect(ok.status).toBe(200);
  });

  it('xoá mềm, khôi phục; hộ cha đã xoá thì không khôi phục con riêng lẻ', async () => {
    expect((await goi(hQL, 'DELETE', `/api/doi-tuong/${id}`)).status).toBe(200);
    expect((await goi(hQL, 'DELETE', `/api/doi-tuong/${id}`)).status).toBe(409);
    expect((await goi(hQL, 'POST', `/api/doi-tuong/${id}/khoi-phuc`)).status).toBe(200);
    await goi(hQL, 'DELETE', `/api/doi-tuong/${id}`);
    await goi(hQL, 'DELETE', `/api/ho/${hoT1}`);
    expect((await goi(hQL, 'POST', `/api/doi-tuong/${id}/khoi-phuc`)).status).toBe(409);
    await goi(hQL, 'POST', `/api/ho/${hoT1}/khoi-phuc`);
    const acts = await db.query<{ hanh_dong: string }>(
      "select hanh_dong from qlld.nhat_ky where bang='doi_tuong' and ban_ghi=$1 order by id",
      [id],
    );
    expect(acts.map((a) => a.hanh_dong)).toEqual([
      'them',
      'sua',
      'sua',
      'xoa_mem',
      'khoi_phuc',
      'xoa_mem',
    ]);
  });
});

describe('9 luật kiểm tra: SQL khớp hàm kiemTraLoi trên mọi tổ hợp', () => {
  const tapHop: DoiTuongDuLieu[] = [];
  beforeAll(async () => {
    for (const gioi_tinh of [null, 'nam'] as const)
      for (const hoc_van of [null, '417', '418'])
        for (const cmkt of [null, '5101', '5106', '5110'])
          for (const nganh of [null, 'NN'])
            for (const f of [0, 1, 2, 3, 4, 5, 6, 7])
              tapHop.push({
                gioi_tinh,
                hoc_van,
                cmkt,
                nganh,
                nhom_nghe: null,
                co_viec_lam: !!(f & 1),
                that_nghiep: !!(f & 2),
                khong_hdkt: !!(f & 4),
                loai_that_nghiep: null,
                ly_do_khong_hdkt: null,
              });
    const hoSach = (
      await json<{ id: string }>(
        await goi(
          hQL,
          'POST',
          '/api/ho',
          hoMau({ ma_ho: 'KT1', dia_ban: 'AG/TB/NC/T2', so_so: 2 }),
        ),
      )
    ).id;
    await db.query(
      `insert into qlld.doi_tuong(ho_id,ho_ten,gioi_tinh,hoc_van,cmkt,nganh,co_viec_lam,that_nghiep,khong_hdkt)
       select $1, 'T'||i, x.gioi_tinh, x.hoc_van, x.cmkt, x.nganh, x.co_viec_lam, x.that_nghiep, x.khong_hdkt
       from jsonb_to_recordset($2::text::jsonb) as x(gioi_tinh text, hoc_van text, cmkt text, nganh text,
            co_viec_lam boolean, that_nghiep boolean, khong_hdkt boolean, i int)`,
      [hoSach, JSON.stringify(tapHop.map((d, i) => ({ ...d, i })))],
    );
  });

  it('tổng hợp theo luật bằng đúng số đếm bằng JS', async () => {
    const r = await json<{ tong_doi_tuong: number; luat: { luat: number; so_luong: number }[] }>(
      await goi(hQL, 'GET', '/api/kiem-tra/tong-hop?dia_ban=AG/TB/NC/T2'),
    );
    expect(r.tong_doi_tuong).toBe(tapHop.length);
    for (const l of LUAT_LOI) {
      const mongDoi = tapHop.filter((d) => kiemTraLoi(d).includes(l)).length;
      expect(r.luat.find((x) => x.luat === l)?.so_luong, `luật ${l}`).toBe(mongDoi);
    }
  });

  it('danh sách theo luật phân trang đúng, thiếu/sai luật bị từ chối, cần quyền kiem_tra', async () => {
    const r = await json<{ tong: number; muc: unknown[] }>(
      await goi(hQL, 'GET', '/api/kiem-tra?luat=9&dia_ban=AG/TB/NC/T2&kich_thuoc=50'),
    );
    expect(r.tong).toBe(tapHop.filter((d) => d.gioi_tinh === null).length);
    expect(r.muc.length).toBe(50);
    expect((await goi(hQL, 'GET', '/api/kiem-tra')).status).toBe(400);
    expect((await goi(hQL, 'GET', '/api/kiem-tra?luat=10')).status).toBe(400);
    expect((await goi(hXem, 'GET', '/api/kiem-tra?luat=1')).status).toBe(403);
    expect((await goi(hKhac, 'GET', '/api/kiem-tra?luat=1&dia_ban=AG/TB/NC')).status).toBe(403);
  });

  it('sửa hàng loạt: bắt buộc xác nhận, chỉ sửa dòng còn lỗi, bỏ qua dòng hết lỗi, có nhật ký', async () => {
    const r = await json<{ muc: { id: string }[] }>(
      await goi(hQL, 'GET', '/api/kiem-tra?luat=9&dia_ban=AG/TB/NC/T2&kich_thuoc=3'),
    );
    const ids = r.muc.map((m) => m.id);
    const thieuXacNhan = await goi(hQL, 'POST', '/api/kiem-tra/sua-hang-loat', {
      luat: 9,
      ids,
      gia_tri: { gioi_tinh: 'nu' },
    });
    expect(thieuXacNhan.status).toBe(400);
    const sai = await goi(hQL, 'POST', '/api/kiem-tra/sua-hang-loat', {
      luat: 9,
      ids,
      xac_nhan: true,
      gia_tri: { hoc_van: '416' },
    });
    expect((await json<{ da_sua: number }>(sai)).da_sua).toBe(0);
    const dau = await json<{ da_sua: number; bo_qua: unknown[] }>(
      await goi(hQL, 'POST', '/api/kiem-tra/sua-hang-loat', {
        luat: 9,
        ids: [...ids, ids[0]],
        xac_nhan: true,
        gia_tri: { gioi_tinh: 'nu' },
      }),
    );
    expect(dau).toEqual({ da_sua: 3, bo_qua: [] });
    // Chạy lại: hết lỗi => bỏ qua
    const lai = await json<{ da_sua: number; bo_qua: { ly_do: string }[] }>(
      await goi(hQL, 'POST', '/api/kiem-tra/sua-hang-loat', {
        luat: 9,
        ids,
        xac_nhan: true,
        gia_tri: { gioi_tinh: 'nam' },
      }),
    );
    expect(lai.da_sua).toBe(0);
    expect(lai.bo_qua.every((b) => b.ly_do === 'khong_con_loi')).toBe(true);
    const nk = await db.query<{ n: number }>(
      "select count(*)::int as n from qlld.nhat_ky where hanh_dong='sua_hang_loat_luat_9'",
    );
    expect(nk[0]?.n).toBe(3);
  });

  it('sửa hàng loạt không vượt địa bàn, không do vai trò xem', async () => {
    const r = await json<{ muc: { id: string }[] }>(
      await goi(hQL, 'GET', '/api/kiem-tra?luat=9&dia_ban=AG/TB/NC/T2&kich_thuoc=2'),
    );
    const ids = r.muc.map((m) => m.id);
    const khac = await json<{ da_sua: number; bo_qua: { ly_do: string }[] }>(
      await goi(hKhac, 'POST', '/api/kiem-tra/sua-hang-loat', {
        luat: 9,
        ids,
        xac_nhan: true,
        gia_tri: { gioi_tinh: 'nu' },
      }),
    );
    expect(khac.da_sua).toBe(0);
    expect(khac.bo_qua.every((b) => b.ly_do === 'khong_co')).toBe(true);
    const xem = await json<{ da_sua: number }>(
      await goi(hXem, 'POST', '/api/kiem-tra/sua-hang-loat', {
        luat: 9,
        ids,
        xac_nhan: true,
        gia_tri: { gioi_tinh: 'nu' },
      }),
    );
    expect(xem.da_sua).toBe(0);
  });
});

describe('biến động hộ: chuyển, sáp nhập, đánh lại mã, cập nhật số sổ', () => {
  const tao = async (ma: string, thon: string, so = 1) =>
    (
      await json<{ id: string }>(
        await goi(hQL, 'POST', '/api/ho', hoMau({ ma_ho: ma, dia_ban: thon, so_so: so })),
      )
    ).id;

  it('chuyển hộ: cần quyền ở cả hai đầu, ghi nhật ký, chặn trùng mã', async () => {
    const a = await tao('C1', 'AG/TB/NC/T1');
    const b = await tao('C2', 'AG/TB/NC/T1');
    await tao('C1', 'AG/TB/NC/T2');
    const trung = await goi(hQL, 'POST', '/api/bien-dong/chuyen-ho', {
      ho_ids: [a],
      dia_ban_dich: 'AG/TB/NC/T2',
    });
    expect(trung.status).toBe(409);
    expect((await json<{ chi_tiet: { voi_dich: string[] } }>(trung)).chi_tiet.voi_dich).toEqual([
      'C1',
    ]);
    const vaiTro = await goi(hNhap, 'POST', '/api/bien-dong/chuyen-ho', {
      ho_ids: [b],
      dia_ban_dich: 'AG/TB/NC/T2',
    });
    expect(vaiTro.status).toBe(404);
    const ngoai = await goi(hKhac, 'POST', '/api/bien-dong/chuyen-ho', {
      ho_ids: [b],
      dia_ban_dich: 'AG/TB/KH/T1',
    });
    expect(ngoai.status).toBe(404);
    const dichNgoai = await goi(hQL, 'POST', '/api/bien-dong/chuyen-ho', {
      ho_ids: [b],
      dia_ban_dich: 'AG/TB/KH/T1',
    });
    expect(dichNgoai.status).toBe(403);
    const ok = await goi(hQL, 'POST', '/api/bien-dong/chuyen-ho', {
      ho_ids: [b],
      dia_ban_dich: 'AG/TB/NC/T2',
    });
    expect(await json(ok)).toEqual({ da_chuyen: 1 });
    const dong = await db.query<{ dia_ban: string }>('select dia_ban from qlld.ho where id=$1', [
      b,
    ]);
    expect(dong[0]?.dia_ban).toBe('AG/TB/NC/T2');
    const nk = await db.query<{ hanh_dong: string }>(
      "select hanh_dong from qlld.nhat_ky where ban_ghi=$1 and hanh_dong like 'chuyen%' order by id",
      [b],
    );
    expect(nk.map((x) => x.hanh_dong)).toEqual(['chuyen_dia_ban', 'chuyen_di']);
  });

  it('lô có một hộ lỗi thì hoàn tác toàn bộ', async () => {
    const x = await tao('D1', 'AG/TB/NC/T1');
    const y = await tao('D2', 'AG/TB/NC/T1');
    await tao('D2', 'AG/TB/NC/T2');
    const r = await goi(hQL, 'POST', '/api/bien-dong/chuyen-ho', {
      ho_ids: [x, y],
      dia_ban_dich: 'AG/TB/NC/T2',
    });
    expect(r.status).toBe(409);
    const dong = await db.query<{ dia_ban: string }>(
      'select dia_ban from qlld.ho where id = any($1::uuid[])',
      [[x, y]],
    );
    expect(dong.every((d) => d.dia_ban === 'AG/TB/NC/T1')).toBe(true);
  });

  it('sáp nhập toàn thôn', async () => {
    await tao('S1', 'AG/TB/KH/T1');
    const sapNhap = await goi(hQL, 'POST', '/api/bien-dong/sap-nhap-thon', {
      nguon: 'AG/TB/NC/T2',
      dich: 'AG/TB/NC/T1',
      ky_nam: 2026,
    });
    // Có mã trùng giữa hai thôn (C1, D2) nên phải bị chặn, không hỏng dữ liệu
    expect(sapNhap.status).toBe(409);
    expect(
      (
        await goi(hQL, 'POST', '/api/bien-dong/sap-nhap-thon', {
          nguon: 'AG/TB/NC/T2',
          dich: 'AG/TB/NC/T2',
          ky_nam: 2026,
        })
      ).status,
    ).toBe(400);
  });

  it('đánh lại mã hộ theo số sổ rồi sáp nhập được', async () => {
    const r = await goi(hQL, 'POST', '/api/bien-dong/danh-lai-ma-ho', {
      dia_ban: 'AG/TB/NC/T2',
      ky_nam: 2026,
      tien_to: 'T2-',
      bat_dau: 1,
    });
    const kq = await json<{ tong: number; da_doi: number }>(r);
    expect(kq.tong).toBeGreaterThan(1);
    const ma = await db.query<{ ma_ho: string }>(
      "select ma_ho from qlld.ho where dia_ban='AG/TB/NC/T2' and ky_nam=2026 and da_xoa_luc is null order by so_so, ma_ho",
    );
    expect(ma.every((m) => /^T2-\d{4}$/.test(m.ma_ho))).toBe(true);
    expect(new Set(ma.map((m) => m.ma_ho)).size).toBe(ma.length);
    expect(
      (
        await goi(hNhapT2, 'POST', '/api/bien-dong/danh-lai-ma-ho', {
          dia_ban: 'AG/TB/NC/T2',
          ky_nam: 2026,
        })
      ).status,
    ).toBe(404);
    const sn = await goi(hQL, 'POST', '/api/bien-dong/sap-nhap-thon', {
      nguon: 'AG/TB/NC/T2',
      dich: 'AG/TB/NC/T1',
      ky_nam: 2026,
    });
    expect(sn.status).toBe(200);
    const con = await db.query<{ n: number }>(
      "select count(*)::int as n from qlld.ho where dia_ban='AG/TB/NC/T2' and ky_nam=2026 and da_xoa_luc is null",
    );
    expect(con[0]?.n).toBe(0);
  });

  it('cập nhật số sổ hàng loạt: chỉ quản lý, ghi nhật ký những hộ thật sự đổi', async () => {
    const a = await tao('N1', 'AG/TB/NC/T1', 5);
    const b = await tao('N2', 'AG/TB/NC/T1', 7);
    expect(
      (await goi(hNhap, 'POST', '/api/bien-dong/cap-nhat-so-so', { ho_ids: [a, b], so_so: 7 }))
        .status,
    ).toBe(404);
    const r = await goi(hQL, 'POST', '/api/bien-dong/cap-nhat-so-so', { ho_ids: [a, b], so_so: 7 });
    expect(await json(r)).toEqual({ da_doi: 1 });
    expect(
      (await goi(hQL, 'POST', '/api/bien-dong/cap-nhat-so-so', { ho_ids: [a], so_so: 31 })).status,
    ).toBe(400);
  });
});
