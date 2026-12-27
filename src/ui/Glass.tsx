/** Not in global.css: the build drops the prefix there, and iPhones before iOS 18 need it. */
const FILTER = "blur(6px) saturate(1.8)";
const BLUR = { backdropFilter: FILTER, WebkitBackdropFilter: FILTER };

/** What the floating menu is made of. global.css has the rest of it. */
export function Glass() {
  return <div className="glass" style={BLUR} aria-hidden />;
}
