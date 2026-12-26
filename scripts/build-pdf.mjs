// Prints the built site's /print page to out/portfolio.pdf with headless Chrome.
// Runs after `next build`. Needs Google Chrome (preinstalled on GitHub's Ubuntu runners);
// set CHROME to use another binary.
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";

const OUT = path.resolve(import.meta.dirname, "..", "out");
const PDF = path.join(OUT, "portfolio.pdf");
const BASE = process.env.BASE_PATH ?? "";
const CHROME =
	process.env.CHROME ??
	(process.platform === "darwin"
		? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
		: "google-chrome");
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".woff2": "font/woff2" };

// Chrome re-encodes WebP losslessly in a PDF but keeps JPEG as is, so images are
// handed over as JPEG at the width the page asks for (?w=).
const failed = [];
const server = createServer(async (req, res) => {
	const url = new URL(req.url, "http://localhost");
	let file = path.join(OUT, decodeURIComponent(url.pathname.slice(BASE.length)));
	if (url.pathname.endsWith("/")) file = path.join(file, "index.html");
	try {
		const width = Number(url.searchParams.get("w"));
		const body = width
			? await sharp(file)
					.resize({ width, withoutEnlargement: true })
					.flatten({ background: "#fff" })
					.jpeg({ quality: 78, mozjpeg: true })
					.toBuffer()
			: await readFile(file);
		res.setHeader("Content-Type", width ? "image/jpeg" : (TYPES[path.extname(file)] ?? "application/octet-stream"));
		res.end(body);
	} catch (e) {
		if (!url.pathname.endsWith("/favicon.ico")) failed.push(`${url.pathname}: ${e.message}`);
		res.writeHead(404).end();
	}
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));

const profileDir = await mkdtemp(path.join(tmpdir(), "portfolio-pdf-"));
try {
	await promisify(execFile)(
		CHROME,
		[
			"--headless",
			"--disable-gpu",
			"--no-first-run",
			`--user-data-dir=${profileDir}`,
			"--no-pdf-header-footer",
			`--print-to-pdf=${PDF}`,
			`http://127.0.0.1:${server.address().port}${BASE}/print/`,
		],
		{ timeout: 5 * 60_000 },
	);
} finally {
	server.close();
	await rm(profileDir, { recursive: true, force: true, maxRetries: 5 });
}
if (failed.length) throw new Error(`portfolio.pdf is missing files:\n${failed.join("\n")}`);

await rm(path.join(OUT, "print"), { recursive: true }); // only needed for the PDF
console.log(`pdf: portfolio.pdf ${((await stat(PDF)).size / 1024 / 1024).toFixed(1)} MB`);
