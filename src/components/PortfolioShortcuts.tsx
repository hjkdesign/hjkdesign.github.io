"use client";

import { useEffect } from "react";

const developerToolsKeys = new Set(["c", "i", "j", "k"]);

export function PortfolioShortcuts() {
	useEffect(() => {
		function handleKeyDown(event: KeyboardEvent) {
			const key = event.key.toLowerCase();
			const windowsShortcut =
				event.ctrlKey && event.shiftKey && !event.altKey && !event.metaKey;
			const macShortcut =
				event.metaKey && event.altKey && !event.ctrlKey && !event.shiftKey;

			if (key === "f12" || (developerToolsKeys.has(key) && (windowsShortcut || macShortcut))) {
				event.preventDefault();
			}
		}

		window.addEventListener("keydown", handleKeyDown, true);
		return () => window.removeEventListener("keydown", handleKeyDown, true);
	}, []);

	return null;
}
