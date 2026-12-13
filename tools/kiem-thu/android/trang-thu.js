// ES5 cho WebView 66. Xem trang-thu.html.
(function () {
  var toi = document.getElementById('toi');
  var x = new XMLHttpRequest();
  x.open('GET', '/api/toi');
  x.onload = function () {
    toi.textContent =
      x.status === 200
        ? 'Đã đăng nhập: ' + x.responseText.slice(0, 60)
        : 'Chưa đăng nhập (' + x.status + ')';
  };
  x.send();
  var android = window.QlldAndroid;
  document.getElementById('in').onclick = function () {
    if (android) android.inTrang();
    else toi.textContent = 'Không có QlldAndroid';
  };
  document.getElementById('xoa').onclick = function () {
    if (android) android.xoaTepTai();
    toi.textContent = android ? 'Đã gọi xoaTepTai' : 'Không có QlldAndroid';
  };
})();
