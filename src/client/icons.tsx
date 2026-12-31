/**
 * DSH 0.4-compatible 16px check mark.
 *
 * DSH 0.3 shipped `IconCheckOutline16`; DSH 0.4's primitives package exports
 * size-agnostic icons such as `IconCheckOutlineRegular`, with the rendered
 * size passed as a prop. Keeping the compatibility wrapper in one place stops
 * a missing export from crashing the plugin card / settings row at render.
 */
import { IconCheckOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'

/** 16px check mark used by native-style toggles. */
export function CheckIcon16() {
  return <IconCheckOutlineRegular size={16} />
}
