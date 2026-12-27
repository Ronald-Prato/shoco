import { type Href, Link as RouterLink, type LinkProps, useRouter } from "expo-router";
import { holdBack } from "@/lib/leaveGuard.native";
import { themed, useValues } from "./scope.native";

/** A link that asks first when leaving the page would lose something. */
export function Link({ style, onPress, ...props }: LinkProps) {
  const router = useRouter();
  const go = () => {
    if (props.replace) router.replace(props.href as Href);
    else router.navigate(props.href as Href);
  };
  return (
    <RouterLink
      {...props}
      style={themed(style, useValues())}
      onPress={(event) => {
        onPress?.(event);
        if (holdBack(go)) event.preventDefault();
      }}
    />
  );
}
