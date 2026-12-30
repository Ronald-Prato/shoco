/**
 * The pieces of React Native, for styles written for the browser: colours with a name, that
 * follow the theme, and the few properties of CSS that only a browser has.
 */
import {
  createContext,
  type ReactNode,
  type Ref,
  use,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator as NativeActivityIndicator,
  type ActivityIndicatorProps,
  type HostInstance,
  Image as NativeImage,
  type ImageProps,
  KeyboardAvoidingView,
  Modal as NativeModal,
  type ModalProps,
  Pressable as NativePressable,
  type PressableProps,
  ScrollView as NativeScrollView,
  type ScrollViewInstance,
  type ScrollViewProps,
  StyleSheet,
  Text as NativeText,
  TextInput as NativeTextInput,
  type TextInputInstance,
  type TextInputProps,
  type TextProps,
  View as NativeView,
  type ViewProps,
} from "react-native";
import Animated, { cubicBezier } from "react-native-reanimated";
import { FieldLayer, useField } from "@/lib/fields.native";
import { resolve, type Values } from "./css";
import { EASE, TIME } from "./timing";
import { ScopeContext, themed, useValues } from "./scope.native";

export { StyleSheet, useWindowDimensions } from "react-native";
export type {
  PressableProps,
  StyleProp,
  TextInputProps,
  TextStyle,
  ViewProps,
  ViewStyle,
} from "react-native";

/** What the web reads from `data-*` attributes. */
type DataSet = { dataSet?: { theme?: "light" | "night"; press?: keyof typeof GIVES } };

const tinted = (tint: unknown, values: Values) =>
  (typeof tint === "string" ? resolve(tint, values) : tint) as string | undefined;

export function View({
  style,
  dataSet,
  ref,
  ...props
}: ViewProps & DataSet & { ref?: Ref<HostInstance> }) {
  const scope = use(ScopeContext);
  const theme = dataSet?.theme;
  const own = themed(style, theme ? scope[theme] : scope.values);
  const flat = StyleSheet.flatten(own) as Record<string, unknown> | undefined;
  const moves = flat && ("animationName" in flat || "transitionProperty" in flat);
  const view = moves ? (
    <Animated.View ref={ref} {...props} style={own} />
  ) : (
    <NativeView ref={ref} {...props} style={own} />
  );
  return theme ? <Ground name={theme}>{view}</Ground> : view;
}

/** What is in here takes the colours that fit there. */
export function Ground({
  name,
  children,
}: {
  name: "light" | "night" | "page";
  children: ReactNode;
}) {
  const around = use(ScopeContext);
  const scope = useMemo(() => ({ ...around, values: around[name] }), [around, name]);
  return <ScopeContext value={scope}>{children}</ScopeContext>;
}

export function Text({ style, ref, ...props }: TextProps & { ref?: Ref<HostInstance> }) {
  return <NativeText ref={ref} {...props} style={[styles.text, themed(style, useValues())]} />;
}

/** How much each kind of control gives in under the finger, as in global.css. */
const GIVES = { button: 0.97, icon: 0.88, row: 0.99 } as const;
const MovingPressable = Animated.createAnimatedComponent(NativePressable);

export function Pressable({
  style,
  dataSet,
  ref,
  onPressIn,
  onPressOut,
  ...props
}: PressableProps & DataSet & { ref?: Ref<HostInstance> }) {
  const values = useValues();
  const [pressed, setPressed] = useState(false);
  const own = themed(typeof style === "function" ? style({ pressed }) : style, values);
  const gives = dataSet?.press;
  return (
    <MovingPressable
      ref={ref as never}
      {...props}
      onPressIn={(event) => {
        setPressed(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setPressed(false);
        onPressOut?.(event);
      }}
      style={[own, gives && [styles.gives, { transform: [{ scale: pressed ? GIVES[gives] : 1 }] }]]}
    />
  );
}

export function ScrollView({
  style,
  contentContainerStyle,
  ref,
  ...props
}: ScrollViewProps & { ref?: Ref<ScrollViewInstance> }) {
  const values = useValues();
  return (
    <NativeScrollView
      ref={ref}
      // A button works at the first touch, also with the keyboard open.
      keyboardShouldPersistTaps="handled"
      {...props}
      style={themed(style, values)}
      contentContainerStyle={themed(contentContainerStyle, values)}
    />
  );
}

/** Whether the window it is in has opened: that of a dialog takes a moment. */
const InFront = createContext(true);

const MovingInput = Animated.createAnimatedComponent(NativeTextInput);

export function TextInput({
  style,
  placeholderTextColor,
  autoFocus,
  ref,
  ...props
}: TextInputProps & { ref?: Ref<TextInputInstance> }) {
  const values = useValues();
  const input = useRef<TextInputInstance>(null);
  useField(input, props.id, Boolean((props as { "aria-invalid"?: boolean })["aria-invalid"]));
  // The keyboard only opens for an input that is on the screen, in the window in front.
  const inFront = use(InFront);
  const focusFirst = useRef(autoFocus);
  useEffect(() => {
    if (!focusFirst.current || !inFront) return;
    const timer = setTimeout(() => {
      focusFirst.current = false;
      input.current?.focus();
    }, 150);
    return () => clearTimeout(timer);
  }, [inFront]);
  return (
    <MovingInput
      ref={(node: unknown) => {
        input.current = node as TextInputInstance | null;
        if (typeof ref === "function") ref(input.current);
        else if (ref) ref.current = input.current;
      }}
      {...props}
      placeholderTextColor={tinted(placeholderTextColor, values)}
      cursorColor={tinted("var(--accent)", values)}
      selectionColor={tinted("var(--accent)", values)}
      style={[styles.input, themed(style, values)]}
    />
  );
}

/** A window of its own, over the bars of the system too, that makes room for the keyboard. */
export function Modal({ children, ...props }: ModalProps) {
  const [open, setOpen] = useState(false);
  if (open && !props.visible) setOpen(false);
  return (
    <NativeModal
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      {...props}
      onShow={() => setOpen(true)}
    >
      <InFront value={open}>
        <Ground name="page">
          <FieldLayer>
            <KeyboardAvoidingView behavior="padding" style={styles.fill}>
              {children}
            </KeyboardAvoidingView>
          </FieldLayer>
        </Ground>
      </InFront>
    </NativeModal>
  );
}

export function ActivityIndicator({ color, ...props }: ActivityIndicatorProps) {
  return <NativeActivityIndicator {...props} color={tinted(color, useValues())} />;
}

export function Image({ style, ...props }: ImageProps) {
  return <NativeImage {...props} style={themed(style, useValues())} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // Android adds room above and below that the browser does not have.
  text: { includeFontPadding: false },
  // The background is there from the start because Android gives an input the padding of the
  // system again when it gets one later, such as when it has the focus. Nobody sees this one,
  // and one that is fully transparent is ignored.
  input: { includeFontPadding: false, paddingVertical: 0, backgroundColor: "#FFFFFF01" },
  gives: {
    transitionProperty: "transform",
    transitionDuration: TIME.quick * 1000,
    transitionTimingFunction: cubicBezier(...EASE),
  } as object,
});
