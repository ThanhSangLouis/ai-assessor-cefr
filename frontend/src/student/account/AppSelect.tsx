// A native <select> that common.js draws as the app's own dropdown, as it does for
// every select of the pages that are not React. The select stays the form control:
// React owns its value and options, common.js only puts a button and a menu over it.
import { useEffect, useRef, type SelectHTMLAttributes } from "react";

export function AppSelect({ value, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { value: string }) {
  const ref = useRef<HTMLSelectElement>(null);
  // common.js moves the select into its own wrapper, so it sits in a <div> React
  // never has to take it out of.
  useEffect(() => {
    if (ref.current) window.enhanceSelect?.(ref.current);
  }, []);
  // React sets the chosen option, which fires no event: assigning the value again
  // goes through common.js's setter, and its button says the new choice.
  useEffect(() => {
    if (ref.current) ref.current.value = value;
  }, [value, children]);
  return (
    <div className="ac-select">
      <select ref={ref} value={value} {...rest}>
        {children}
      </select>
    </div>
  );
}
