import React, { useEffect, useRef } from "react";
import clsx from "clsx";
import Textarea from "../../../../shared/components/Textarea";
import { DEFAULT_TEXT } from "../../defaults";
import { useStableId } from "../../hooks/useStableId";
import { RatingIcons, RatingLayout, RatingSize, RatingState } from "../../types";
import { RatingInput } from "../inputs";
import "./styles.css";

interface RatingCardProps {
	state: RatingState;
	layout: RatingLayout;
	size: RatingSize;
	className?: string;
	style?: React.CSSProperties;
	/** The popup shows the question as its dialog title. */
	titleId?: string;
	/** Focus the input on mount (popup). */
	autoFocus?: boolean;
	icons?: RatingIcons;
}

export function RatingCard({ state, layout, size, className, style, titleId, autoFocus, icons }: RatingCardProps) {
	const { config, value, comment, status, error, showComment, isLow, canSubmit } = state;
	const baseId = useStableId();
	const inputRowRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (!autoFocus) return;
		inputRowRef.current?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')?.focus();
		// Only on mount: re-focusing after every render would steal focus from the comment box.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);
	const questionId = titleId ?? `${baseId}-q`;
	const commentId = `${baseId}-comment`;
	const counterId = `${baseId}-counter`;

	const isCompact = layout === "compact";
	const isSuccess = status === "success";
	const isSubmitting = status === "submitting";
	const instant = isCompact && config.comment.mode === "never";

	// Full layout always has a heading; compact only shows one when configured.
	const question = config.question ?? (isCompact ? undefined : DEFAULT_TEXT.question);

	const placeholder =
		isLow && config.comment.mode !== "always"
			? config.comment.lowPlaceholder || DEFAULT_TEXT.lowPlaceholder
			: config.comment.placeholder || DEFAULT_TEXT.placeholder;

	// Compact ratings only reveal the buttons once there's something to send.
	const showActions = !isSuccess && !instant && (!isCompact || value !== null);
	const showSkip = showComment && !config.comment.required && value !== null;

	return (
		<div
			className={clsx("rrn-rating", className)}
			style={style}
			data-layout={layout}
			data-size={size}
			data-variant={config.variant}
			data-status={status}
		>
			{question && (
				<p id={questionId} className="rrn-rating-question">
					{question}
				</p>
			)}
			{config.description && !isCompact && <p className="rrn-rating-description">{config.description}</p>}

			<div className="rrn-rating-input-row" ref={inputRowRef}>
				<RatingInput
					config={config}
					value={value}
					onChange={state.setValue}
					disabled={isSubmitting}
					readOnly={isSuccess}
					labelledBy={question ? questionId : undefined}
					label={`Rate ${config.ratingKey}`}
					icons={icons}
				/>
				{isCompact && isSuccess && (
					<span className="rrn-rating-inline-thanks" aria-hidden="true">
						Thanks!
					</span>
				)}
			</div>

			{showComment && (
				<div className="rrn-rating-comment">
					<Textarea
						id={commentId}
						name="rating-comment"
						value={comment}
						onChange={(e) => state.setComment(e.target.value)}
						placeholder={placeholder}
						required={config.comment.required}
						disabled={isSubmitting}
						maxLength={config.comment.maxLength}
						minRows={2}
						maxHeight={160}
						aria-label={placeholder}
						aria-describedby={counterId}
					/>
					<span id={counterId} className="rrn-rating-counter">
						{comment.length}/{config.comment.maxLength}
					</span>
				</div>
			)}

			{error && (
				<p role="alert" className="rrn-rating-error">
					{error}
				</p>
			)}

			{showActions && (
				<div className="rrn-rating-actions">
					{showSkip && (
						<button
							type="button"
							className="rrn-rating-btn rrn-rating-btn-ghost"
							disabled={isSubmitting}
							onClick={() => state.submit({ skipComment: true })}
						>
							{config.skipLabel || DEFAULT_TEXT.skipLabel}
						</button>
					)}
					<button
						type="button"
						className="rrn-rating-btn rrn-rating-btn-primary"
						disabled={!canSubmit}
						aria-busy={isSubmitting || undefined}
						onClick={() => state.submit()}
					>
						{isSubmitting ? "Sending…" : config.submitLabel || DEFAULT_TEXT.submitLabel}
					</button>
				</div>
			)}

			{/* Always mounted so screen readers announce the change. */}
			<p className={clsx("rrn-rating-success", isCompact && "rrn-rating-visually-hidden")} aria-live="polite">
				{isSuccess ? config.successMessage || DEFAULT_TEXT.successMessage : ""}
			</p>
		</div>
	);
}

