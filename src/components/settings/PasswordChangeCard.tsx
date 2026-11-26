"use client";

import React, { useState } from "react";
import { Lock, Loader2, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import PasswordInput from "@/components/forms/PasswordInput";
import FormGroup from "@/components/forms/FormGroup";
import Button from "@/components/common/Button";
import { notify } from "@/lib/notify";

export default function PasswordChangeCard() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      notify.error("New password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      notify.error("New password and confirmation do not match.");
      return;
    }

    setIsUpdating(true);
    try {
      const res = await fetch("/api/account/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify.error(data.error || "Failed to update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      notify.success("Password updated successfully.");
    } catch {
      notify.error("Network error while updating password.");
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3 border-b border-slate-100">
        <CardTitle className="text-base font-bold flex items-center gap-2">
          <Lock className="size-4 text-primary" />
          Password & Security
        </CardTitle>
        <CardDescription className="text-xs">
          Update your login password. Minimum 8 characters recommended.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-5">
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormGroup label="Current Password" required>
            <PasswordInput
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              autoComplete="current-password"
              required
            />
          </FormGroup>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormGroup label="New Password" required>
              <PasswordInput
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                autoComplete="new-password"
                required
              />
            </FormGroup>

            <FormGroup label="Confirm New Password" required>
              <PasswordInput
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                autoComplete="new-password"
                required
              />
            </FormGroup>
          </div>

          <div className="pt-2 flex justify-end">
            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={isUpdating}
              className="text-xs font-bold min-h-[40px] cursor-pointer flex items-center gap-1.5"
            >
              {isUpdating ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="size-3.5 text-primary" />
              )}
              <span>{isUpdating ? "Updating..." : "Update Password"}</span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
