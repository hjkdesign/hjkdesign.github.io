import Link from "next/link";
import { chapterOf, size, thumbSrc, type Track } from "@/lib/tracks";
import { PortfolioImage } from "./PortfolioImage";
import s from "./ui.module.css";

export function Card({ track }: { track: Track }) {
	const [w, h] = size(track.thumb);
	return (
		<Link href={`/works/${track.id}`} className={s.card} data-portfolio-item="">
			<PortfolioImage
				className={s.thumb}
				src={thumbSrc(track.thumb)}
				width={w}
				height={h}
				alt={track.label}
			/>
			{/* Title + category, marked by a vertical bar on the left. */}
			<span className={s.cardCap}>
				<span className={s.cardTitle}>{track.label}</span>
				<span className={s.cardCode}>
					{chapterOf(track).en.toUpperCase()}
				</span>
			</span>
		</Link>
	);
}
