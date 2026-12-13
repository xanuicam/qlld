package vn.xanuicam.qlld;

import android.app.DownloadManager;
import android.content.Context;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import java.io.File;
import java.io.IOException;
import android.print.PrintManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

public class MainActivity extends BridgeActivity {

    // Chỉ tải tệp từ đúng máy chủ của ứng dụng; cookie phiên không bao giờ gửi tới nơi khác.
    private static final String MAY_CHU = "qlld.xanuicam.vn";
    // Trang tĩnh trong apps/web/public, đóng gói vào assets/public của APK khi cap sync.
    private static final String TRANG_WEBVIEW_CU = "/webview-cu.html";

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
                // tự trả trang báo WebView cũ từ assets của APK.
                if (TRANG_WEBVIEW_CU.equals(u.getPath())) {
                    try {
                        return new WebResourceResponse("text/html", "utf-8", getAssets().open("public" + TRANG_WEBVIEW_CU));
                    } catch (IOException e) {
                        return null;
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }
        });
        // WebView thấp hơn android.minWebViewVersion (= đích build của giao diện) không chạy được mã giao diện: hiện trang
        // hướng dẫn cập nhật, đóng gói trong APK. Không dùng server.errorPath vì Capacitor mở trang đó cho MỌI lỗi HTTP
        // hoặc lỗi mạng ở khung chính (401 đăng nhập, 429, mất mạng), làm người dùng kẹt ở lời khuyên sai.
        if (!getBridge().isMinimumWebViewInstalled()) {
            web.loadUrl(getBridge().getScheme() + "://" + getBridge().getHost() + TRANG_WEBVIEW_CU);
        }
        // WebView không tự xử lý tải tệp (nút "Xuất Excel").
        web.setDownloadListener((url, userAgent, contentDisposition, mimetype, contentLength) ->
            taiTep(url, userAgent, contentDisposition, mimetype)
        );
        // WebView bỏ qua window.print(): giao diện gọi QlldAndroid.inTrang() khi có.
        web.addJavascriptInterface(new CauNoiIn(web), "QlldAndroid");
    }

    private void taiTep(String url, String userAgent, String contentDisposition, String mimetype) {
        Uri u = Uri.parse(url);
        if (!"https".equals(u.getScheme()) || !MAY_CHU.equals(u.getHost())) {
            Toast.makeText(this, "Không tải tệp từ địa chỉ ngoài hệ thống.", Toast.LENGTH_LONG).show();
            return;
        }
        String ten = URLUtil.guessFileName(url, contentDisposition, mimetype);
        DownloadManager.Request yc = new DownloadManager.Request(u)
            .addRequestHeader("Cookie", CookieManager.getInstance().getCookie(url))
            .addRequestHeader("User-Agent", userAgent)
            .setMimeType(mimetype)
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
