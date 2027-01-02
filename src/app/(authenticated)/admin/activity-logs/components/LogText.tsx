import React from "react";
import { splitChanges } from "@/lib/activityChanges";

/** What happened, then each changed value on its own line. */
export function LogText({ description, most }: { description: string | null; most?: number }) {
  const { sentence, changes } = splitChanges(description);
  const shown = changes.slice(0, most);
  const hidden = changes.length - shown.length;
  return (
    <>
      <p className="font-medium break-words text-slate-800">{sentence || "No description"}</p>
      {shown.length > 0 && (
        <ul className="mt-1.5 space-y-0.5 border-l-2 border-clinic-line pl-2.5 text-slate-700">
          {shown.map((change, index) => (
            <li key={index} className="break-words">
              {change}
            </li>
          ))}
          {hidden > 0 && <li className="font-semibold text-clinic-ink">and {hidden} more</li>}
        </ul>
      )}
    </>
  );
}
