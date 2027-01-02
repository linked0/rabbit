// Each visit has its own iframe, WebGL context and queue.
mergeInto(LibraryManager.library, {
  WP_Peek: function () {
    var first = window['wonderlandPlus']['packets'][0];
    return first ? first.byteLength : 0;
  },
  WP_Read: function (address, size) {
    var packets = window['wonderlandPlus']['packets'];
    var first = packets[0];
    if (!first || first.byteLength !== size) return 0;
    HEAPU8.set(first, address);
    packets.shift();
    return 1;
  },
  WP_Ready: function () {
    window['wonderlandPlus']['ready']();
  },
  WP_Fail: function (message) {
    window['wonderlandPlus']['fail'](UTF8ToString(message));
  }
});
