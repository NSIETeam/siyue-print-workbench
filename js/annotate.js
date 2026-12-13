/* 兼容旧入口：保留入口地址供共享实现推断 API。 */
(function () {
  'use strict';
  if (window.Annotator || window.__annotateLoading) return;
  var entry = document.currentScript;
  if (!entry || !entry.src) return;
  var url = new URL('../../shared/annotate.js', entry.src);
  url.search = new URL(entry.src).search;
  window.__annotateLoading = true;
  function escapeAttr(value) {
    return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }
  if (document.readyState === 'loading' && !entry.async && !entry.defer) {
    document.write('<script src="' + escapeAttr(url.href) + '" data-annotate-entry="' +
      escapeAttr(entry.src) + '" data-annotate-theme="printing" onerror="window.__annotateLoading=false"><\/script>');
  } else {
    var shared = document.createElement('script');
    shared.src = url.href;
    shared.setAttribute('data-annotate-entry', entry.src);
    shared.setAttribute('data-annotate-theme', 'printing');
    shared.onerror = function () { window.__annotateLoading = false; };
    (document.head || document.documentElement).appendChild(shared);
  }
})();
