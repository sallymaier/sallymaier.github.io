// Talks to the private photo storage. The page only uses window.familyStore.
{
const c = window.FAMILY_CONFIG, sb = supabase.createClient(c.url, c.key);
const ok = r => { if (r.error) throw r.error; return r.data };
// A retry after a lost reply finds the entry already saved, which counts as done.
const once = r => { if (r.error && !["23505", "409"].includes(String(r.error.code ?? r.error.statusCode)) && String(r.error.statusCode) !== "409") throw r.error };
const links = async (bucket, paths) => {
  const out = {};
  for (let i = 0; i < paths.length; i += 200)
    for (const x of ok(await sb.storage.from(bucket).createSignedUrls(paths.slice(i, i + 200), 21600)))
      if (x.signedUrl) out[x.path] = x.signedUrl;
  return out;
};
const all = async q => { // The storage returns at most 1,000 rows at a time.
  const rows = [];
  for (;;) { const d = ok(await q().range(rows.length, rows.length + 999)); rows.push(...d); if (d.length < 1000) return rows }
};
window.familyStore = {
  signedIn: async () => !!(await sb.auth.getSession()).data.session,
  signIn: async password => { ok(await sb.auth.signInWithPassword({ email: c.email, password })) },
  signOut: () => sb.auth.signOut({ scope: "local" }),
  photos: () => all(() => sb.from("photos").select("*").order("sort").order("id")),
  uploads: () => all(() => sb.from("uploads").select("id,created_at,author,original,preview,file_name,about,taken,people").order("created_at", { ascending: false }).order("id")),
  captions: () => all(() => sb.from("captions").select("id,created_at,photo_id,upload_id,author,body").order("created_at").order("id")),
  names: () => all(() => sb.from("face_names").select("id,created_at,photo_id,upload_id,face,x,y,author,name").order("created_at").order("id")),
  links,
  // Full-size photos live in Dropbox; this asks for a short-lived link to one.
  original: async (kind, ref) => {
    const { data } = await sb.auth.getSession(), r = await fetch(`${c.url}/functions/v1/dropbox-backup/file?kind=${kind}&ref=${encodeURIComponent(ref)}`, { headers: { apikey: c.key, Authorization: `Bearer ${data.session.access_token}` } });
    if (!r.ok) throw new Error("No link: " + r.status);
    return r.json();
  },
  putFile: async (path, blob, type) => { once(await sb.storage.from("family-uploads").upload(path, new Blob([blob], { type }), { contentType: type })) },
  addUpload: async row => { once(await sb.from("uploads").insert(row)) },
  addCaption: async row => { once(await sb.from("captions").insert(row)) },
  addName: async row => { once(await sb.from("face_names").insert(row)) },
  remove: async (kind, entry, key) => ok(await sb.rpc("remove_mine", { kind, entry, key })),
};
}
