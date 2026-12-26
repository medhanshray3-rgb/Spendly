// Hand the OAuth result back to the Spendly app via its deep link.
// Kept in its own file so the website Content-Security-Policy allows it.
(function () {
  try {
    var target = "spendly://auth-callback" + window.location.search + window.location.hash;
    var link = document.getElementById("open-app");
    if (link) link.setAttribute("href", target);
    window.location.replace(target);
  } catch (error) {
    // Leave the button so the user can tap it.
  }
})();
