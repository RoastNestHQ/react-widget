import clsx from "clsx";
import { CLASS_NAMES } from "../../../../utils/classNames";
import { DEFAULT_FEEDBACK_CONFIG } from "../../defaults";
import useFeedbackContext from "../../hooks/useFeedbackContext";
import SquareSolidPointerIcon from "../../../../shared/icons/SquareSolidPointer";
import SquareDashPointerIcon from "../../../../shared/icons/SquareDashPointer";
import { pickIcon } from "../../../../shared/utils/icon";
import "./styles.css";

function WidgetTriggerButton() {
	const { active, customize, icons, toggleActive, triggerButtonHidden } = useFeedbackContext();
	if (triggerButtonHidden) return null;

	const options = customize?.triggerButton;
	const defaults = DEFAULT_FEEDBACK_CONFIG.triggerButton;
	const isIcon = (options?.mode ?? defaults?.mode) === "icon";
	const label = options?.label || defaults?.label;

	return (
		<button
			type="button"
			data-placement={options?.placement || defaults?.placement}
			className={clsx(CLASS_NAMES.feedback.triggerButton, CLASS_NAMES.global.avoidElement, options?.className)}
			onClick={toggleActive}
			data-active={active}
			data-mode={isIcon ? "icon" : undefined}
			aria-pressed={active}
			aria-label={label}
			data-roastnest-ignore="true"
		>
			{isIcon ? (
				active ? (
					pickIcon(icons?.triggerActive ?? icons?.trigger, <SquareSolidPointerIcon />)
				) : (
					pickIcon(icons?.trigger, <SquareDashPointerIcon />)
				)
			) : (
				<>
					<p>{label}</p>
					<span className={clsx("switch-btn", options?.switchButton?.className)} data-active={active}>
						<span className={clsx("circle", options?.switchButton?.thumb?.className)} />
					</span>
				</>
			)}
		</button>
	);
}

export default WidgetTriggerButton;
