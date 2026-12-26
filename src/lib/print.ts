// Page layout for the portfolio PDF (/print → out/portfolio.pdf, see scripts/build-pdf.mjs).
// Every page is 1600×900 with a 60/50px margin and a four-column grid; a work's first page
// gives column one to its title and facts.

import path from "node:path";
import sharp from "sharp";
import { pieces, size, src, type Track } from "@/lib/tracks";

const COL = 340;
const GAP = 40;
const HEIGHT = 800;
const SLACK = 140; // how far up a column may end early to avoid cutting through text
const IMG_GAP = 20;
const MIN_AREA = 340 * 340; // smallest an image may get before it moves to the next page

type Img = { src: string; w: number; h: number };
type Placed = Img & { top: number };
export type PrintPage =
	| { kind: "strip"; columns: { h: number; parts: Placed[] }[] }
	| { kind: "grid"; rows: Img[][] };

// ?w= asks build-pdf.mjs for a copy at twice the printed size; other servers ignore it.
const sized = (url: string, w: number) => `${url}?w=${Math.round(w * 2)}`;

/** How much detail each printed row of the strip has (0 = flat), to find clean places to cut. */
async function busyRows(parts: Placed[]) {
	const W = 170;
	const rows = await Promise.all(
		parts.map(async (p) => {
			const height = Math.round(p.top + p.h) - Math.round(p.top);
			const px = await sharp(path.join(process.cwd(), "public/media/w", path.basename(p.src)))
				.flatten({ background: "#fff" })
				.resize(W, height, { fit: "fill" })
				.greyscale()
				.raw()
				.toBuffer();
			return Array.from({ length: height }, (_, y) => {
				let sum = 0;
				for (let x = 1; x < W; x++) sum += Math.abs(px[y * W + x] - px[y * W + x - 1]);
				return sum;
			});
		}),
	);
	return rows.flat();
}

/** Column breaks: the flattest row in the last SLACK px of each column. */
function breaks(busy: number[]) {
	const cuts = [0];
	while (busy.length - cuts[cuts.length - 1] > HEIGHT) {
		const end = cuts[cuts.length - 1] + HEIGHT;
		let cut = end;
		for (let y = end; y > end - SLACK; y--) if (busy[y] < busy[cut]) cut = y;
		cuts.push(cut);
	}
	return [...cuts, busy.length];
}

/** Landing pages: one long strip that flows down the columns like text. */
async function strip(t: Track): Promise<PrintPage[]> {
	const layout = async (w: number) => {
		let y = 0;
		const parts = t.images.flatMap(pieces).map((p) => {
			const h = (p.h * w) / p.w;
			const part = { src: p.src, w, h, top: y };
			y += h;
			return part;
		});
		const cuts = breaks(await busyRows(parts));
		return { parts, cuts, pages: Math.ceil(cuts.length / 4) }; // columns + the title column
	};
	// Slightly narrower columns when that saves a nearly empty last page.
	const options = await Promise.all([COL, 325, 310, 295].map(layout));
	const fewest = Math.min(...options.map((o) => o.pages));
	const { parts, cuts } = options.find((o) => o.pages === fewest)!;

	const columns = cuts.slice(1).map((end, i) => ({
		h: end - cuts[i],
		parts: parts
			.filter((p) => p.top < end && p.top + p.h > cuts[i])
			.map((p) => ({ ...p, src: sized(p.src, p.w), top: p.top - cuts[i] })),
	}));
	const pages: PrintPage[] = [{ kind: "strip", columns: columns.splice(0, 3) }];
	while (columns.length) pages.push({ kind: "strip", columns: columns.splice(0, 4) });
	return pages;
}

/** Splits images into the row count that shows them largest inside width × HEIGHT. */
function fit(names: string[], width: number) {
	let best = { rows: [] as Img[][], area: 0 };
	for (let r = 1; r <= Math.min(3, names.length); r++) {
		const per = Math.ceil(names.length / r);
		const rows = Array.from({ length: r }, (_, i) =>
			names.slice(i * per, (i + 1) * per).map((n) => ({ n, ratio: size(n)[0] / size(n)[1] })),
		).filter((row) => row.length);
		const h = Math.min(
			(HEIGHT - IMG_GAP * (rows.length - 1)) / rows.length,
			...rows.map(
				(row) => (width - IMG_GAP * (row.length - 1)) / row.reduce((a, x) => a + x.ratio, 0),
			),
		);
		const area = Math.min(...rows.flat().map((x) => h * h * x.ratio));
		if (area > best.area)
			best = {
				area,
				rows: rows.map((row) =>
					row.map((x) => ({
						src: sized(src(x.n), h * x.ratio),
						w: h * x.ratio,
						h,
					})),
				),
			};
	}
	return best;
}

/** Everything else: as many whole images per page as stay large enough. */
function grid(t: Track): PrintPage[] {
	const pages: PrintPage[] = [];
	let rest = t.images;
	while (rest.length) {
		const width = pages.length ? COL * 4 + GAP * 3 : COL * 3 + GAP * 2;
		let n = 1;
		while (n < rest.length && fit(rest.slice(0, n + 1), width).area >= MIN_AREA) n++;
		// Squeeze in a single leftover rather than give it a page of its own.
		if (rest.length === n + 1 && fit(rest, width).area >= MIN_AREA * 0.6) n++;
		pages.push({ kind: "grid", rows: fit(rest.slice(0, n), width).rows });
		rest = rest.slice(n);
	}
	return pages;
}

export const printPages = async (t: Track) => (t.category === "landing" ? strip(t) : grid(t));
