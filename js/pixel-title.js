import { GLYPHS } from "./pixel-font.js";

// Pixel-lettered headings. Each word becomes an inline, aria-hidden image drawn from the original pixel font
// (js/pixel-font.js) and coloured by CSS through a mask, so day and night themes can recolour it.
// The heading keeps its real text in a visually hidden span for screen readers, search and copy.
// Words wrap like normal text. If any character has no glyph, the plain text heading stays.

const ROWS = 9;

function wordMask(word) {
  const glyphs = [...word].map((char) => GLYPHS[char]);
  if (glyphs.some((glyph) => !glyph)) return null;
  const width = glyphs.reduce((sum, glyph) => sum + glyph[0].length, 0) + glyphs.length - 1;
  const cells = [];
  let offset = 0;
  glyphs.forEach((glyph) => {
    glyph.forEach((row, y) => [...row].forEach((bit, x) => {
      if (bit === "#") cells.push(`M${offset + x} ${y}h1v1h-1z`);
    }));
    offset += glyph[0].length + 1;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${ROWS}" shape-rendering="crispEdges"><path d="${cells.join("")}"/></svg>`;
  return { url: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, width };
}

function render(heading, documentRef) {
  const text = (heading.dataset.pixelText = heading.textContent.trim());
  const words = text.split(/\s+/).filter(Boolean);
  const masks = words.map(wordMask);
  if (!words.length || masks.some((mask) => !mask)) {
    heading.classList.remove("pixel-heading");
    return;
  }
  const hidden = documentRef.createElement("span");
  hidden.className = "visually-hidden";
  hidden.textContent = text;
  const art = documentRef.createElement("span");
  art.className = "pixel-words";
  art.setAttribute("aria-hidden", "true");
  masks.forEach((mask) => {
    const word = documentRef.createElement("span");
    word.className = "pixel-word";
    const ink = documentRef.createElement("span");
    ink.className = "pixel-ink";
    word.style.setProperty("--cells", String(mask.width));
    ink.style.setProperty("-webkit-mask-image", mask.url);
    ink.style.setProperty("mask-image", mask.url);
    word.append(ink);
    art.append(word);
  });
  heading.replaceChildren(hidden, art);
  heading.classList.add("pixel-heading");
}

export function initializePixelHeadings(headings, documentRef = document) {
  headings.filter(Boolean).forEach((heading) => {
    const observer = new MutationObserver(() => {
      // A language switch rewrites the heading's text; draw it again (but not for our own re-render).
      if (heading.textContent.trim() === heading.dataset.pixelText && heading.querySelector(".pixel-words")) return;
      observer.disconnect();
      render(heading, documentRef);
      observer.observe(heading, { childList: true, characterData: true, subtree: true });
    });
    render(heading, documentRef);
    observer.observe(heading, { childList: true, characterData: true, subtree: true });
  });
}
