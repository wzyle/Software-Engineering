// Preloaded into the API for Cypress runs only: stands in for the paid image store, so
// listings can be posted without Cloudinary keys. Every other request is left alone.
const realFetch = globalThis.fetch;
let photo = 0;

globalThis.fetch = async (input, init) => {
  const url = String(input?.url ?? input);
  if (!url.startsWith("https://api.cloudinary.com/")) return realFetch(input, init);
  photo += 1;
  const id = `e2e/photo-${photo}`;
  return Response.json({ public_id: id, secure_url: `https://res.cloudinary.com/${id}.png` });
};
