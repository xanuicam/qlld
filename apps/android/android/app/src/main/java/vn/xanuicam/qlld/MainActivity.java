package vn.xanuicam.qlld;

import android.app.DownloadManager;
import android.content.Context;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import java.io.File;
import java.io.IOException;
import android.print.PrintManager;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.widget.Toast;
import android.content.pm.PackageInfo;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import com.getcapacitor.BridgeWebViewClient;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONException;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    // Chỉ tải tệp từ đúng máy chủ của ứng dụng; cookie phiên không bao giờ gửi tới nơi khác.
    private static final String MAY_CHU = "qlld.xanuicam.vn";
    // Trang tĩnh trong apps/web/public, đóng gói vào assets/public của APK khi cap sync.
    private static final String TRANG_WEBVIEW_CU = "/webview-cu.html";
    // Trang báo khi lần mở đầu tiên không tải được giao diện (chưa có bộ nhớ đệm của service worker).
    private static final String TRANG_MAT_MANG = "/mat-mang.html";
    // Tệp tĩnh trong APK được phục vụ ở máy chủ cục bộ; mọi đường dẫn khác không phục vụ.
    private static final Set<String> TEP_CUC_BO = new HashSet<>(Arrays.asList(TRANG_WEBVIEW_CU, TRANG_MAT_MANG, "/logo.png"));
    // Từ bản WebView này, Capacitor (SystemBars) để trang tự vẽ dưới thanh trạng thái/điều hướng (viewport-fit=cover).
    private static final int WEBVIEW_VE_DUOI_THANH_HE_THONG = 140;
    private static final int MAU_THANH_TREN = 0xFF0B5CAB;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        WebView web = getBridge().getWebView();
        // Phòng thủ thêm: trên WebView không hỗ trợ DOCUMENT_START_SCRIPT, Capacitor tự tải mọi trang HTML của server.url
        // (Accept: text/html) bằng HttpURLConnection để chèn JS của nó. HttpURLConnection theo chuyển hướng ngay trong mã
        // gốc nên mất cookie OIDC đặt ở bước 302, gửi lại Cookie tới máy chủ chuyển hướng tới, và trả tệp tải về (Excel)
        // như trang HTML thay vì gọi DownloadListener (đã thấy trên máy ảo WebView 66, docs/KIEM-THU.md). Giao diện không
        // dùng plugin Capacitor nào, nên Capacitor chỉ phục vụ máy chủ cục bộ; mọi yêu cầu khác WebView tự tải.
        getBridge().setWebViewClient(new BridgeWebViewClient(getBridge()) {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (!getBridge().getHost().equals(u.getHost())) return null;
                // Có server.url thì Capacitor coi cả máy chủ cục bộ là từ xa (proxy tới https://localhost, bị từ chối):
                // tự trả trang báo WebView cũ / mất mạng từ assets của APK.
                String duong = u.getPath();
                if (duong != null && TEP_CUC_BO.contains(duong)) {
                    try {
                        boolean html = duong.endsWith(".html");
                        return new WebResourceResponse(html ? "text/html" : "image/png", html ? "utf-8" : null, getAssets().open("public" + duong));
                    } catch (IOException e) {
                        return null;
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }

            // Lỗi MẠNG (không phải lỗi HTTP) khi tải trang chính của qlld: chỉ xảy ra khi chưa có bộ nhớ đệm, tức lần mở đầu.
            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                super.onReceivedError(view, request, error);
                if (request.isForMainFrame() && MAY_CHU.equals(request.getUrl().getHost())) {
                    view.loadUrl(getBridge().getScheme() + "://" + getBridge().getHost() + TRANG_MAT_MANG);
                }
            }
        });
        henDatMauThanhHeThong();
        // Nút Quay lại: hỏi giao diện trước (lùi màn, đóng hộp thoại, hỏi trước khi thoát ở Trang chủ).
        // Trang không có window.qlldQuayLai (trang đăng nhập id., trang báo lỗi) thì lùi lịch sử WebView như thường.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                web.evaluateJavascript(
                    "(function(){try{return window.qlldQuayLai?window.qlldQuayLai()===true:false}catch(e){return false}})()",
                    ketQua -> {
                        if ("true".equals(ketQua)) return;
                        if (web.canGoBack()) {
                            web.goBack();
                        } else {
                            finish();
                        }
                    }
                );
            }
        });
        // WebView thấp hơn android.minWebViewVersion (= đích build của giao diện) không chạy được mã giao diện: hiện trang
        // hướng dẫn cập nhật, đóng gói trong APK. Không dùng server.errorPath vì Capacitor mở trang đó cho MỌI lỗi HTTP
        // hoặc lỗi mạng ở khung chính (401 đăng nhập, 429, mất mạng), làm người dùng kẹt ở lời khuyên sai.
        if (!getBridge().isMinimumWebViewInstalled()) {
            web.loadUrl(getBridge().getScheme() + "://" + getBridge().getHost() + TRANG_WEBVIEW_CU);
        }
        // Chỉ giao diện qlld được hỏi vị trí; mặc định của Capacitor cho phép mọi nguồn gốc mở trong WebView.
        web.setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                Uri u = Uri.parse(origin);
                if ("https".equals(u.getScheme()) && MAY_CHU.equals(u.getHost())) {
                    super.onGeolocationPermissionsShowPrompt(origin, callback);
                } else {
                    callback.invoke(origin, false, false);
                }
            }
        });
        // Nút "Xuất Excel" gọi QlldTaiTep.postMessage(...): điều hướng thường không gắn được header vị trí (ADR-0005).
        // Dùng addWebMessageListener (không phải addJavascriptInterface) để WebView tự kiểm nguồn gốc của trang gọi.
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(
                web,
                "QlldTaiTep",
                Collections.singleton("https://" + MAY_CHU),
                (view, message, sourceOrigin, isMainFrame, replyProxy) -> {
                    if (isMainFrame) taiTep(message.getData(), view.getSettings().getUserAgentString());
                }
            );
        }
        // WebView bỏ qua window.print(): giao diện gọi QlldAndroid.inTrang() khi có.
        web.addJavascriptInterface(new CauNoiIn(web), "QlldAndroid");
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        henDatMauThanhHeThong();
    }

    // Plugin SystemBars của Capacitor tự đặt kiểu mặc định (biểu tượng đen) bằng lệnh xếp hàng sau onCreate và sau mỗi lần
    // đổi cấu hình: gọi ngay thì bị ghi đè, nên xếp hàng sau lệnh của nó.
    private void henDatMauThanhHeThong() {
        getWindow().getDecorView().post(this::datMauThanhHeThong);
    }

    // Thanh trên của giao diện màu xanh đậm, thanh điều hướng dưới màu trắng: biểu tượng hệ thống phải tương phản.
    // WebView >= 140 vẽ trang dưới cả hai thanh; WebView cũ hơn thì Capacitor chừa lề, lề đó tô màu thanh trên.
    private void datMauThanhHeThong() {
        WindowInsetsControllerCompat dk = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        PackageInfo goi = WebViewCompat.getCurrentWebViewPackage(this);
        int ban = 0;
        try {
            ban = goi == null || goi.versionName == null ? 0 : Integer.parseInt(goi.versionName.split("\\.")[0]);
        } catch (RuntimeException e) {
            ban = 0;
        }
        dk.setAppearanceLightStatusBars(false);
        if (ban >= WEBVIEW_VE_DUOI_THANH_HE_THONG) {
            dk.setAppearanceLightNavigationBars(true);
        } else {
            getWindow().getDecorView().setBackgroundColor(MAU_THANH_TREN);
            dk.setAppearanceLightNavigationBars(false);
        }
    }

    // noiDung: JSON { url, ten, vi_tri }. Sai bất kỳ phần nào thì không tải.
    private void taiTep(String noiDung, String userAgent) {
        Uri u;
        String ten;
        String viTri;
        try {
            JSONObject j = new JSONObject(noiDung == null ? "" : noiDung);
            u = Uri.parse(j.getString("url"));
            ten = j.getString("ten");
            viTri = j.getString("vi_tri");
        } catch (JSONException e) {
            return;
        }
        String duongDan = u.getPath();
        if (
            !"https".equals(u.getScheme()) ||
            !MAY_CHU.equals(u.getAuthority()) ||
            duongDan == null ||
            !duongDan.startsWith("/api/bao-cao/") ||
            !ten.matches("[A-Za-z0-9_-]{1,60}\\.xlsx") ||
            !viTri.matches("[0-9.,-]{1,60}")
        ) {
            Toast.makeText(this, "Không tải được tệp này.", Toast.LENGTH_LONG).show();
            return;
        }
        DownloadManager.Request yc = new DownloadManager.Request(u)
            .addRequestHeader("Cookie", CookieManager.getInstance().getCookie(u.toString()))
            .addRequestHeader("User-Agent", userAgent)
            .addRequestHeader("x-vi-tri-token", viTri)
            .setMimeType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
            .setTitle(ten)
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            // Thư mục của ứng dụng: không cần quyền bộ nhớ; xoá khi đăng xuất (xoaTepTai) và khi gỡ ứng dụng.
            // Lưu ý: DownloadManager theo chuyển hướng và vẫn gửi Cookie, nên máy chủ không được có chuyển hướng mở.
            .setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, ten);
        ((DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE)).enqueue(yc);
        Toast.makeText(this, "Đang tải " + ten + ", xem ở thanh thông báo.", Toast.LENGTH_LONG).show();
    }

    private class CauNoiIn {

        private final WebView web;

        CauNoiIn(WebView web) {
            this.web = web;
        }

        // Màn Giới thiệu: "1.1 (mã 2)".
        @JavascriptInterface
        public String phienBan() {
            try {
                PackageInfo p = getPackageManager().getPackageInfo(getPackageName(), 0);
                return p.versionName + " (mã " + androidx.core.content.pm.PackageInfoCompat.getLongVersionCode(p) + ")";
            } catch (android.content.pm.PackageManager.NameNotFoundException e) {
                return "";
            }
        }

        // Giao diện gọi sau khi người dùng xác nhận thoát ở Trang chủ.
        @JavascriptInterface
        public void thoat() {
            runOnUiThread(MainActivity.this::finish);
        }

        // Gọi khi đăng xuất: tệp Excel chứa dữ liệu cá nhân không được nằm lại trên máy dùng chung.
        @JavascriptInterface
        public void xoaTepTai() {
            File thuMuc = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            File[] tep = thuMuc == null ? null : thuMuc.listFiles();
            if (tep != null) for (File t : tep) t.delete();
        }

        @JavascriptInterface
        public void inTrang() {
            runOnUiThread(() -> {
                PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                String ten = "Báo cáo lao động";
                pm.print(ten, web.createPrintDocumentAdapter(ten), null);
            });
        }
    }
}
