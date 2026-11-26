"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Bell, Loader2, Save, ExternalLink } from "lucide-react";
import Button from "@/components/common/Button";
import Input from "@/components/forms/Input";
import Checkbox from "@/components/forms/Checkbox";
import FormGroup from "@/components/forms/FormGroup";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import ProfileDetailsCard from "@/components/settings/ProfileDetailsCard";
import PasswordChangeCard from "@/components/settings/PasswordChangeCard";
import { notify } from "@/lib/notify";

export default function UserSettingsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [gstin, setGstin] = useState("");
  const [prefs, setPrefs] = useState({
    emailAlerts: true,
    invoiceEmails: true,
    calendarReminders: true,
  });

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const res = await fetch("/api/account/settings");
        if (res.ok) {
          const data = await res.json();
          setName(data.name || "");
          setEmail(data.email || "");
          setPhone(data.phone || "");
          setBusinessName(data.businessName || "");
          setGstin(data.gstin || "");
          if (data.notificationPrefs) {
            setPrefs(data.notificationPrefs);
          }
        }
      } catch {
        notify.error("Failed to load account settings.");
      } finally {
        setIsLoading(false);
      }
    };
    loadSettings();
  }, []);

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await fetch("/api/account/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          businessName,
          gstin: gstin.trim().toUpperCase(),
          notificationPrefs: prefs,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify.error(data.error || "Could not save settings.");
        return;
      }
      notify.success("Account & billing preferences saved.");
    } catch {
      notify.error("Network error while saving settings.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-pulse">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-6 space-y-4">
              <div className="h-5 w-40 bg-slate-200 rounded" />
              <div className="h-10 w-full bg-slate-100 rounded" />
              <div className="h-10 w-full bg-slate-100 rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <form onSubmit={handleSaveAccount} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ProfileDetailsCard
          description="Used for filing correspondence and pre-filling checkout contact info."
          name={name}
          email={email}
          phone={phone}
          onNameChange={setName}
          onPhoneChange={setPhone}
        />

        {/* Business & Tax Invoice Billing */}
        <Card>
          <CardHeader className="pb-3 border-b border-slate-100 flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Building2 className="size-4 text-primary" />
                Business & GST Billing
              </CardTitle>
              <CardDescription className="text-xs">
                Printed on your downloadable GST Tax Invoices for Input Tax Credit.
              </CardDescription>
            </div>
            <Link
              href="/business-profile"
              className="text-[11px] font-bold text-primary hover:underline inline-flex items-center gap-1 shrink-0"
            >
              Full Profile <ExternalLink className="size-3" />
            </Link>
          </CardHeader>
          <CardContent className="pt-5 space-y-4">
            <FormGroup label="Legal Business Name">
              <Input
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Acme Tech Pvt. Ltd."
              />
            </FormGroup>

            <FormGroup label="15-Digit GSTIN (Optional)">
              <Input
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                placeholder="e.g. 27AABCA1234F1Z2"
                maxLength={15}
                className="font-mono uppercase"
              />
            </FormGroup>
          </CardContent>
        </Card>

        {/* Notification Preferences using reusable Checkbox */}
        <Card>
          <CardHeader className="pb-3 border-b border-slate-100">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Bell className="size-4 text-primary" />
              Notification Preferences
            </CardTitle>
            <CardDescription className="text-xs">
              Control email alerts for case queries, certificates, and due dates.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-5 space-y-3">
            {[
              {
                key: "emailAlerts" as const,
                title: "Filing Status & Query Alerts",
                desc: "Notify when compliance staff raises a query or updates status.",
              },
              {
                key: "invoiceEmails" as const,
                title: "Tax Invoices & Certificates",
                desc: "Receive payment receipts and issued certificate notifications.",
              },
              {
                key: "calendarReminders" as const,
                title: "Compliance Calendar Reminders",
                desc: "Upcoming statutory GST, TDS, and ROC due-date alerts.",
              },
            ].map((item) => (
              <div
                key={item.key}
                className="p-3 rounded-lg border border-slate-200/80 hover:bg-slate-50/70 space-y-1"
              >
                <Checkbox
                  label={item.title}
                  checked={prefs[item.key]}
                  onChange={(checked) =>
                    setPrefs((prev) => ({ ...prev, [item.key]: checked }))
                  }
                />
                <p className="text-[11px] text-slate-500 pl-6.5">{item.desc}</p>
              </div>
            ))}

            <div className="pt-2 flex justify-end">
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={isSaving}
                className="text-xs font-bold min-h-[40px] cursor-pointer flex items-center gap-1.5"
              >
                {isSaving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                <span>{isSaving ? "Saving..." : "Save Account & Preferences"}</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      <div className="max-w-2xl">
        <PasswordChangeCard />
      </div>
    </div>
  );
}
