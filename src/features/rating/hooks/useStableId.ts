import React, { useRef } from "react";

let counter = 0;

// React.useId exists from 18; the package supports >=16.8. The branch is
// fixed for the lifetime of the app, so hook order never changes between renders.
const reactUseId: (() => string) | undefined = (React as unknown as { useId?: () => string }).useId;

export function useStableId(): string {
	if (reactUseId) {
		return `rrn-rating-${reactUseId().replace(/:/g, "")}`;
	}
	// eslint-disable-next-line react-hooks/rules-of-hooks
	const ref = useRef<string | null>(null);
	if (ref.current === null) ref.current = `rrn-rating-${++counter}`;
	return ref.current;
}
