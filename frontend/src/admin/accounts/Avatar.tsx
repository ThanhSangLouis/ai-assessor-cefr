import type { Account } from "../../api/types";
import { Icon } from "../../ui/Icon";

/** The colour and icon a person picked for themself (D029), or a plain silhouette. */
export function Avatar({ account }: { account: Pick<Account, "avatar_color" | "avatar_icon"> }) {
  return (
    <span className={`avatar avatar-${account.avatar_color || "none"}`} aria-hidden="true">
      <Icon name={account.avatar_icon || "user"} />
    </span>
  );
}
