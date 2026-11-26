"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  PhoneCall,
  Users,
  Mail,
  Save,
  Loader2,
  ExternalLink,
} from "lucide-react";
import Button from "@/components/common/Button";
import Input from "@/components/forms/Input";
import FormGroup from "@/components/forms/FormGroup";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import ProfileDetailsCard from "@/components/settings/ProfileDetailsCard";
import PasswordChangeCard from "@/components/settings/PasswordChangeCard";
import { notify } from "@/lib/notify";

export default function AdminSettingsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingPlatform, setIsSavingPlatform] = useState(false);
  const [isSavingAccount, setIsSavingAccount] = useState(false);

  const [companyLegalName, setCompanyLegalName] = useState("");
  const [companyGstin, setCompanyGstin] = useState("");
  const [companyAddress, setCompanyAddress] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [supportPhone, setSupportPhone] = useState("");

  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPhone, setAdminPhone] = useState("");

  useEffect(() => {
    const loadAll = async () => {
      try {
        const [platformRes, accountRes] = await Promise.all([
          fetch("/api/admin/settings"),
          fetch("/api/account/settings"),
        ]);

        if (platformRes.ok) {
          const p = await platformRes.json();
          setCompanyLegalName(p.company_legal_name || "");
          setCompanyGstin(p.company_gstin || "");
          setCompanyAddress(p.company_address || "");
          setSupportEmail(p.support_email || "");
          setSupportPhone(p.support_phone || "");
        }
        if (accountRes.ok) {
          const a = await accountRes.json();
          setAdminName(a.name || "");
          setAdminEmail(a.email || "");
          setAdminPhone(a.phone || "");
        }
      } catch {
        notify.error("Failed to load admin settings.");
      } finally {
        setIsLoading(false);
      }
    };
    loadAll();
  }, []);

  const handleSavePlatform = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingPlatform(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_legal_name: companyLegalName,
          company_gstin: companyGstin.trim().toUpperCase(),
          company_address: companyAddress,
          support_email: supportEmail,
          support_phone: supportPhone,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify.error(data.error || "Failed to save platform settings.");
        return;
      }
      notify.success("Company billing & support settings saved.");
    } catch {
      notify.error("Network error saving platform settings.");
    } finally {
      setIsSavingPlatform(false);
    }
  };

  const handleSaveAdminProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingAccount(true);
    try {
      const res = await fetch("/api/account/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: adminName,
          phone: adminPhone,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify.error(data.error || "Failed to save admin profile.");
        return;
      }
      notify.success("Admin profile updated.");
    } catch {
      notify.error("Network error saving admin profile.");
    } finally {
      setIsSavingAccount(false);
    }
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-pulse">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-6 space-y-4">
              <div className="h-5 w-44 bg-slate-200 rounded" />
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
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Company Invoice Header & Support Contact */}
        <Card>
          <CardHeader className="pb-3 border-b border-slate-100">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Building2 className="size-4 text-primary" />
              Company Billing & Tax Invoice Header
            </CardTitle>
            <CardDescription className="text-xs">
              Appears on all customer GST Tax Invoice PDFs and support footers.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            <form onSubmit={handleSavePlatform} className="space-y-4">
              <FormGroup label="Legal Entity Name" required>
                <Input
                  value={companyLegalName}
                  onChange={(e) => setCompanyLegalName(e.target.value)}
                  placeholder="Compliance Portal India Pvt. Ltd."
                  required
                />
              </FormGroup>

              <FormGroup label="Seller 15-Digit GSTIN" required>
                <Input
                  value={companyGstin}
                  onChange={(e) => setCompanyGstin(e.target.value.toUpperCase())}
                  placeholder="27AABCC1234D1Z5"
                  maxLength={15}
                  className="font-mono uppercase"
                  required
                />
              </FormGroup>

              <FormGroup label="Registered Office Address" required>
                <Input
                  value={companyAddress}
                  onChange={(e) => setCompanyAddress(e.target.value)}
                  placeholder="402, Corporate Tower, Nariman Point, Mumbai"
                  required
                />
              </FormGroup>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <FormGroup label="Support Email" required>
                  <Input
                    type="email"
                    value={supportEmail}
                    onChange={(e) => setSupportEmail(e.target.value)}
                    placeholder="support@complianceportalindia.com"
                    required
                  />
                </FormGroup>

                <FormGroup label="Support / WhatsApp Phone" required>
                  <Input
                    type="tel"
                    value={supportPhone}
                    onChange={(e) => setSupportPhone(e.target.value)}
                    placeholder="+91 99999 88888"
                    required
                  />
                </FormGroup>
              </div>

              <div className="pt-2 flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={isSavingPlatform}
                  className="text-xs font-bold min-h-[40px] cursor-pointer flex items-center gap-1.5"
                >
                  {isSavingPlatform ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Save className="size-3.5" />
                  )}
                  <span>{isSavingPlatform ? "Saving..." : "Save Billing & Support"}</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <ProfileDetailsCard
            title="Administrator Profile"
            description="Manage your admin display name and direct phone number."
            nameLabel="Administrator Name"
            emailLabel="Admin Email"
            name={adminName}
            email={adminEmail}
            phone={adminPhone}
            onNameChange={setAdminName}
            onPhoneChange={setAdminPhone}
            onSubmit={handleSaveAdminProfile}
            isSaving={isSavingAccount}
            saveLabel="Save Admin Profile"
          />

          <Card>
            <CardHeader className="pb-3 border-b border-slate-100">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <PhoneCall className="size-4 text-primary" />
                Operations & Team Shortcuts
              </CardTitle>
              <CardDescription className="text-xs">
                Quick access to compliance team setup and email template previews.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Link
                href="/admin/team"
                className="flex items-center justify-between p-3.5 rounded-lg border border-slate-200 hover:border-primary/50 hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <Users className="size-4 text-primary shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-slate-900">Team & Executives</p>
                    <p className="text-[11px] text-slate-500">Manage case assignees</p>
                  </div>
                </div>
                <ExternalLink className="size-3.5 text-slate-400" />
              </Link>

              <Link
                href="/api/emails/preview"
                target="_blank"
                className="flex items-center justify-between p-3.5 rounded-lg border border-slate-200 hover:border-primary/50 hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <Mail className="size-4 text-primary shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-slate-900">Email Previews</p>
                    <p className="text-[11px] text-slate-500">Inspect receipt templates</p>
                  </div>
                </div>
                <ExternalLink className="size-3.5 text-slate-400" />
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="max-w-2xl">
        <PasswordChangeCard />
      </div>
    </div>
  );
}
