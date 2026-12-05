import { Prices } from "./Prices";
import { Thresholds } from "./Thresholds";

/** Everything an administrator sets once and rarely touches: the checks and the prices. */
export function ConfigTab() {
  return (
    <>
      <Thresholds />
      <Prices />
    </>
  );
}
