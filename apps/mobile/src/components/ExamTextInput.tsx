// The text box for graded writing (Writing tests and the quick check's paragraph). It turns
// off everything that would hide the student's real level: suggestions, auto-correct,
// autofill, voice typing and pasting. Spelling mistakes stay the student's own.
import { useRef, useState } from "react";
import { Platform, TextInput } from "react-native";

import { cn } from "@/lib/utils";
import { useAppTheme } from "@/theme/useAppTheme";

/** A jump of more characters than this in one change is treated as a paste. */
const PASTE_JUMP = 40;

/** Holds the text and refuses pastes. `pasteBlocked` is true right after one was refused. */
export function useNoPasteText(initial = "") {
  const [value, setValue] = useState(initial);
  const [pasteBlocked, setPasteBlocked] = useState(false);
  const current = useRef(initial);
  function onChangeText(next: string) {
    if (next.length - current.current.length > PASTE_JUMP) {
      setPasteBlocked(true);
      return;
    }
    setPasteBlocked(false);
    current.current = next;
    setValue(next);
  }
  return { value, onChangeText, pasteBlocked };
}

export function ExamTextInput({
  value,
  onChangeText,
  placeholder,
  accessibilityLabel,
  className,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  accessibilityLabel: string;
  className?: string;
}) {
  const { colors } = useAppTheme();
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      multiline
      autoCorrect={false}
      spellCheck={false}
      autoComplete="off"
      importantForAutofill="no"
      // Gboard and most Android keyboards ignore autoCorrect={false} and still show
      // suggestions. The "visible password" keyboard is the reliable way to turn off
      // suggestions, auto-correct and voice typing.
      keyboardType={Platform.OS === "android" ? "visible-password" : "default"}
      // That keyboard shows a "done" key by default; these keep Enter as a new line.
      submitBehavior="newline"
      returnKeyType="none"
      autoCapitalize="sentences"
      contextMenuHidden
      textAlignVertical="top"
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
      accessibilityLabel={accessibilityLabel}
      className={cn("font-regular text-base leading-7 text-ink", className)}
    />
  );
}
