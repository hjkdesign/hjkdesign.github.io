import Image, { type ImageProps } from "next/image";

export function PortfolioImage({ alt, ...props }: ImageProps) {
	return (
		<Image
			{...props}
			alt={alt}
			draggable={false}
			data-portfolio-item=""
		/>
	);
}
