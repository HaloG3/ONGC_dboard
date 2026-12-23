const dialog = document.querySelector("#help-dialog");
document.querySelector("#help-button")?.addEventListener("click", () => dialog.showModal());
document.querySelector("#close-help-button")?.addEventListener("click", () => dialog.close());
dialog?.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
