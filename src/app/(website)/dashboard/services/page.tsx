"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Briefcase } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import SearchBar from "@/components/common/SearchBar";
import ServiceCard from "@/components/cards/ServicesCard";
import { Service } from "@/types/services";

export default function DashboardServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<"ALL" | "POPULAR" | "FEATURED">("ALL");

  useEffect(() => {
    const loadServices = async () => {
      try {
        const res = await fetch("/api/services");
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            setServices(data);
          }
        }
      } catch (err) {
        console.error("Failed to fetch services catalog:", err);
      } finally {
        setIsLoading(false);
      }
    };
    loadServices();
  }, []);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return services.filter((s) => {
      const matchesSearch =
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.shortDescription.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (filterMode === "POPULAR") return Boolean(s.popular);
      if (filterMode === "FEATURED") return Boolean(s.featured);
      return true;
    });
  }, [services, searchQuery, filterMode]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header & Controls */}
      <Card>
        <CardContent className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Briefcase className="size-4 text-primary" />
              Compliance Services Catalog
            </h2>
            <p className="text-xs text-slate-500">
              Browse statutory services and click any card to view details and apply.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="w-full sm:w-64">
              <SearchBar
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Search services..."
              />
            </div>

            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
              {(["ALL", "POPULAR", "FEATURED"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFilterMode(mode)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    filterMode === mode
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {mode === "ALL" ? "All" : mode === "POPULAR" ? "Popular" : "Featured"}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Services Grid using reusable ServiceCard */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Card key={idx}>
              <CardContent className="p-6 space-y-4 animate-pulse">
                <div className="flex items-start gap-4">
                  <div className="size-12 rounded-lg bg-slate-200 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-3/4 bg-slate-200 rounded" />
                    <div className="h-3 w-full bg-slate-100 rounded" />
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="h-5 w-16 bg-slate-100 rounded-full" />
                  <div className="h-5 w-20 bg-slate-100 rounded-full" />
                </div>
                <div className="h-px bg-slate-100" />
                <div className="h-4 w-24 bg-slate-200 rounded" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredServices.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center space-y-2">
            <Briefcase className="size-10 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-800">No matching services found</p>
            <p className="text-xs text-slate-500">
              Try clearing your search or switching back to All services.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredServices.map((service) => (
            <ServiceCard key={service.id || service.slug} service={service} />
          ))}
        </div>
      )}
    </div>
  );
}
