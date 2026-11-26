import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import PageHeader from "../PageHeader";
import PageContainer from "../PageContainer";
import { Radio, RadioGroup } from "@/components/forms/Radio";
import Tooltip from "@/components/ui/Tooltip";
import Badge from "@/components/ui/Badge/Badge";
import Button from "../Button";

describe("Standardized Design System Components", () => {
  it("renders PageHeader with title, description and actions", () => {
    render(
      <PageHeader
        title="Admin Console"
        description="Manage company registrations and filings."
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Admin" }]}
        badge={<Badge variant="primary">Production</Badge>}
        actions={<Button label="Export Records" />}
      />
    );

    expect(screen.getByRole("heading", { level: 1, name: /Admin Console/i })).toBeInTheDocument();
    expect(screen.getByText(/Manage company registrations/i)).toBeInTheDocument();
    expect(screen.getByText("Production")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Export Records/i })).toBeInTheDocument();
  });

  it("renders PageContainer with appropriate responsive width classes", () => {
    const { container } = render(
      <PageContainer maxWidth="default">
        <div>Content Inside Container</div>
      </PageContainer>
    );

    expect(container.firstChild).toHaveClass("max-w-7xl", "mx-auto");
    expect(screen.getByText("Content Inside Container")).toBeInTheDocument();
  });

  it("handles Radio and RadioGroup selection correctly", () => {
    const handleChange = vi.fn();

    render(
      <RadioGroup defaultValue="opt1" onChange={handleChange} name="test-group">
        <Radio value="opt1" label="Option 1" description="First description" />
        <Radio value="opt2" label="Option 2" description="Second description" />
      </RadioGroup>
    );

    const radio1 = screen.getByRole("radio", { name: /Option 1/i });
    const radio2 = screen.getByRole("radio", { name: /Option 2/i });

    expect(radio1).toBeChecked();
    expect(radio2).not.toBeChecked();

    fireEvent.click(radio2);
    expect(handleChange).toHaveBeenCalledWith("opt2");
  });

  it("renders Tooltip element with trigger element", () => {
    render(
      <Tooltip content="Tooltip Hint">
        <button type="button">Hover Button</button>
      </Tooltip>
    );

    expect(screen.getByRole("button", { name: "Hover Button" })).toBeInTheDocument();
  });

  it("supports new semantic Badge variants (success, warning, error, primary)", () => {
    const { rerender } = render(<Badge variant="success">Active</Badge>);
    expect(screen.getByText("Active")).toBeInTheDocument();

    rerender(<Badge variant="warning">Pending</Badge>);
    expect(screen.getByText("Pending")).toBeInTheDocument();

    rerender(<Badge variant="error">Defective</Badge>);
    expect(screen.getByText("Defective")).toBeInTheDocument();

    rerender(<Badge variant="primary">Verified</Badge>);
    expect(screen.getByText("Verified")).toBeInTheDocument();
  });

  it("supports new Button variants (danger, success, link)", () => {
    const { rerender } = render(<Button variant="danger">Delete Record</Button>);
    expect(screen.getByRole("button", { name: "Delete Record" })).toHaveClass("bg-rose-600");

    rerender(<Button variant="success">Approve Filing</Button>);
    expect(screen.getByRole("button", { name: "Approve Filing" })).toHaveClass("bg-emerald-600");

    rerender(<Button variant="link">Terms of Service</Button>);
    expect(screen.getByRole("button", { name: "Terms of Service" })).toHaveClass("text-primary");
  });
});
