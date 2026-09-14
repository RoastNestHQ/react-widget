import React, { useMemo, useState } from "react";
import { valuesFor } from "../../core/resolveConfig";
import { RatingChangeHandler, useRovingRadioGroup } from "../../hooks/useRovingRadioGroup";
import { RatingIcons, ResolvedRatingConfig } from "../../types";

export interface RatingInputProps {
	config: ResolvedRatingConfig;
	value: number | null;
	onChange: RatingChangeHandler;
	disabled?: boolean;
	readOnly?: boolean;
	/** id of the visible question, used as the group's accessible name. */
	labelledBy?: string;
	/** Fallback accessible name when there's no visible question. */
	label?: string;
	icons?: RatingIcons;
}

export function RatingInput(props: RatingInputProps) {
	switch (props.config.variant) {
		case "range":
			return <RangeInput {...props} />;
		case "emotion":
			return <EmotionInput {...props} />;
		case "thumbs":
			return <ThumbsInput {...props} />;
		case "stars":
		default:
			return <StarInput {...props} />;
	}
}

function groupA11y({ labelledBy, label }: RatingInputProps) {
	return labelledBy ? { "aria-labelledby": labelledBy } : { "aria-label": label || "Rating" };
}

function EndLabels({ config }: { config: ResolvedRatingConfig }) {
	if (!config.labels?.low && !config.labels?.high) return null;
	return (
		<div className="rrn-rating-end-labels" aria-hidden="true">
			<span>{config.labels.low}</span>
			<span>{config.labels.high}</span>
		</div>
	);
}

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

const STAR_PATH =
	"M12 2.5l2.94 5.96 6.58.96-4.76 4.64 1.12 6.55L12 17.52l-5.88 3.09 1.12-6.55L2.48 9.42l6.58-.96L12 2.5z";

function StarInput(props: RatingInputProps) {
	const { config, value, onChange, disabled, readOnly, icons } = props;
	const values = useMemo(() => valuesFor(config), [config]);
	const [hover, setHover] = useState<number | null>(null);
	const { groupProps, getOptionProps } = useRovingRadioGroup({ values, value, onChange, disabled, readOnly });

	const max = config.scale.max;
	const shown = !readOnly && !disabled && hover !== null ? hover : value ?? 0;
	const stars = Array.from({ length: max }, (_, i) => i + 1);

	const label = (v: number) => `${v} ${v === 1 ? "star" : "stars"} of ${max}`;
	const customStar = props.icons?.star !== undefined && props.icons.star !== null;

	return (
		<div className="rrn-rating-stars-wrap">
			<div
				{...groupProps}
				{...groupA11y(props)}
				className="rrn-rating-stars"
				onMouseLeave={() => setHover(null)}
			>
				{stars.map((star) => {
					const fill = Math.max(0, Math.min(1, shown - (star - 1)));
					// Star 1 has no half option (the scale starts at 1).
					const halves = config.allowHalf && star > 1 ? [star - 0.5, star] : [star];

					return (
						<span
							key={star}
							className="rrn-rating-star"
							data-fill={fill === 1 ? "full" : fill > 0 ? "half" : "empty"}
							data-custom={customStar ? "true" : undefined}
						>
							{customStar ? (
								<span className="rrn-rating-star-empty rrn-rating-star-custom" aria-hidden="true">
									{icons!.star}
								</span>
							) : (
								<svg viewBox="0 0 24 24" aria-hidden="true" className="rrn-rating-star-empty">
									<path d={STAR_PATH} />
								</svg>
							)}
							<span className="rrn-rating-star-fill" style={{ width: `${fill * 100}%` }} aria-hidden="true">
								{customStar ? (
									<span className="rrn-rating-star-custom">{icons!.star}</span>
								) : (
									<svg viewBox="0 0 24 24">
										<path d={STAR_PATH} />
									</svg>
								)}
							</span>
							{halves.map((v) => (
								<button
									key={v}
									{...getOptionProps(v, label(v))}
									className="rrn-rating-star-hit"
									data-half={halves.length === 2 ? (v % 1 === 0 ? "right" : "left") : undefined}
									onMouseEnter={() => setHover(v)}
								/>
							))}
						</span>
					);
				})}
			</div>
			<EndLabels config={config} />
		</div>
	);
}

// ---------------------------------------------------------------------------
// Range (1–10)
// ---------------------------------------------------------------------------

function RangeInput(props: RatingInputProps) {
	const { config, value, onChange, disabled, readOnly } = props;
	const values = useMemo(() => valuesFor(config), [config]);
	const { groupProps, getOptionProps } = useRovingRadioGroup({ values, value, onChange, disabled, readOnly });

	const label = (v: number) => {
		let text = `${v} of ${config.scale.max}`;
		if (v === config.scale.min && config.labels?.low) text += `, ${config.labels.low}`;
		if (v === config.scale.max && config.labels?.high) text += `, ${config.labels.high}`;
		return text;
	};

	return (
		<div className="rrn-rating-range-wrap">
			<div {...groupProps} {...groupA11y(props)} className="rrn-rating-range">
				{values.map((v) => (
					<button key={v} {...getOptionProps(v, label(v))} className="rrn-rating-range-option">
						{v}
					</button>
				))}
			</div>
			<EndLabels config={config} />
		</div>
	);
}

// ---------------------------------------------------------------------------
// Emotion
// ---------------------------------------------------------------------------

function EmotionInput(props: RatingInputProps) {
	const { config, value, onChange, disabled, readOnly, icons } = props;
	const options = config.emotions ?? [];
	const values = useMemo(() => options.map((o) => o.value), [options]);
	const { groupProps, getOptionProps } = useRovingRadioGroup({ values, value, onChange, disabled, readOnly });

	return (
		<div {...groupProps} {...groupA11y(props)} className="rrn-rating-emotions" data-has-value={value !== null}>
			{options.map((option) => (
				<button key={option.value} {...getOptionProps(option.value, option.label)} className="rrn-rating-emotion">
					<span className="rrn-rating-emotion-emoji" aria-hidden="true">
						{icons?.emotions?.[option.value] ?? option.emoji}
					</span>
					<span className="rrn-rating-emotion-label" aria-hidden="true">
						{option.label}
					</span>
				</button>
			))}
		</div>
	);
}

// ---------------------------------------------------------------------------
// Thumbs
// ---------------------------------------------------------------------------

const THUMB_PATH =
	"M7 10v11H3.5A1.5 1.5 0 0 1 2 19.5v-8A1.5 1.5 0 0 1 3.5 10H7zm2 0l3.6-7.2a1.9 1.9 0 0 1 3.55 1.2L15.3 9H20a2 2 0 0 1 1.96 2.4l-1.6 8A2 2 0 0 1 18.4 21H9V10z";

// Thumbs up first: the positive option is the common case.
const THUMB_VALUES = [1, 0];

function ThumbsInput(props: RatingInputProps) {
	const { value, onChange, disabled, readOnly, icons } = props;
	const { groupProps, getOptionProps } = useRovingRadioGroup({ values: THUMB_VALUES, value, onChange, disabled, readOnly });

	const up = icons?.thumbUp ?? (
		<svg viewBox="0 0 24 24">
			<path d={THUMB_PATH} />
		</svg>
	);
	// Without a dedicated down icon, the up icon is flipped.
	const hasDown = icons?.thumbDown !== undefined && icons.thumbDown !== null;

	return (
		<div {...groupProps} {...groupA11y(props)} className="rrn-rating-thumbs">
			{THUMB_VALUES.map((v) => (
				<button
					key={v}
					{...getOptionProps(v, v === 1 ? "Thumbs up" : "Thumbs down")}
					className="rrn-rating-thumb"
					data-direction={v === 1 ? "up" : "down"}
					data-custom={(v === 1 ? icons?.thumbUp : hasDown ? icons?.thumbDown : icons?.thumbUp) != null ? "true" : undefined}
				>
					<span className="rrn-rating-thumb-icon" data-flip={v === 0 && !hasDown ? "true" : undefined} aria-hidden="true">
						{v === 1 || !hasDown ? up : icons!.thumbDown}
					</span>
				</button>
			))}
		</div>
	);
}
