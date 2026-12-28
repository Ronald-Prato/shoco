import type { Href } from "expo-router";
import { Link } from "./Link";
import { color, type } from "./theme";

export function TextLink({
  href,
  children,
  small = false,
  newTab = false,
}: {
  href: Href;
  children: string;
  small?: boolean;
  newTab?: boolean;
}) {
  return (
    <Link
      href={href}
      target={newTab ? "_blank" : undefined}
      style={[
        small ? type.label : type.strong,
        { color: color.accent, textDecorationLine: "underline" },
      ]}
    >
      {children}
    </Link>
  );
}
