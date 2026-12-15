import { ChevronDown } from "lucide-react";
import type { ComponentPropsWithoutRef } from "react";

export default function AssessmentSelect(props: ComponentPropsWithoutRef<"select">) {
  return <span className="ops-select-control">
    <select {...props} />
    <ChevronDown size={16} aria-hidden />
  </span>;
}
