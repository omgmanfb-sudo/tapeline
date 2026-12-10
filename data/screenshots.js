// Upload, delete and show trade screenshots (kept in a private Supabase storage bucket).

import { cloud } from "./connection.js";
import { state } from "./state.js";
import { newId } from "../utils/trade-math.js";

export const imgURL = {};

/* screenshots live in a private storage bucket; pages show short-lived signed links */
export const canUpload = () => !!cloud();

export async function uploadImage(file) {
  const ext =
      (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png",
    path = `${state.uid}/${crypto.randomUUID ? crypto.randomUUID() : newId()}.${ext}`;
  const { error } = await state.sb.storage
    .from("screenshots")
    .upload(path, file, { contentType: file.type || "image/png", upsert: false });
  if (error) throw error;
  return path;
}

export async function deleteImage(path) {
  if (cloud()) await state.sb.storage.from("screenshots").remove([path]);
}

export async function resolveImgs() {
  if (!state.sb || !state.uid) return;
  const els = [...document.querySelectorAll("img[data-img]")].filter((i) => !i.getAttribute("src"));
  const need = [...new Set(els.map((i) => i.dataset.img).filter((p) => !imgURL[p]))];
  if (need.length) {
    const { data } = await state.sb.storage.from("screenshots").createSignedUrls(need, 3600);
    (data || []).forEach((d) => {
      if (d.signedUrl) imgURL[d.path] = d.signedUrl;
    });
  }
  els.forEach((i) => {
    const u = imgURL[i.dataset.img];
    if (u) i.src = u;
  });
}
