import React, { createContext, forwardRef, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  InputAccessoryView, Keyboard, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, ScrollViewProps, Text, TextInput as NativeInput, TextInputProps, View,
} from "react-native";

type Form = {
  fields: Set<NativeInput>;
  reveal: (field: NativeInput) => void;
};
const Context = createContext<Form | null>(null);

export function KeyboardFrame({children, style}: React.ComponentProps<typeof KeyboardAvoidingView>) {
  return <KeyboardAvoidingView style={style ?? {flex: 1}}
    behavior={Platform.OS === "ios" ? "padding" : undefined}>{children}</KeyboardAvoidingView>;
}

// Measure the actual viewport after resizing, including bottom sheets and split keyboards.
export function scrollDelta(top: number, bottom: number, y: number, height: number) {
  if (bottom <= top) return 0;
  if (y < top || height > bottom - top) return y - top;
  return Math.max(0, y + height - bottom);
}

export function FormScroll({children, onLayout, onScroll, ...props}: ScrollViewProps) {
  const scroll = useRef<ScrollView>(null);
  const offset = useRef(0);
  const form = useMemo<Form>(() => ({
    fields: new Set(),
    reveal(field) {
      requestAnimationFrame(() => {
        const view = scroll.current;
        if (!view || !field.isFocused()) return;
        view.getNativeScrollRef()?.measureInWindow((_x, top, _w, height) => {
          field.measureInWindow((_left, y, _width, h) => {
            if (!field.isFocused() || scroll.current !== view || !height || !h) return;
            const bottom = Math.min(top + height, Keyboard.metrics()?.screenY ?? Infinity);
            const delta = scrollDelta(top + 8, bottom - 12, y, h);
            if (Math.abs(delta) > 1) view.scrollTo({ y: Math.max(0, offset.current + delta), animated: true });
          });
        });
      });
    },
  }), []);
  const revealActive = React.useCallback(() => {
    for (const field of form.fields) if (field.isFocused()) form.reveal(field);
  }, [form]);
  useEffect(() => {
    const sub = Keyboard.addListener("keyboardDidShow", revealActive);
    return () => sub.remove();
  }, [revealActive]);
  return <Context.Provider value={form}>
    <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      scrollEventThrottle={16} {...props}
      onLayout={event => { onLayout?.(event); revealActive(); }}
      onScroll={event => { offset.current = event.nativeEvent.contentOffset.y; onScroll?.(event); }}>
      {children}
    </ScrollView>
  </Context.Provider>;
}

export type TextInput = NativeInput;
export const TextInput = forwardRef<NativeInput, TextInputProps>(function FormInput(props, ref) {
  const form = useContext(Context);
  const input = useRef<NativeInput>(null);
  const id = "keyboard-" + useId();
  const [hasNext, setNext] = useState(false);
  React.useImperativeHandle(ref, () => input.current!, []);
  useEffect(() => {
    const field = input.current;
    if (!field || !form || props.editable === false || props.readOnly) return;
    form.fields.add(field);
    return () => { form.fields.delete(field); };
  }, [form, props.editable, props.readOnly]);
  function next() {
    if (!form || !input.current) return;
    const fields = Array.from(form.fields);
    const i = fields.indexOf(input.current);
    return i < 0 ? undefined : fields[i + 1];
  }
  const automatic = !props.multiline && !props.onSubmitEditing && !props.returnKeyType;
  const numeric = ["numeric", "number-pad", "decimal-pad", "phone-pad"].includes(props.keyboardType || "");
  const toolbar = Platform.OS === "ios" && numeric && !props.inputAccessoryViewID && !props.multiline;
  const advance = () => {
    const target = next();
    if (target) target.focus();
    else Keyboard.dismiss();
  };
  return <>
    <NativeInput {...props} ref={input}
      inputAccessoryViewID={toolbar ? id : props.inputAccessoryViewID}
      returnKeyType={automatic ? (hasNext ? "next" : "done") : props.returnKeyType}
      submitBehavior={automatic ? "submit" : props.submitBehavior}
      onSubmitEditing={automatic ? advance : props.onSubmitEditing}
      onFocus={event => {
        if (automatic) setNext(!!next());
        if (input.current) form?.reveal(input.current);
        props.onFocus?.(event);
      }} />
    {toolbar && <InputAccessoryView nativeID={id}>
      <View style={{ flexDirection: "row", justifyContent: "flex-end", backgroundColor: "#FFFFFF" }}>
        {hasNext && <Pressable accessibilityRole="button" onPress={advance} style={{padding: 14}}>
          <Text style={{color: "#0B1226"}}>Next</Text>
        </Pressable>}
        <Pressable accessibilityRole="button" onPress={Keyboard.dismiss} style={{padding: 14}}>
          <Text style={{color: "#C81E5B", fontWeight: "700"}}>Done</Text>
        </Pressable>
      </View>
    </InputAccessoryView>}
  </>;
});
