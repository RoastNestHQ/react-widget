import React, { useCallback, useRef } from "react";

export type RatingChangeHandler = (value: number, opts: { commit: boolean }) => void;

interface Options {
	values: number[];
	value: number | null;
	onChange: RatingChangeHandler;
	disabled?: boolean;
	readOnly?: boolean;
}

/**
 * WAI-ARIA radio group behaviour for rating options:
 * - one tab stop (the checked option, or the first when nothing is checked)
 * - Arrow keys move and select, wrapping at the ends; Home/End jump
 * - click / Enter / Space select with `commit: true`; arrow moves use
 *   `commit: false` so keyboard browsing never triggers an instant submit
 */
export function useRovingRadioGroup({ values, value, onChange, disabled, readOnly }: Options) {
	const refs = useRef(new Map<number, HTMLButtonElement | null>());
	const inert = disabled || readOnly;

	const focusValue = useCallback(
		(next: number) => {
			refs.current.get(next)?.focus();
			if (!inert) onChange(next, { commit: false });
		},
		[inert, onChange],
	);

	const onKeyDown = useCallback(
		(event: React.KeyboardEvent<HTMLButtonElement>, current: number) => {
			const index = values.indexOf(current);
			let nextIndex: number | null = null;

			switch (event.key) {
				case "ArrowRight":
				case "ArrowDown":
					nextIndex = (index + 1) % values.length;
					break;
				case "ArrowLeft":
				case "ArrowUp":
					nextIndex = (index - 1 + values.length) % values.length;
					break;
				case "Home":
					nextIndex = 0;
					break;
				case "End":
					nextIndex = values.length - 1;
					break;
			}

			if (nextIndex !== null) {
				event.preventDefault();
				focusValue(values[nextIndex]);
			}
		},
		[values, focusValue],
	);

	const tabStop = value !== null && values.includes(value) ? value : values[0];

	const getOptionProps = (optionValue: number, label: string) => ({
		ref: (el: HTMLButtonElement | null) => {
			refs.current.set(optionValue, el);
		},
		type: "button" as const,
		role: "radio",
		"aria-checked": value === optionValue,
		"aria-label": label,
		"aria-disabled": disabled || undefined,
		tabIndex: optionValue === tabStop ? 0 : -1,
		onKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>) => onKeyDown(e, optionValue),
		onClick: () => {
			if (!inert) onChange(optionValue, { commit: true });
		},
		"data-value": optionValue,
	});

	const groupProps = {
		role: "radiogroup",
		"aria-readonly": readOnly || undefined,
		"aria-disabled": disabled || undefined,
	};

	return { groupProps, getOptionProps };
}
