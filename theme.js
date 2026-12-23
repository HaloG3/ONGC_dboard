const themeKey = "ongc-drill-bit-theme";
const themeButtons = document.querySelectorAll(".theme-toggle");
const savedTheme = localStorage.getItem(themeKey);
const initialTheme = savedTheme === "dark" || savedTheme === "light"
  ? savedTheme
  : (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

function setTheme(theme) {
  document.body.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  localStorage.setItem(themeKey, theme);
  for (const button of themeButtons) {
    const dark = theme === "dark";
    button.setAttribute("aria-label", `Switch to ${dark ? "light" : "dark"} mode`);
    button.title = `Switch to ${dark ? "light" : "dark"} mode`;
    button.querySelector("span").textContent = dark ? "☀" : "☾";
  }
}

setTheme(initialTheme);
for (const button of themeButtons) {
  button.addEventListener("click", () => {
    setTheme(document.body.dataset.theme === "dark" ? "light" : "dark");
  });
}
