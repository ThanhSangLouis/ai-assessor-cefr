import { GoogleSetup } from "./GoogleSetup";
import { Prices } from "./Prices";
import { Thresholds } from "./Thresholds";

/** Everything an administrator sets once and rarely touches: checks, prices, Google sign-in. */
export function ConfigTab() {
  return (
    <>
      <Thresholds />
      <Prices />
      <GoogleSetup />
    </>
  );
}
