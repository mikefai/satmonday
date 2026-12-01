// Classic-script fallback. ES modules cannot run from file://, which would
// otherwise leave the loading screen up forever with no explanation.
window.addEventListener("load", function () {
  setTimeout(function () {
    var loading = document.getElementById("loading-state");
    var shell = document.getElementById("app-shell");
    var banner = document.getElementById("error-banner");
    if (loading && !loading.hidden && shell && shell.hidden && banner && banner.hidden) {
      banner.textContent = "The exam did not start. Open this app over HTTP, not file://: run npm run serve from the project folder, then visit http://127.0.0.1:8000. Check that the KaTeX CDN is reachable too.";
      banner.hidden = false;
    }
  }, 10000);
});
