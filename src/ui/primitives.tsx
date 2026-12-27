/**
 * What every screen is built from. The rest of the app imports it from here instead of from
 * React Native, because on a phone each piece has to turn the CSS of its styles into
 * something React Native knows (primitives.native.tsx).
 */
export {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
export type {
  PressableProps,
  StyleProp,
  TextInputProps,
  TextStyle,
  ViewProps,
  ViewStyle,
} from "react-native";
