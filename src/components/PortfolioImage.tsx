"use client";

import Image, { type ImageProps } from "next/image";

export function PortfolioImage({ alt, ...props }: ImageProps) {
	return (
		<Image
			{...props}
			alt={alt}
			draggable={false}
			onContextMenu={(event) => event.preventDefault()}
		/>
	);
}
