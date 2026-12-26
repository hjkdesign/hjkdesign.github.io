// This inline script runs as the browser parses the head, before images render.
const protectionScript = `
	document.addEventListener("contextmenu", (event) => {
		if (event.target instanceof Element && event.target.closest("[data-portfolio-item]")) {
			event.preventDefault();
		}
	}, true);

	const developerToolsKeys = new Set(["c", "i", "j", "k"]);
	document.addEventListener("keydown", (event) => {
		const key = event.key.toLowerCase();
		const windowsShortcut =
			event.ctrlKey && event.shiftKey && !event.altKey && !event.metaKey;
		const macShortcut =
			event.metaKey && event.altKey && !event.ctrlKey && !event.shiftKey;

		if (key === "f12" || (developerToolsKeys.has(key) && (windowsShortcut || macShortcut))) {
			event.preventDefault();
		}
	}, true);
`;

export function PortfolioProtection() {
	return <script dangerouslySetInnerHTML={{ __html: protectionScript }} />;
}
