(() => {
    if (!document.getElementById("resident-dashboard")) return;

    const motionPreference = window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)");

    if (!("IntersectionObserver" in window) || !("requestAnimationFrame" in window) ||
        (motionPreference && motionPreference.matches)) {
        return;
    }

    const revealGroups = [
        ["main > section, .dash-panel, .portal-container", "resident-scroll-reveal-section"],
        [
            "main article, .card, [class$='-card'], [class$='-box'], .resident-feedback-section, " +
            ".notif-item, .activity-feed-item, .summary-pill-box, .habit-item, .resident-feedback-item, " +
            ".bill-metric-box, #resident-dashboard .data-table tbody tr",
            "resident-scroll-reveal-card"
        ],
        ["h1, h2, h3, h4, h5, h6, p", "resident-scroll-reveal-text"]
    ];
    const observedElements = new WeakSet();
    const siblingIndexes = new WeakMap();
    const pendingReveals = new Set();
    let revealReady = false;

    function revealElement(element) {
        element.classList.add("is-visible");
        observer.unobserve(element);
    }

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;

            if (revealReady) {
                revealElement(entry.target);
            } else {
                pendingReveals.add(entry.target);
            }
        });
    }, {
        rootMargin: "0px",
        threshold: 0.08
    });

    function observeElement(element, className) {
        if (observedElements.has(element)) return;

        observedElements.add(element);
        element.classList.add("resident-scroll-reveal", className);

        const parent = element.parentElement;
        if (parent) {
            let indexes = siblingIndexes.get(parent);
            if (!indexes) {
                indexes = {};
                siblingIndexes.set(parent, indexes);
            }

            const index = indexes[className] || 0;
            indexes[className] = index + 1;
            element.style.setProperty("--scroll-reveal-delay", `${Math.min(index, 4) * 55}ms`);
        }

        observer.observe(element);
    }

    function observeTree(root) {
        if (root.nodeType !== Node.ELEMENT_NODE) return;

        revealGroups.forEach(([selector, className]) => {
            if (root.matches(selector)) {
                observeElement(root, className);
            }

            root.querySelectorAll(selector).forEach((element) => {
                observeElement(element, className);
            });
        });
    }

    observeTree(document.body);

    if ("MutationObserver" in window) {
        const mutationObserver = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                mutation.addedNodes.forEach(observeTree);
            });
        });
        mutationObserver.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    const revealRoot = document.documentElement;
    revealRoot.classList.add("resident-scroll-reveal-enabled");
    void revealRoot.offsetHeight;
    window.requestAnimationFrame(() => {
        revealRoot.classList.add("resident-scroll-reveal-ready");
        window.requestAnimationFrame(() => {
            revealReady = true;
            pendingReveals.forEach((element) => {
                const bounds = element.getBoundingClientRect();
                if (bounds.bottom > 0 && bounds.top < window.innerHeight &&
                    bounds.right > 0 && bounds.left < window.innerWidth) {
                    revealElement(element);
                }
            });
            pendingReveals.clear();
        });
    });
})();
