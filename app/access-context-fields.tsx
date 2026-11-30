import { accessContextParams, type AccessContext } from "@/lib/access-context";

export default function AccessContextFields({ context }: { context?: AccessContext }) {
  return Array.from(accessContextParams(context), ([name, value]) =>
    <input key={name} type="hidden" name={name} value={value} />);
}
