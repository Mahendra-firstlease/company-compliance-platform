"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ClipboardList, FileText } from "lucide-react";
import { downloadFile } from "@/utils/download";
import Button from "@/components/common/Button";
import Badge from "@/components/ui/Badge/Badge";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from "@/components/ui/card";
import { getApplications, ApplicationCase } from "@/lib/applications";
import { useClientPagination } from "@/hooks/useClientPagination";
import TablePagination from "@/components/ui/TablePagination";
import TablePaginationToolbar from "@/components/ui/TablePaginationToolbar";

export default function ApplicationsPage() {
  const [cases, setCases] = useState<ApplicationCase[]>([]);

  useEffect(() => {
    getApplications().then(setCases).catch(console.error);
  }, []);

  const {
    pageItems: paginatedCases,
    pageIndex,
    pageSize,
    totalItems,
    totalPages,
    entryStart,
    entryEnd,
    pageSizeOptions,
    setPageIndex,
    setPageSize,
  } = useClientPagination(cases, {
    initialPageSize: 10,
  });

  
  return (
    <div className="animate-in fade-in duration-300">
      <Card enableHover>
        <CardHeader className="pb-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <CardTitle className="text-xl font-extrabold text-slate-900 tracking-tight">
              All Corporate Filings
            </CardTitle>
            <p className="text-xs text-slate-500 mt-1">
              Track status, compliance officer reviews, and legal filings for your business entities.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <TablePaginationToolbar
              pageSize={pageSize}
              pageIndex={pageIndex}
              totalPages={totalPages}
              pageSizeOptions={pageSizeOptions}
              onPageSizeChange={setPageSize}
              onPageChange={setPageIndex}
            />
            <Link href="/services">
              <Button variant="outline" size="sm" className="min-h-[44px] sm:min-h-9 touch-manipulation cursor-pointer">
                <ClipboardList size={16} className="mr-2" />
                New Filing
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {cases.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {paginatedCases.map((c) => (
                <div
                  key={c.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <h4 className="font-semibold text-sm text-slate-800">
                      {c.serviceTitle}
                    </h4>
                    <div className="flex flex-wrap gap-2 text-xs text-slate-400">
                      <span>Filing ID: {c.id}</span>
                      <span>&middot;</span>
                      <span>
                        Date: {new Date(c.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge
                      variant={
                        c.status === "APPROVED"
                          ? "green"
                          : c.query
                            ? "yellow"
                            : "indigo"
                      }
                      rounded="full"
                      size="sm"
                    >
                      {c.query ? "QUERY PENDING" : c.status.replace("_", " ")}
                    </Badge>
                    {c.status !== "PAYMENT_PENDING" && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          downloadFile(
                            `/api/invoices/${encodeURIComponent(c.id)}`,
                            `Invoice-${c.id}.pdf`,
                          )
                        }
                        leftIcon={<FileText size={13} />}
                        className="text-xs font-semibold min-h-[44px] sm:min-h-9 touch-manipulation cursor-pointer"
                      >
                        Invoice
                      </Button>
                    )}
                    <Link href={`/applications/${c.serviceSlug}?id=${encodeURIComponent(c.id)}`}>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs font-semibold min-h-[44px] sm:min-h-9 touch-manipulation cursor-pointer"
                      >
                        Manage Filing
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
              <TablePagination
                entryStart={entryStart}
                entryEnd={entryEnd}
                totalItems={totalItems}
              />
            </div>
          ) : (
            <div className="text-center py-20 text-slate-500 space-y-3">
              <ClipboardList className="mx-auto h-12 w-12 text-slate-300" />
              <div>
                <h4 className="font-semibold text-slate-800 text-sm">
                  No Filings Active
                </h4>
                <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
                  You {"haven't"} initiated any compliance filings yet. Open the
                  compliance services catalog to get started.
                </p>
              </div>
              <div className="pt-2">
                <Link href="/services">
                  <Button variant="primary" size="sm" className="min-h-[44px] sm:min-h-9 touch-manipulation cursor-pointer">
                    <ClipboardList size={16} className="mr-2" />
                    Browse Compliance Catalog
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
