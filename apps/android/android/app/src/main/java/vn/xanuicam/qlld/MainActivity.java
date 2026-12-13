package vn.xanuicam.qlld;

import android.app.DownloadManager;
import android.content.Context;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import java.io.File;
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

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        WebView web = getBridge().getWebView();
        // Với server.url, Capacitor tự tải mọi trang HTML (Accept: text/html) bằng HttpURLConnection để chèn JS của nó:
        // HttpURLConnection tự theo chuyển hướng nên mất cookie OIDC đặt ở bước 302 (đăng nhập hỏng, trang đăng nhập
        // của IdP hiện dưới địa chỉ qlld), gửi lại Cookie tới máy chủ chuyển hướng tới, và trả tệp tải về (Excel) như
        // một trang HTML thay vì gọi DownloadListener. Giao diện không dùng plugin Capacitor nào, nên chỉ để Capacitor
        // phục vụ máy chủ cục bộ (trang báo WebView cũ); mọi yêu cầu khác WebView tự tải theo chuẩn trình duyệt.
        // Đã thử trên máy ảo (docs/KIEM-THU.md, mục Vỏ Android).
        getBridge().setWebViewClient(new BridgeWebViewClient(getBridge()) {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (!getBridge().getHost().equals(request.getUrl().getHost())) return null;
                return super.shouldInterceptRequest(view, request);
            }
        });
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
