// A ScrollView that keeps the focused text field above the keyboard. Android draws edge to
// edge from SDK 54 on, so the window no longer shrinks when the keyboard opens and a plain
// ScrollView leaves the lower fields hidden. This is react-native-keyboard-controller's
// KeyboardAwareScrollView, registered with NativeWind so className works like on ScrollView.
import { cssInterop } from "nativewind";
import type { ComponentProps, ComponentRef, Ref } from "react";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

cssInterop(KeyboardAwareScrollView, {
  className: "style",
  contentContainerClassName: "contentContainerStyle",
});

type Props = ComponentProps<typeof KeyboardAwareScrollView> & {
  className?: string;
  contentContainerClassName?: string;
  ref?: Ref<KeyboardScrollRef>;
};
export type KeyboardScrollRef = ComponentRef<typeof KeyboardAwareScrollView>;

/** Gap between the focused field and the top of the keyboard. */
const OFFSET = 24;

export function KeyboardScroll({ bottomOffset = OFFSET, ...props }: Props) {
  return <KeyboardAwareScrollView bottomOffset={bottomOffset} keyboardShouldPersistTaps="handled" {...props} />;
}
