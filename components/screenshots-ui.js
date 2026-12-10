// Screenshot thumbnails in the trade form, and the full-size viewer.

import { toast } from "./toast.js";
import { canUpload, imgURL, resolveImgs, uploadImage } from "../data/screenshots.js";
import { state } from "../data/state.js";
import { $, esc } from "../utils/dom.js";

export function thumbsHTML(e, ro) {
  const imgs = (e.images || [])
    .map(
      (id) =>
        `<span class="th"><img data-img="${esc(id)}" alt="Trade screenshot" data-lb="${esc(id)}">${ro ? "" : `<button type="button" data-act="rm-img" data-img="${esc(id)}" aria-label="Remove screenshot">×</button>`}</span>`,
    )
    .join("");
  const add = ro
    ? ""
    : canUpload()
      ? `<label class="btn" for="f-img">+ Add screenshot</label><input id="f-img" type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple hidden>`
      : '<p class="note" style="margin:0">Sign in to sync (Import and settings) to add screenshots.</p>';
  return (
    (imgs ? `<div class="thumbs">${imgs}</div>` : "") +
    add +
    (ro && !imgs ? '<p class="note" style="margin:0">None.</p>' : "")
  );
}

async function addImages(files) {
  for (const f of files) {
    if (f.size > 20 * 1024 * 1024) {
      toast("That image is over 20 MB");
      continue;
    }
    const st = $("#thumbs");
    if (st) st.insertAdjacentHTML("beforeend", '<p class="note" id="upl">Uploading…</p>');
    try {
      const path = await uploadImage(f);
      if (state.editing) {
        state.editing.images.push(path);
      }
    } catch (err) {
      toast(
        err && err.code === "quota_or_state"
          ? "Screenshot storage is full"
          : err && err.code === "unsupported_type"
            ? "Use a PNG, JPEG, GIF or WebP image"
            : "Upload failed. Try again.",
      );
    }
    if (state.editing && $("#thumbs")) {
      $("#thumbs").innerHTML = thumbsHTML(state.editing, false);
      resolveImgs();
    }
  }
}

export function onScreenshotPick(t) {
  if (t.id === "f-img" && t.files.length) {
    addImages([...t.files]);
  }
}

export function lightboxClick(e) {
  const lbi = e.target.closest("[data-lb]");
  if (lbi) {
    $("#lbImg").src = imgURL[lbi.dataset.lb] || "";
    $("#lb").classList.add("open");
    return true;
  }
  if (e.target.closest("#lb")) {
    $("#lb").classList.remove("open");
    return true;
  }
  return false;
}
