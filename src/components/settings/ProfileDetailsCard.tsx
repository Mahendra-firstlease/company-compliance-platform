"use client";

import React from "react";
import { User, Save, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import Input from "@/components/forms/Input";
import FormGroup from "@/components/forms/FormGroup";
import Button from "@/components/common/Button";

interface ProfileDetailsCardProps {
  title?: string;
  description?: string;
  nameLabel?: string;
  emailLabel?: string;
  name: string;
  email: string;
  phone: string;
  onNameChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  onSubmit?: (e: React.FormEvent) => void;
  isSaving?: boolean;
  saveLabel?: string;
}

export default function ProfileDetailsCard({
  title = "Personal Profile",
  description = "Manage your display name and contact phone number.",
  nameLabel = "Full Name",
  emailLabel = "Registered Email",
  name,
  email,
  phone,
  onNameChange,
  onPhoneChange,
  onSubmit,
  isSaving = false,
  saveLabel = "Save Profile",
}: ProfileDetailsCardProps) {
  const fields = (
    <div className="space-y-4">
      <FormGroup label={nameLabel} required>
        <Input
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="Enter full name"
          required
        />
      </FormGroup>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormGroup label={emailLabel}>
          <Input
            value={email}
            disabled
            className="bg-slate-50 text-slate-500 cursor-not-allowed"
          />
        </FormGroup>

        <FormGroup label="Mobile Number">
          <Input
            type="tel"
            value={phone}
            onChange={(e) => onPhoneChange(e.target.value)}
            placeholder="+91 9876543210"
          />
        </FormGroup>
      </div>

      {onSubmit && (
        <div className="pt-1 flex justify-end">
          <Button
            type="submit"
            variant="outline"
            size="sm"
            disabled={isSaving}
            className="text-xs font-bold min-h-[40px] cursor-pointer flex items-center gap-1.5"
          >
            {isSaving ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Save className="size-3.5 text-primary" />
            )}
            <span>{isSaving ? "Saving..." : saveLabel}</span>
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <Card>
      <CardHeader className="pb-3 border-b border-slate-100">
        <CardTitle className="text-base font-bold flex items-center gap-2">
          <User className="size-4 text-primary" />
          {title}
        </CardTitle>
        <CardDescription className="text-xs">{description}</CardDescription>
      </CardHeader>
      <CardContent className="pt-5">
        {onSubmit ? <form onSubmit={onSubmit}>{fields}</form> : fields}
      </CardContent>
    </Card>
  );
}
