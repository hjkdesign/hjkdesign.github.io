"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { useEffect, useRef } from "react";
import type { CoverCat, CoverItem } from "@/lib/cover";
import s from "./orbit.module.css";

const TAU = Math.PI * 2;
const TILT = -0.18;
const PERSPECTIVE = 0.24;
const SAMPLES = 180;
const INITIAL_PHASE = 0.03;
const BASE_SPEED = 0.020;
const MOUSE_SPEED = 0.6 / TAU;
const MOUSE_TILT = 0.19;

function planetSize(id: string) {
	let hash = 2166136261;
	for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
	const size = 0.75 + ((hash >>> 0) / 0xffffffff) * 0.54;
	return Number((1 + (size - 1) * (size < 1 ? 1.85 : 1.65)).toFixed(6));
}

function project(angle: number) {
	const depth = Math.sin(angle);
	const zoom = 1 / (1 - PERSPECTIVE * depth);
	return {
		x: Math.cos(angle) * zoom,
		y: depth * zoom - PERSPECTIVE / (1 - PERSPECTIVE ** 2),
		depth,
	};
}

function scaleAt(depth: number) {
	return 0.53 + 0.63 * ((depth + 1) / 2) ** 1.25;
}

function opacityAt(depth: number) {
	return 0.29 + 0.71 * ((depth + 1) / 2) ** 0.83;
}

// Render a still orbit in the initial HTML, before the browser can measure the stage.
function stillPosition(offset: number, size: number) {
	const { x, y, depth } = project((offset + INITIAL_PHASE) * TAU);
	const c = Math.cos(TILT);
	const sin = Math.sin(TILT);
	return {
		"--x": `calc(50% + var(--orbit-rx) * ${x * c} + var(--orbit-ry) * ${-y * sin})`,
		"--y": `calc(52% + var(--orbit-rx) * ${x * sin} + var(--orbit-ry) * ${y * c})`,
		"--planet-size": size,
		"--sc": scaleAt(depth),
		"--op": opacityAt(depth),
		"--z": depth > 0 ? 3 : 1,
	} as CSSProperties;
}

function makeOrbit(width: number, height: number) {
	const radiusX = Math.min(width * 0.39, 620);
	const radiusY = width <= 760
		? Math.min(height * 0.18, width * 0.29)
		: Math.min(height * 0.24, radiusX * 0.32);
	const pointAt = (angle: number) => {
		const { x, y, depth } = project(angle);
		return { x: x * radiusX, y: y * radiusY, depth };
	};

	// Map progress to distance along the projected ellipse, leaving wider gaps in front.
	const distances = [0];
	let previous = pointAt(0);
	for (let step = 1; step <= SAMPLES; step++) {
		const point = pointAt((step / SAMPLES) * TAU);
		const segment = Math.hypot(point.x - previous.x, point.y - previous.y);
		const density = 1 - 0.22 * (point.depth + previous.depth) / 2;
		distances.push(distances[step - 1] + segment * density);
		previous = point;
	}
	return (progress: number) => {
		const target = ((progress % 1 + 1) % 1) * distances[SAMPLES];
		let low = 0;
		let high = SAMPLES;
		while (high - low > 1) {
			const mid = (low + high) >> 1;
			if (distances[mid] <= target) low = mid;
			else high = mid;
		}
		const fraction = (target - distances[low]) / (distances[high] - distances[low]);
		return pointAt(((low + fraction) / SAMPLES) * TAU);
	};
}

const starLayers = (() => {
	let seed = 42;
	const random = () => {
		seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
		return seed / 2 ** 32;
	};
	return [96, 44].map((count, layer) => Array.from({ length: count }, () => {
		const left = `${(random() * 100).toFixed(2)}%`;
		const top = `${(random() * 100).toFixed(2)}%`;
		const size = (layer === 0 ? 0.85 + random() * 0.65 : 1.25 + random() * 0.95).toFixed(2);
		const opacity = ((layer === 0 ? 0.38 : 0.58) + random() * 0.38).toFixed(2);
		return { left, top, width: `${size}px`, height: `${size}px`, opacity };
	}));
})();

export function Orbit({ items, cats }: { items: CoverItem[]; cats: CoverCat[] }) {
	const stage = useRef<HTMLDivElement>(null);
	const cap = useRef<HTMLSpanElement>(null);

	useEffect(() => {
		const el = stage.current;
		if (!el || !cap.current) return;
		const label = cap.current;

		const planets = [...el.querySelectorAll<HTMLAnchorElement>("[data-orbit-offset]")].map(element => ({
			element,
			offset: Number(element.dataset.orbitOffset),
			size: Number(element.style.getPropertyValue("--planet-size")),
		}));
		const motion = matchMedia("(prefers-reduced-motion: reduce)");
		const listeners = new AbortController();
		const { signal } = listeners;
		let frame = 0;
		let phase = INITIAL_PHASE;
		let last = performance.now();
		let width = el.clientWidth;
		let height = el.clientHeight;
		let at = makeOrbit(width, height);
		let tilt = 0;
		let targetTilt = 0;
		let speed = BASE_SPEED;
		let targetSpeed = BASE_SPEED;
		let hover: HTMLAnchorElement | null = null;
		let focus: HTMLAnchorElement | null = null;

		function draw(time: number) {
			frame = 0;
			const selected = hover ?? focus;
			const elapsed = Math.min((time - last) / 1000, 0.05);
			last = time;
			if (!selected && !motion.matches) {
				const ease = 1 - Math.exp(-4 * elapsed);
				tilt += (targetTilt - tilt) * ease;
				speed += (targetSpeed - speed) * ease;
				phase += elapsed * speed;
			}

			const angle = TILT + (motion.matches ? 0 : tilt);
			const c = Math.cos(angle);
			const sin = Math.sin(angle);
			const positions = planets.map(planet => {
				const { x, y, depth } = at(planet.offset + phase);
				return {
					...planet,
					x: width * 0.5 + x * c - y * sin,
					y: height * 0.52 + x * sin + y * c,
					depth,
					scale: scaleAt(depth),
				};
			});
			const lit = new Set(positions.filter(planet => planet.depth > 0.18)
				.sort((a, b) => b.size * b.scale - a.size * a.scale).slice(0, 3));

			for (const planet of positions) {
				const { element, x, y, depth } = planet;
				const active = element === selected;
				const scale = active ? 1.1 : planet.scale;
				const light = lit.has(planet) ? Math.min(1, (depth - 0.18) / 0.33) : 0;
				element.style.setProperty("--atmosphere", String(light));
				element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale})`;
				element.style.opacity = active ? "1" : String(opacityAt(depth));
				element.style.zIndex = active ? "5" : depth > 0 ? "3" : "1";
				if (active) {
					label.style.left = `${Math.max(72, Math.min(width - 72, x))}px`;
					label.style.top = `${y + element.offsetHeight * scale / 2 + 7}px`;
				}
			}
			if (!motion.matches && !selected) frame = requestAnimationFrame(draw);
		}

		function refresh() {
			cancelAnimationFrame(frame);
			last = performance.now();
			draw(last);
		}

		function showLabel() {
			const selected = hover ?? focus;
			label.textContent = selected?.getAttribute("aria-label") ?? "";
			label.hidden = !selected;
			refresh();
		}

		for (const { element } of planets) {
			element.addEventListener("pointerenter", event => {
				if (event.pointerType === "mouse") {
					hover = element;
					showLabel();
				}
			}, { signal });
			element.addEventListener("pointerleave", () => {
				hover = null;
				showLabel();
			}, { signal });
			element.addEventListener("focus", () => {
				focus = element;
				showLabel();
			}, { signal });
			element.addEventListener("blur", () => {
				focus = null;
				showLabel();
			}, { signal });
		}

		el.addEventListener("pointermove", event => {
			if (event.pointerType !== "mouse" || motion.matches) return;
			const rect = el.getBoundingClientRect();
			targetSpeed = BASE_SPEED + (((event.clientX - rect.left) / rect.width) * 2 - 1) * MOUSE_SPEED;
			targetTilt = (((event.clientY - rect.top) / rect.height) * 2 - 1) * MOUSE_TILT;
		}, { signal });
		el.addEventListener("pointerleave", event => {
			if (event.pointerType !== "mouse") return;
			targetSpeed = BASE_SPEED;
			targetTilt = 0;
		}, { signal });

		const observer = new ResizeObserver(() => {
			width = el.clientWidth;
			height = el.clientHeight;
			at = makeOrbit(width, height);
			refresh();
		});
		observer.observe(el);
		motion.addEventListener("change", refresh, { signal });
		el.classList.add(s.live);
		refresh();

		return () => {
			cancelAnimationFrame(frame);
			observer.disconnect();
			listeners.abort();
		};
	}, [items]);

	return (
		<div ref={stage} className={s.stage}>
			<div className={s.stars} aria-hidden>
				{starLayers.map((stars, layer) => (
					<div key={layer} className={`${s.starLayer} ${layer === 1 ? s.nearStars : ""}`}>
						{stars.map((style, index) => <i key={index} style={style} />)}
					</div>
				))}
			</div>
			<h1 className={s.title}>Portfolio</h1>
			{items.map((item, index) => {
				const offset = (index + Math.sin(index * 12.9898) * 0.22) / items.length;
				const size = planetSize(item.id);
				return (
					<Link
						key={item.id}
						href={item.href}
						aria-label={item.label}
						data-orbit-offset={offset}
						data-portfolio-item=""
						className={s.item}
						style={stillPosition(offset, size)}
						draggable={false}
					/>
				);
			})}
			{cats.map((c, i) => (
				<Link
					key={c.href}
					href={c.href}
					className={`${s.pill} ${s[`p${i}`]}`}
					draggable={false}
				>
					{c.label}<sup>{c.n}</sup>
				</Link>
			))}
			<span ref={cap} className={s.cap} aria-hidden hidden />
		</div>
	);
}
