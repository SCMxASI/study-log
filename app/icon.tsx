import { makeIcon } from "@/lib/make-icon";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return makeIcon(32, true);
}