(() => {
  const page = new URL(location.href);
  const path = page.pathname.split("/").pop() || "index.html";
  const isResults = path === "cases.html";
  const preference = matchMedia("(prefers-color-scheme: dark)");
  const choices = {theme:["system","light","dark"], font:["system","serif","mono"]};
  const storageKeys = {theme:"cincog-experiments.theme", font:"cincog-experiments.font"};
  const settings = {};
  for (const key of Object.keys(choices)) {
    let value = page.searchParams.get(key);
    if (!choices[key].includes(value)) {
      try { value = localStorage.getItem(storageKeys[key]); } catch {}
    }
    settings[key] = choices[key].includes(value) ? value : "system";
  }
  function paint() {
    document.documentElement.dataset.theme = settings.theme === "system" ? (preference.matches ? "dark" : "light") : settings.theme;
    document.documentElement.dataset.font = settings.font;
  }
  paint();
  preference.addEventListener("change", paint);
  function decorate(url) {
    url.searchParams.delete("route");
    for (const [key,value] of Object.entries(settings)) {
      if (value === "system") url.searchParams.delete(key);
      else url.searchParams.set(key,value);
    }
    return url.href;
  }
  function carryAppearance(link) {
    const raw = link.getAttribute("href");
    if (!raw || raw.startsWith("#") || link.hasAttribute("download")) return;
    const dest = new URL(link.href);
    if (dest.origin !== location.origin || !dest.pathname.endsWith(".html") || new URL(".",dest).pathname !== new URL(".",location.href).pathname) return;
    const decorated = decorate(dest);
    if (link.href !== decorated) link.href = decorated;
  }
  function activatePanel() {
    if (!isResults) return;
    const destination = document.getElementById(location.hash.slice(1));
    const active = destination?.closest("[data-panel]")?.id === "atlas" ? "atlas" : "bench";
    for (const panel of document.querySelectorAll("[data-panel]")) panel.hidden = panel.id !== active;
    for (const link of document.querySelectorAll(".shell-bar [data-view]")) {
      if (link.dataset.view === active) link.setAttribute("aria-current","page");
      else link.removeAttribute("aria-current");
    }
    document.title = (active === "atlas" ? "Checkpoint atlas" : "Probability bench")+" · Missing Letters · CINCOG";
  }
  function setup() {
    if (page.searchParams.has("route")) {
      try { history.replaceState(history.state,"",decorate(new URL(location.href))); } catch {}
    }
    const nav = document.querySelector(".shell-bar nav");
    for (const [target,label] of [["index.html","Recover word"],["cases.html#bench","Probability bench"],["cases.html#atlas","Checkpoint atlas"],["word-graphs.html","Word graphs"],["methods.html","Methods"]]) {
      const link = document.createElement("a");
      const [file,view] = target.split("#");
      link.textContent = label;
      link.href = isResults && view ? "#"+view : target;
      if (view) link.dataset.view = view;
      else if (file === path) link.setAttribute("aria-current","page");
      nav.append(link);
    }
    for (const key of Object.keys(choices)) {
      const control = document.querySelector("#pref-"+key);
      control.value = settings[key];
      control.addEventListener("change", () => {
        settings[key] = control.value;
        try { localStorage.setItem(storageKeys[key],control.value); } catch {}
        paint();
        try { history.replaceState(history.state,"",decorate(new URL(location.href))); } catch {}
        document.querySelectorAll("a[href]").forEach(carryAppearance);
      });
    }
    const next = document.querySelector(".shell-next");
    if (isResults || path === "word-graphs.html") {next.textContent = "Methods and hardware"; next.href = "methods.html";}
    else if (path === "methods.html") {next.textContent = "Play the Kev pilot"; next.href = "index.html";}
    else {next.textContent = "Explore the results"; next.href = "cases.html#bench";}
    document.querySelectorAll("a[href]").forEach(carryAppearance);
    new MutationObserver(changes => {
      for (const {target} of changes) if (target.matches("a[href]")) carryAppearance(target);
    }).observe(document.body,{subtree:true,attributes:true,attributeFilter:["href"]});
    activatePanel();
  }
  document.addEventListener("click",event => {
    const link = event.target.closest?.("a[href]");
    if (link) carryAppearance(link);
  },true);
  window.addEventListener("hashchange",activatePanel);
  window.addEventListener("popstate",activatePanel);
  document.addEventListener("DOMContentLoaded",setup);
})();
