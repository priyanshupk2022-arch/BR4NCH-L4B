const base = process.argv[2];
if (base === undefined || !/^https?:\/\/.+\/$/.test(base)) {
  console.error('Usage: npm run smoke:pages -- "<site URL with trailing slash>"');
  process.exit(2);
}

async function text(path) {
  const response = await fetch(new URL(path, base));
  if (!response.ok) throw new Error(`${path} returned HTTP ${String(response.status)}.`);
  return response.text();
}

const manifest = JSON.parse(await text("edition-manifest.json"));
const index = await text("index.html");
const offline = await text("offline/branchlab.html");
const stamp = `name="branchlab-build-id" content="${manifest.buildId}"`;
const failures = [];
if (!index.includes(stamp)) failures.push("index.html build ID does not match the manifest.");
if (!offline.includes(stamp)) failures.push("offline/branchlab.html build ID does not match the manifest.");
for (const file of manifest.files) {
  const response = await fetch(new URL(file.path, base));
  if (!response.ok) failures.push(`${file.path} returned HTTP ${String(response.status)}.`);
}
if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log(`smoke ok: ${base} build ${manifest.buildId}, ${String(manifest.files.length)} files.`);
