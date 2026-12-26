import type { Metadata } from "next";
import { PortfolioImage } from "@/components/PortfolioImage";
import { profile } from "@/data/profile";
import type { WorkInfo } from "@/data/works";
import { type PrintPage, printPages } from "@/lib/print";
import { chapterOf, chapters, type Track } from "@/lib/tracks";
import s from "./print.module.css";

// The whole site as fixed-size pages. scripts/build-pdf.mjs prints this route to
// portfolio.pdf after `next build` and then removes it from the published site.
export const metadata: Metadata = {
	title: `${profile.nameKr} Portfolio`,
	robots: { index: false },
};

export default function PrintRoute() {
	return (
		<main className={s.doc}>
			<section className={`${s.page} ${s.cover}`}>
				<h1 className={s.script}>Portfolio</h1>
				<p className={s.role}>{profile.role}</p>
				<p className={s.name}>
					{profile.nameKr} {profile.nameEn}
				</p>
			</section>

			<section className={`${s.page} ${s.about}`}>
				<h2 className={s.script}>Visual Designer</h2>
				<div className={s.aboutBody}>
					<div>
						<p className={s.intro}>{profile.intro}</p>
						<p className={s.bio}>{profile.bio}</p>
					</div>
					<dl>
						{profile.credits.map((c) => (
							<div key={c.label}>
								<dt>{c.label}</dt>
								<dd>{c.value}</dd>
							</div>
						))}
					</dl>
				</div>
			</section>

			{chapters.map((c, i) => [
				<section key={c.id} className={`${s.page} ${s.divider}`}>
					<p className={s.no}>{String(i + 1).padStart(2, "0")}</p>
					<h2>{c.en}</h2>
					<ol>
						{c.tracks.map((t) => (
							<li key={t.id}>
								<a href={`#${t.id}`}>{t.label}</a>
							</li>
						))}
					</ol>
				</section>,
				...c.tracks.map((t) => <WorkPages key={t.id} t={t} />),
			])}

			<section className={`${s.page} ${s.contact}`}>
				<h2 className={s.script}>Let&apos;s work together</h2>
				<p>
					<a href={`mailto:${profile.email}`}>{profile.email}</a>
					<br />
					<a href={`tel:${profile.phone}`}>{profile.phone}</a>
				</p>
			</section>
		</main>
	);
}

async function WorkPages({ t }: { t: Track }) {
	return (await printPages(t)).map((page, i) => (
		<section key={i} id={i ? undefined : t.id} className={`${s.page} ${s.work}`}>
			{i === 0 && (
				<header>
					<p className={s.label}>{chapterOf(t).en}</p>
					<h3>{t.label}</h3>
					<Facts info={t.info} />
				</header>
			)}
			<Images page={page} alt={t.label} />
		</section>
	));
}

function Images({ page, alt }: { page: PrintPage; alt: string }) {
	if (page.kind === "strip")
		return page.columns.map((col, i) => (
			<div key={i} className={s.column} style={{ height: col.h }}>
				{col.parts.map((p) => (
					<PortfolioImage
						key={p.src}
						src={p.src}
						width={p.w}
						height={Math.ceil(p.h)}
						style={{ top: p.top, width: p.w, height: p.h }}
						alt={alt}
						loading="eager"
					/>
				))}
			</div>
		));
	return (
		<div className={s.rows}>
			{page.rows.map((row, i) => (
				<div key={i}>
					{row.map((p) => (
						<PortfolioImage
							key={p.src}
							src={p.src}
							width={Math.round(p.w)}
							height={Math.round(p.h)}
							alt={alt}
							loading="eager"
						/>
					))}
				</div>
			))}
		</div>
	);
}

function Facts({ info }: { info: WorkInfo }) {
	const facts = [
		["Brand", info.brand],
		["Period", info.period],
		["Contribution", info.contribution != null && `${info.contribution}%`],
		["Media", info.media.join(", ")],
		["Role", info.role.join(", ")],
		["Tools", info.tools.join(", ")],
		["Overview", info.summary],
	].filter(([, v]) => v);
	return (
		<dl>
			{facts.map(([k, v]) => (
				<div key={String(k)}>
					<dt className={s.label}>{k}</dt>
					<dd>{v}</dd>
				</div>
			))}
		</dl>
	);
}
