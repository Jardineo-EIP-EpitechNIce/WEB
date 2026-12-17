const nav = document.getElementById("nav");
const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 24);
onScroll();
window.addEventListener("scroll", onScroll, { passive: true });

const io = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("in");
        io.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.12 }
);
document.querySelectorAll(".reveal").forEach((el, i) => {
  el.style.transitionDelay = `${(i % 4) * 70}ms`;
  io.observe(el);
});

const demoTrack = document.getElementById("demoTrack");
const demoSlides = [...demoTrack.children];
const demoDots = [...document.querySelectorAll("#demoDots .car-dot")];
const demoPrev = document.getElementById("demoPrev");
const demoNext = document.getElementById("demoNext");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let demoIndex = 0;

const setDemoIndex = (i) => {
  demoIndex = i;
  demoDots.forEach((dot, n) => dot.setAttribute("aria-current", String(n === i)));
  demoPrev.disabled = i === 0;
  demoNext.disabled = i === demoSlides.length - 1;
};

const goToSlide = (i) => {
  const slide = demoSlides[Math.max(0, Math.min(demoSlides.length - 1, i))];
  demoTrack.scrollTo({
    left: slide.offsetLeft - (demoTrack.clientWidth - slide.clientWidth) / 2,
    behavior: reduceMotion ? "auto" : "smooth",
  });
};

const slideObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) setDemoIndex(demoSlides.indexOf(entry.target));
    });
  },
  { root: demoTrack, threshold: 0.6 }
);
demoSlides.forEach((slide) => slideObserver.observe(slide));

demoPrev.addEventListener("click", () => goToSlide(demoIndex - 1));
demoNext.addEventListener("click", () => goToSlide(demoIndex + 1));
demoDots.forEach((dot, n) => dot.addEventListener("click", () => goToSlide(n)));
demoTrack.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight") { e.preventDefault(); goToSlide(demoIndex + 1); }
  if (e.key === "ArrowLeft") { e.preventDefault(); goToSlide(demoIndex - 1); }
});
setDemoIndex(0);

const ua = navigator.userAgent || "";
const isIos = /iPad|iPhone|iPod/.test(ua);
const isAndroid = /android/i.test(ua);

const androidBtn = document.getElementById("dl-android");
const apkLink = document.getElementById("dl-apk");
const androidVersion = document.getElementById("dl-android-version");
const iosBtn = document.getElementById("dl-ios");
const dlMsg = document.getElementById("dlMsg");

const loadJson = (url) =>
  fetch(url, { cache: "no-store" }).then((res) => {
    if (!res.ok) throw new Error(res.status);
    return res.json();
  });

const release = document.getElementById("release");

const showRelease = (data) => {
  if (!data.version) return;
  document.getElementById("releaseVersion").textContent = `v${data.version}`;
  const date = new Date(data.releaseDate);
  const releaseDate = document.getElementById("releaseDate");
  if (Number.isNaN(date.getTime())) {
    releaseDate.parentElement.hidden = true;
  } else {
    releaseDate.dateTime = data.releaseDate;
    releaseDate.textContent = date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  }
  const list = document.getElementById("releaseList");
  (data.changelog || []).forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    list.append(li);
  });
  if (!list.children.length) list.previousElementSibling.hidden = true;
  release.hidden = false;
};

// Suivi des clics de telechargement (envoye a GA4 via GTM, seulement si le visiteur a accepte les cookies).
// placement : "hero" (bouton principal en haut de page) ou "final" (section #telecharger), pour
// mesurer l'effet du lien direct vers le store dans la section d'accueil (issue #555).
const trackDownload = (platform, source, version, placement = "final") => {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event: "download_app", platform, source: source || undefined, app_version: version || undefined, placement });
};
androidBtn.addEventListener("click", () => trackDownload("android", "play"));
apkLink.addEventListener("click", () => trackDownload("android", "apk", androidVersion.textContent.replace(/[()v]/g, "")));
iosBtn.addEventListener("click", () => trackDownload("ios", "testflight"));

// Sur téléphone, le bouton principal ouvre directement le store au lieu de faire défiler
// jusqu'en bas de page. Sur ordinateur, il garde le défilement vers #telecharger.
const heroCta = document.getElementById("hero-cta");
const pointHeroToStore = (btn, platform, source) => {
  heroCta.href = btn.href;
  heroCta.target = "_blank";
  heroCta.rel = "noopener";
  heroCta.addEventListener("click", () => trackDownload(platform, source, undefined, "hero"));
};

const apkData = loadJson("/apk/latest.json").catch(() => null);

// Android : lien d'inscription au test Google Play (dans le HTML) ; l'APK reste en secours.
const androidReady = apkData.then((data) => {
  if (data) showRelease(data);
  if (isIos) return false;
  androidBtn.hidden = false;
  if (data && data.downloadUrl) {
    apkLink.href = data.downloadUrl;
    if (data.version) androidVersion.textContent = `(v${data.version})`;
    apkLink.hidden = false;
  }
  return true;
});

const iosReady = isAndroid
  ? Promise.resolve(false)
  : loadJson("/api/testflight")
      .then((data) => {
        if (!data.url) return false;
        iosBtn.href = data.url;
        iosBtn.hidden = false;
        return true;
      })
      .catch(() => false);

Promise.all([androidReady, iosReady]).then(([android, ios]) => {
  if (isAndroid && android) pointHeroToStore(androidBtn, "android", "play");
  if (isIos && ios) pointHeroToStore(iosBtn, "ios", "testflight");
  if (isIos && ios) androidBtn.parentElement.append(iosBtn);
  if (android || ios) return;
  dlMsg.textContent = isIos
    ? "L'accès iPhone n'est pas encore ouvert. Il arrive bientôt, merci de votre patience."
    : "Le téléchargement n'est pas disponible pour le moment. Réessayez un peu plus tard.";
});
