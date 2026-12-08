import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { ConfirmDialog } from "./ConfirmDialog";

function WithReason({ onConfirm }: { onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  return (
    <ConfirmDialog
      title="Reject?"
      confirmLabel="Reject"
      confirmDisabled={!reason}
      extra={
        <input aria-label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
      }
      onConfirm={() => onConfirm(reason)}
      onCancel={() => undefined}
    >
      Sure?
    </ConfirmDialog>
  );
}

describe("ConfirmDialog", () => {
  it("puts the focus on Cancel and closes with Escape", async () => {
    const onCancel = vi.fn();
    const user = userEvent.setup();
    render(
      <ConfirmDialog title="Delete?" confirmLabel="Delete" onConfirm={vi.fn()} onCancel={onCancel}>
        Gone forever.
      </ConfirmDialog>,
    );

    expect(screen.getByRole("dialog", { name: "Delete?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalled();
  });

  it("keeps the focus in a field while typing (it does not jump back to Cancel)", async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(<WithReason onConfirm={onConfirm} />);

    await user.type(screen.getByLabelText("Reason"), "Out of date");
    await user.click(screen.getByRole("button", { name: "Reject" }));

    expect(onConfirm).toHaveBeenCalledWith("Out of date");
  });
});
