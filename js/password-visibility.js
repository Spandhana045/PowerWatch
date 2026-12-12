document.addEventListener("click", event => {
    if (!(event.target instanceof Element)) return;

    const toggle = event.target.closest("[data-password-toggle]");
    if (!toggle) return;

    const input = document.getElementById(toggle.getAttribute("aria-controls"));
    if (!(input instanceof HTMLInputElement)) return;

    const isVisible = input.type === "password";
    input.type = isVisible ? "text" : "password";
    toggle.setAttribute("aria-label", isVisible ? "Hide password" : "Show password");
    toggle.setAttribute("aria-pressed", String(isVisible));
    toggle.classList.toggle("is-visible", isVisible);
});
