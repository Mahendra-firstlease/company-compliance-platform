"use client";

import React from "react";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "./table";
import { cn } from "@/lib/utils";
import { Inbox } from "lucide-react";

export interface ResponsiveColumn<T> {
  header: string;
  accessorKey?: keyof T | string;
  cell?: (item: T, index: number) => React.ReactNode;
  align?: "left" | "right" | "center";
  className?: string;
  hideOnMobile?: boolean;
}

export interface ResponsiveTableProps<T> {
  columns: ResponsiveColumn<T>[];
  data: T[];
  isLoading?: boolean;
  emptyMessage?: string;
  onRowClick?: (item: T) => void;
  mobileCardRender?: (item: T, index: number) => React.ReactNode;
  keyExtractor?: (item: T, index: number) => string;
  className?: string;
}

export default function ResponsiveTable<T>({
  columns,
  data,
  isLoading = false,
  emptyMessage = "No records found.",
  onRowClick,
  mobileCardRender,
  keyExtractor,
  className,
}: ResponsiveTableProps<T>) {
  const getKey = (item: T, index: number) => {
    if (keyExtractor) return keyExtractor(item, index);
    const anyItem = item as any;
    return anyItem.id || anyItem.slug || anyItem.code || String(index);
  };

  const getCellValue = (col: ResponsiveColumn<T>, item: T, index: number) => {
    if (col.cell) return col.cell(item, index);
    if (col.accessorKey) {
      const val = (item as any)[col.accessorKey];
      return val !== undefined && val !== null ? String(val) : "—";
    }
    return "—";
  };

  if (isLoading) {
    return (
      <div className={cn("bg-white border border-slate-200/90 rounded-xl p-8 text-center", className)}>
        <div className="size-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2.5" />
        <p className="text-xs font-semibold text-slate-500">Loading data...</p>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className={cn("bg-white border border-slate-200/90 rounded-xl p-10 text-center", className)}>
        <Inbox className="size-8 text-slate-300 mx-auto mb-2" />
        <p className="text-xs font-bold text-slate-700">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className={cn("bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs", className)}>
      {/* Desktop Table View (sm+) */}
      <div className="hidden sm:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50/70 border-b border-slate-200 hover:bg-slate-50/70">
              {columns.map((col, idx) => (
                <TableHead
                  key={`th-${idx}`}
                  className={cn(
                    "text-xs font-bold text-slate-600 uppercase tracking-wider py-3 px-4",
                    col.align === "right" && "text-right",
                    col.align === "center" && "text-center",
                    col.className,
                  )}
                >
                  {col.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((item, rowIdx) => (
              <TableRow
                key={getKey(item, rowIdx)}
                onClick={() => onRowClick?.(item)}
                className={cn(
                  "transition-colors",
                  onRowClick && "cursor-pointer hover:bg-slate-50/80",
                )}
              >
                {columns.map((col, colIdx) => (
                  <TableCell
                    key={`td-${colIdx}`}
                    className={cn(
                      "py-3.5 px-4 text-xs",
                      col.align === "right" && "text-right",
                      col.align === "center" && "text-center",
                      col.className,
                    )}
                  >
                    {getCellValue(col, item, rowIdx)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mobile Stacked Card View (< sm) */}
      <div className="sm:hidden divide-y divide-slate-100">
        {data.map((item, index) => {
          if (mobileCardRender) {
            return (
              <div
                key={getKey(item, index)}
                onClick={() => onRowClick?.(item)}
                className={cn(
                  "p-3.5 transition-colors",
                  onRowClick && "active:bg-slate-50 cursor-pointer",
                )}
              >
                {mobileCardRender(item, index)}
              </div>
            );
          }

          // Automatic default card transformation
          const firstCol = columns[0];
          const lastCol = columns.length > 1 ? columns[columns.length - 1] : null;
          const middleCols = columns.slice(1, lastCol ? columns.length - 1 : undefined);

          return (
            <div
              key={getKey(item, index)}
              onClick={() => onRowClick?.(item)}
              className={cn(
                "p-4 space-y-3",
                onRowClick && "active:bg-slate-50 cursor-pointer",
              )}
            >
              {/* Card Header (First + Last Column) */}
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div className="font-bold text-xs text-slate-900 truncate flex-1 min-w-0">
                  {firstCol ? getCellValue(firstCol, item, index) : null}
                </div>
                {lastCol && (
                  <div className="shrink-0 text-right">
                    {getCellValue(lastCol, item, index)}
                  </div>
                )}
              </div>

              {/* Card Body (Key-Value Grid) */}
              {middleCols.length > 0 && (
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  {middleCols
                    .filter((c) => !c.hideOnMobile)
                    .map((col, idx) => (
                      <div key={`mcol-${idx}`} className="space-y-0.5">
                        <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                          {col.header}
                        </span>
                        <div className="text-slate-700 font-medium truncate">
                          {getCellValue(col, item, index)}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
