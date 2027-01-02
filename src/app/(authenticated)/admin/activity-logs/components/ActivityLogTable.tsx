"use client";

import React from "react";
import {
  ActivityLogEntry,
  formatActionLabel,
  getActionTone,
  ipLabel,
  recordLabel,
} from "../types";
import { LogText } from "./LogText";
import ActivityLogTableSkeleton from "./ActivityLogTableSkeleton";
import {
  Clock,
  User,
  ChevronRight,
  AlertCircle,
  Monitor,
  Smartphone,
  Tablet,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useHorizontalDragScroll } from "@/hooks/useHorizontalDragScroll";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { getRoleDisplayName } from "@/lib/roles";

interface ActivityLogTableProps {
  logs: ActivityLogEntry[];
  isLoading: boolean;
  isError?: boolean;
  onRetry?: () => void;
  onSelectLog: (log: ActivityLogEntry) => void;
}

const ActivityLogTable: React.FC<ActivityLogTableProps> = ({
  logs,
  isLoading,
  isError,
  onRetry,
  onSelectLog,
}) => {
  // Format: "Jan 4, 2026, 03:31PM"
  const formatDateTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const day = date.toLocaleString("en-BD", {
      day: "numeric",
      timeZone: "Asia/Dhaka",
    });
    const month = date.toLocaleString("en-BD", {
      month: "short",
      timeZone: "Asia/Dhaka",
    });
    const year = date.toLocaleString("en-BD", {
      year: "numeric",
      timeZone: "Asia/Dhaka",
    });
    const time = date.toLocaleString("en-BD", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Dhaka",
    });
    // Remove space before AM/PM to prevent wrapping
    return `${month} ${day}, ${year}, ${time.replace(" ", "")}`;
  };

  const getDeviceIcon = (deviceType: string | null) => {
    switch (deviceType?.toLowerCase()) {
      case "mobile":
        return <Smartphone className="w-3 h-3" />;
      case "tablet":
        return <Tablet className="w-3 h-3" />;
      default:
        return <Monitor className="w-3 h-3" />;
    }
  };

  // Hooks must run before any early return so their order stays stable.
  const dragScroll = useHorizontalDragScroll();

  if (isLoading && logs.length === 0) {
    return <ActivityLogTableSkeleton />;
  }

  // A failed load must not read as "no results".
  if (isError && logs.length === 0) {
    return (
      <div role="alert" className="p-8 text-center">
        <p className="text-sm font-medium text-red-700">
          Could not load activity logs.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 h-9 px-4 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          Try again
        </button>
      </div>
    );
  }

  const USER_COL_WIDTH = "w-[230px] min-w-[230px]";

  return (
    <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      <div
        ref={dragScroll.ref}
        className="overflow-x-auto w-full scrollbar-thin scrollbar-thumb-slate-200"
        onMouseDown={dragScroll.onMouseDown}
        onMouseUp={dragScroll.onMouseUp}
        onMouseMove={dragScroll.onMouseMove}
        onMouseLeave={dragScroll.onMouseLeave}
      >
        <table className="clinic-table w-full text-left border-collapse min-w-[1080px] lg:min-w-full">
          <thead>
            <tr className="bg-fnh-navy text-white">
              <th
                className={cn(
                  "px-3 py-3 sm:px-4 sm:py-3.5 text-xs font-semibold uppercase tracking-wide sm:sticky sm:left-0 sm:z-20 bg-fnh-navy sm:shadow-[2px_0_5px_rgba(0,0,0,0.1)]",
                  USER_COL_WIDTH
                )}
              >
                User
              </th>
              <th className="px-3 py-3 sm:px-4 sm:py-3.5 text-xs font-semibold uppercase tracking-wide whitespace-nowrap w-[140px]">
                Action
              </th>
              <th className="px-3 py-3 sm:px-4 sm:py-3.5 text-xs font-semibold uppercase tracking-wide">
                Description
              </th>
              <th className="px-3 py-3 sm:px-4 sm:py-3.5 text-xs font-semibold uppercase tracking-wide whitespace-nowrap w-[120px]">
                Record
              </th>
              <th className="px-3 py-3 sm:px-4 sm:py-3.5 text-xs font-semibold uppercase tracking-wide whitespace-nowrap w-[170px]">
                Device and IP
              </th>
              <th className="px-3 py-3 sm:px-4 sm:py-3.5 text-xs font-semibold uppercase tracking-wide whitespace-nowrap w-[190px]">
                Timestamp
              </th>
              <th className="px-3 py-3 sm:px-4 sm:py-3.5 text-xs font-semibold uppercase tracking-wide w-[50px]" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((log) => (
              <tr
                key={log.id}
                onClick={() => onSelectLog(log)}
                className="hover:bg-slate-50 transition-colors cursor-pointer group"
              >
                {/* User Column */}
                <td
                  className={cn(
                    "px-3 py-3 sm:px-4 sm:py-3.5 sm:sticky sm:left-0 sm:z-10 bg-white group-hover:bg-slate-50 transition-colors sm:shadow-[2px_0_5px_rgba(0,0,0,0.02)]",
                    USER_COL_WIDTH
                  )}
                >
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-fnh-navy/5 flex items-center justify-center text-fnh-navy shrink-0">
                      {log.user?.staff?.photoUrl ? (
                        <img
                          src={log.user.staff.photoUrl}
                          alt=""
                          className="w-full h-full object-cover rounded-lg"
                        />
                      ) : (
                        <User className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 text-xs truncate">
                        {log.user?.staff?.fullName ||
                          log.user?.username ||
                          "Unknown"}
                      </p>
                      <p className="text-xs text-slate-500 font-medium tracking-tight">
                        {log.user?.role ? getRoleDisplayName(log.user.role) : "N/A"}
                      </p>
                    </div>
                  </div>
                </td>

                {/* Action Column: readable label, raw code kept in title */}
                <td className="px-3 py-3 sm:px-4 sm:py-3.5">
                  <span title={log.action} className="inline-flex">
                    <StatusBadge
                      status={log.action}
                      label={formatActionLabel(log.action)}
                      tone={getActionTone(log.action)}
                    />
                  </span>
                </td>

                {/* Description Column */}
                <td className="px-3 py-3 sm:px-4 sm:py-3.5">
                  <div className="min-w-[280px] max-w-[460px] text-xs">
                    <LogText description={log.description} most={3} />
                  </div>
                </td>

                {/* Entity Column */}
                <td className="px-3 py-3 sm:px-4 sm:py-3.5">
                  {log.entityType ? (
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-slate-700">
                        {recordLabel(log.entityType)}
                      </p>
                      {log.entityId && (
                        <p className="text-xs text-slate-500 font-medium">
                          ID: {log.entityId}
                        </p>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-slate-500">
                      —
                    </span>
                  )}
                </td>

                {/* Device and IP Column */}
                <td className="px-3 py-3 sm:px-4 sm:py-3.5">
                  <div className="flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-slate-700">
                    {getDeviceIcon(log.deviceType)}
                    {[log.browserName || log.deviceType || "Unknown", log.osType]
                      .filter(Boolean)
                      .join(", ")}
                  </div>
                  <p
                    className={cn(
                      "mt-0.5 max-w-[170px] truncate text-xs",
                      ipLabel(log.ipAddress) === log.ipAddress
                        ? "font-mono text-slate-700"
                        : "text-slate-500",
                    )}
                    title={ipLabel(log.ipAddress)}
                  >
                    {ipLabel(log.ipAddress)}
                  </p>
                </td>

                {/* Timestamp Column */}
                <td className="px-3 py-3 sm:px-4 sm:py-3.5">
                  <div className="flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-slate-700">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    {formatDateTime(log.timestamp)}
                  </div>
                </td>

                {/* Arrow Column */}
                <td className="px-3 py-3 sm:px-4 sm:py-3.5">
                  <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-slate-300 group-hover:text-fnh-navy transition-colors" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {logs.length === 0 && !isLoading && (
        <div className="py-20 flex flex-col items-center text-slate-500">
          <AlertCircle className="w-10 h-10 sm:w-12 sm:h-12 mb-3 opacity-20" />
          <p className="font-medium text-xs sm:text-sm text-center px-4">
            No activity logs found for the selected filters.
          </p>
        </div>
      )}
    </div>
  );
};

export default ActivityLogTable;
