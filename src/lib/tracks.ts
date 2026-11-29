// Derives everything the playlist layout shows (chapters, labels, page order) from data/works.

import imageSizes from "@/data/image-sizes.json";
import { type Category, categories, type Work, works } from "@/data/works";

export type Track = Work & {
	label: string; // title, or "랜딩페이지 01" when untitled
};

export type Chapter = Category & { tracks: Track[] };

// A category with no works yet is left out everywhere (menu, cover tags, its page).
export const chapters: Chapter[] = categories
	.map((c) => {
		const items = works.filter((w) => w.category === c.id);
		return {
			...c,
			tracks: items.map((w, j) => ({
				...w,
				label: w.title ?? `${c.kr} ${String(j + 1).padStart(2, "0")}`,
			})),
		};
	})
	.filter((c) => c.tracks.length > 0);

export const tracks: Track[] = chapters.flatMap((c) => c.tracks);
// Reading order of the site, page by page: cover → about → chapters → contact.
export const pageSeq = [
	{ href: "/", label: "Cover", short: "Cover" },
	{ href: "/about", label: "About", short: "About" },
	...chapters.map((c) => ({
		href: `/${c.id}`,
		label: c.en,
		short: c.short,
	})),
	{ href: "/contact", label: "Contact", short: "Contact" },
];

export const chapterOf = (t: Track) =>
	chapters.find((c) => c.id === t.category)!;
export const findTrack = (id: string) => tracks.find((t) => t.id === id);

// next/image does not add basePath to string paths, so prefix it here.
export const src = (name: string) =>
	`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/media/${name}`;
export const size = (name: string) =>
	(imageSizes as unknown as Record<string, [number, number, number[]?]>)[name] ?? [1200, 800];

// WebP display copies made by scripts/build-images.mjs (src() stays for share previews).
const stem = (name: string) => name.replace(/\.[^.]+$/, "");
/** List-card thumbnail, ≤800px wide. */
export const thumbSrc = (name: string) =>
	`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/media/t/${stem(name)}.webp`;
/** A work image as the pieces it was cut into (one piece unless it is very tall). */
export const pieces = (name: string) => {
	const [w, h, heights = [h]] = size(name);
	return heights.map((ph, i) => ({
		src: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/media/w/${stem(name)}-${i}.webp`,
		w,
		h: ph,
	}));
};
