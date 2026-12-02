// ==========================================================
// PORTFOLIO - main.js  (Step 5: + scroll animation, + copy email)
// ==========================================================

// 1) Mobile menu: open/close with the hamburger button
const toggle = document.getElementById("navToggle");
const links = document.getElementById("navLinks");

toggle.addEventListener("click", () => {
  const isOpen = links.classList.toggle("is-open");
  toggle.setAttribute("aria-expanded", String(isOpen));
});

// Close the menu after tapping a link
links.querySelectorAll("a").forEach((a) => {
  a.addEventListener("click", () => {
    links.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
  });
});

// 2) Highlight the navbar link of the section you are viewing
const sections = document.querySelectorAll("main section[id]");
const navObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        links.querySelectorAll("a").forEach((a) => {
          a.classList.toggle("is-active", a.getAttribute("href") === "#" + entry.target.id);
        });
      }
    });
  },
  { rootMargin: "-40% 0px -55% 0px" } // triggers when a section is near the middle of the screen
);
sections.forEach((s) => navObserver.observe(s));

// 3) Footer year updates itself
document.getElementById("year").textContent = new Date().getFullYear();

// 4) Scroll animation: add "is-visible" the first time an element comes into view
const revealItems = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target); // animate only once
        }
      });
    },
    { threshold: 0.1, rootMargin: "0px 0px -8% 0px" }
  );
  revealItems.forEach((el) => revealObserver.observe(el));
} else {
  revealItems.forEach((el) => el.classList.add("is-visible")); // very old browsers: just show everything
}

// 5) Copy email button
const copyBtn = document.getElementById("copyEmail");
const copyStatus = document.getElementById("copyStatus");
const emailText = document.getElementById("emailAddress").textContent.trim();
let statusTimer;

function showStatus(message) {
  copyStatus.textContent = message;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { copyStatus.textContent = ""; }, 2500);
}

// Backup method for browsers that block the modern clipboard feature
function copyWithFallback(text) {
  const box = document.createElement("textarea");
  box.value = text;
  box.style.position = "fixed";
  box.style.opacity = "0";
  document.body.appendChild(box);
  box.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
  document.body.removeChild(box);
  return ok;
}

copyBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(emailText);
    showStatus("Email copied to clipboard");
  } catch (err) {
    showStatus(copyWithFallback(emailText) ? "Email copied to clipboard" : "Could not copy. Please select the address and copy it.");
  }
});